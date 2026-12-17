import logging
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import Depends, FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse, Response
from pydantic import BaseModel

from app.config import Settings, get_settings
from app.db import Card, public_card, publish, save_roast
from app.engine import RoastFailed, roast_resume
from app.limits import LimitReached, refund, take, take_clip, take_voice, visitor_key
from app.llm import LLM, GroqLLM, LLMBusy, LLMUnavailable
from app.pdf import MAX_BYTES, ResumeError, extract_text
from app.schemas import Level, Report
from app.share import assets_present, preview_image, share_page
from app.speech import GroqVoice, Voice, script, sign, speakable, verify

logging.basicConfig(level=logging.WARNING, format="%(message)s")
logging.getLogger("roast").setLevel(logging.INFO)
log = logging.getLogger("roast")

app = FastAPI(title="Roast My Resume API", docs_url="/api/docs", openapi_url="/api/openapi.json")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


# Plain tuples, raised as fresh exceptions: a reused exception object would keep its traceback,
# and with it the visitor's resume, in memory.
BUSY = (503, "busy", "The comedian is fully booked right now. Try again in a minute.")
AI_DOWN = (503, "ai_unavailable", "The comedian isn't answering. Try again in a minute.")
BAD_OUTPUT = (502, "bad_output", "The comedian lost their notes. Try again.")
BAD_TOKEN = (403, "bad_token", "That line isn't one of ours.")
CLIP_USED = (429, "clip_used", "That line has already been played.")
NO_VOICE = (503, "voice_unavailable", "The comedian has lost their voice.")
NOT_FOUND = (404, "not_found", "There's no shared roast at this link.")
LIMITS = {
    "visitor": (429, "visitor_limit", "That's 5 roasts this hour. Come back in the next one."),
    "site": (429, "site_limit", "Tonight's shows are sold out. New ones open tomorrow."),
}


class RoastResponse(Report):
    id: UUID
    truncated: bool
    voice: list[str] | None  # one token per line, or None when the AI voice is used up


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status)


@app.exception_handler(ApiError)
def on_api_error(_: Request, error: ApiError) -> JSONResponse:
    return _error(error.status, error.code, error.message)


@app.exception_handler(ResumeError)
def on_resume_error(_: Request, error: ResumeError) -> JSONResponse:
    return _error(422, error.code, error.message)


@app.exception_handler(RequestValidationError)
def on_bad_request(request: Request, _: RequestValidationError) -> JSONResponse:
    if request.url.path.startswith(("/api/roast/", "/api/og/")):  # a malformed id
        return _error(*NOT_FOUND)
    return _error(422, "bad_request", "Choose a PDF and a heat level, then try again.")


@app.exception_handler(psycopg.Error)
def on_database_error(_: Request, error: psycopg.Error) -> JSONResponse:
    log.error("database error: %s", type(error).__name__)
    return _error(503, "unavailable", "Something broke on our side. Try again in a minute.")


SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_llm(settings: SettingsDep) -> LLM:
    if not settings.groq_api_key:
        log.error("GROQ_API_KEY is not set, so every roast will fail")
    return GroqLLM(settings.groq_api_key, settings.groq_model)


def get_voice(settings: SettingsDep) -> Voice:
    return GroqVoice(settings.groq_api_key, settings.tts_model, settings.tts_voice)


def client_ip(request: Request, settings: Settings) -> str:
    if settings.trust_proxy and (ip := request.headers.get("x-real-ip")):
        return ip
    return request.client.host if request.client else "unknown"


def base_url(request: Request, settings: Settings) -> str:
    """The address this visitor is using, so link previews work on any domain."""
    if settings.public_base_url:
        return settings.public_base_url.rstrip("/")
    scheme = request.url.scheme
    if settings.trust_proxy:
        scheme = request.headers.get("x-forwarded-proto", scheme)
    return f"{scheme}://{request.url.netloc}"


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/ready")
def ready(request: Request, settings: SettingsDep) -> JSONResponse:
    """Whether a deployment is fully set up. Only ever answers yes or no, never a value."""
    checks = {
        "ai_key": bool(settings.groq_api_key),
        "ip_secret": bool(settings.ip_hash_secret),
        "visitor_ip": settings.trust_proxy and "x-real-ip" in request.headers,
        "assets": assets_present(),
        "database": False,
    }
    try:
        with psycopg.connect(settings.database_url, connect_timeout=8) as db:
            db.execute("select 1 from roasts, usage limit 1")  # connected, and the tables exist
        checks["database"] = True
    except psycopg.Error as error:
        log.error("database not ready: %s", type(error).__name__)
    return JSONResponse(checks, 200 if all(checks.values()) else 503)


@app.post("/api/roast")
def create_roast(
    request: Request,
    file: Annotated[UploadFile, File()],
    level: Annotated[Level, Form()],
    settings: SettingsDep,
    llm: Annotated[LLM, Depends(get_llm)],
) -> RoastResponse:
    resume = extract_text(file.file.read(MAX_BYTES + 1))
    visitor = visitor_key(client_ip(request, settings), settings.ip_hash_secret)

    # Connections are short, so none is held open during the slow AI call.
    with psycopg.connect(settings.database_url) as db:
        try:
            turn = take(db, visitor)
        except LimitReached as error:
            raise ApiError(*LIMITS[error.scope]) from error

    try:
        report = roast_resume(resume.text, level, llm)
    except (LLMBusy, LLMUnavailable) as error:
        log.error("AI call failed: %s", type(error.__cause__ or error).__name__)
        with psycopg.connect(settings.database_url) as db:
            refund(db, turn)
        raise ApiError(*(BUSY if isinstance(error, LLMBusy) else AI_DOWN)) from error
    except RoastFailed as error:
        raise ApiError(*BAD_OUTPUT) from error

    with psycopg.connect(settings.database_url) as db:
        roast_id = save_roast(db, level, report.total, report.headline)
        voiced = speakable(report.roast, level) and take_voice(db, visitor)
    tokens = [sign(line, level, settings.ip_hash_secret) for line in report.roast]
    return RoastResponse(
        id=roast_id,
        truncated=resume.truncated,
        voice=tokens if voiced else None,
        **report.model_dump(),
    )


class SpeechRequest(BaseModel):
    text: str
    level: Level
    token: str


@app.post("/api/speech")
def speak(
    line: SpeechRequest, settings: SettingsDep, voice: Annotated[Voice, Depends(get_voice)]
) -> Response:
    if not verify(line.token, line.text, line.level, settings.ip_hash_secret):
        raise ApiError(*BAD_TOKEN)
    with psycopg.connect(settings.database_url) as db:
        try:
            take_clip(db, line.token)
        except LimitReached as error:
            raise ApiError(*CLIP_USED) from error
    try:
        clip = voice.say(script(line.text, line.level))
    except (LLMBusy, LLMUnavailable) as error:
        log.error("voice failed: %s", type(error.__cause__ or error).__name__)
        raise ApiError(*NO_VOICE) from error
    return Response(clip, media_type="audio/mpeg", headers={"Cache-Control": "private, no-store"})


@app.post("/api/roast/{roast_id}/share")
def share_roast(roast_id: UUID, settings: SettingsDep) -> Card:
    with psycopg.connect(settings.database_url) as db:
        if not publish(db, roast_id):
            raise ApiError(*NOT_FOUND)
        return public_card(db, roast_id)


@app.get("/api/roast/{roast_id}")
def get_card(roast_id: UUID, settings: SettingsDep) -> Card:
    with psycopg.connect(settings.database_url) as db:
        card = public_card(db, roast_id)
    if card is None:
        raise ApiError(*NOT_FOUND)
    return card


# Shared cards never change, so previews can be cached. Dead links must not be.
CACHED = {"Cache-Control": "public, max-age=3600"}
PAGE_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; "
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    ),
    "X-Content-Type-Options": "nosniff",
}


@app.get("/api/og/{roast_id}.png")
def get_preview_image(roast_id: UUID, settings: SettingsDep) -> Response:
    return Response(
        preview_image(get_card(roast_id, settings)), media_type="image/png", headers=CACHED
    )


@app.get("/r/{roast_id}", response_class=HTMLResponse)
def get_share_page(roast_id: str, request: Request, settings: SettingsDep) -> HTMLResponse:
    try:
        card = get_card(UUID(roast_id), settings)
    except (ValueError, ApiError):  # malformed, unknown or never shared: all just a dead link
        card = None
    page = share_page(card, base_url(request, settings))
    if card is None:
        return HTMLResponse(page, 404, PAGE_HEADERS | {"Cache-Control": "no-store"})
    return HTMLResponse(page, 200, PAGE_HEADERS | CACHED)
