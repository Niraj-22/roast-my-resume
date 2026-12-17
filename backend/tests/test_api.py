import uuid

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.db import publish, save_roast
from app.limits import VOICED_PER_DAY, take_voice
from app.llm import LLMBusy, LLMUnavailable
from main import app, get_llm, get_voice
from tests.conftest import RESUME, make_pdf
from tests.test_engine import FakeLLM, output


@pytest.fixture
def api(db_url):
    settings = Settings(_env_file=None, database_url=db_url, ip_hash_secret="test")
    app.dependency_overrides[get_settings] = lambda: settings
    yield TestClient(app)
    app.dependency_overrides.clear()


def use_llm(*replies) -> FakeLLM:
    llm = FakeLLM(*replies)
    app.dependency_overrides[get_llm] = lambda: llm
    return llm


def upload(api, data: bytes, level="spicy"):
    files = {"file": ("resume.pdf", data, "application/pdf")}
    return api.post("/api/roast", files=files, data={"level": level})


def test_roast_returns_report(api, resume_pdf):
    use_llm(output())
    response = upload(api, resume_pdf)
    assert response.status_code == 200
    body = response.json()
    assert uuid.UUID(body["id"])
    assert body["total"] == sum(body["scores"].values())
    assert len(body["roast"]) == 5
    assert body["truncated"] is False


def test_card_is_private_until_shared(api, resume_pdf):
    use_llm(output())
    body = upload(api, resume_pdf).json()
    roast_id = body["id"]
    assert api.get(f"/api/roast/{roast_id}").status_code == 404

    assert api.post(f"/api/roast/{roast_id}/share").status_code == 200
    card = api.get(f"/api/roast/{roast_id}")
    assert card.json() == {
        "id": roast_id,
        "level": "spicy",
        "score": body["total"],
        "headline": "Spearheaded a spreadsheet. Columbus did less.",
    }


def test_unknown_and_malformed_ids_are_404(api):
    assert api.get(f"/api/roast/{uuid.uuid4()}").status_code == 404
    assert api.post(f"/api/roast/{uuid.uuid4()}/share").status_code == 404
    assert api.get("/api/roast/not-an-id").status_code == 404


@pytest.mark.parametrize(
    ("data", "code"),
    [(b"nope", "not_pdf"), (make_pdf([""]), "no_text"), (make_pdf([RESUME] * 3), "too_many_pages")],
)
def test_bad_pdf_explains_itself_and_costs_nothing(api, data, code):
    llm = use_llm()
    response = upload(api, data)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == code
    assert response.json()["error"]["message"]
    assert llm.calls == []


def test_unknown_level_is_rejected(api, resume_pdf):
    use_llm()
    response = upload(api, resume_pdf, level="nuclear")
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "bad_request"


@pytest.mark.parametrize(
    ("failure", "status", "code"),
    [
        (LLMBusy(), 503, "busy"),
        (LLMUnavailable(), 503, "ai_unavailable"),
    ],
)
def test_ai_failure_is_friendly_and_refunded(api, resume_pdf, failure, status, code):
    for _ in range(8):  # more than the visitor limit
        use_llm(failure)
        response = upload(api, resume_pdf)
        assert response.status_code == status
        assert response.json()["error"]["code"] == code


def test_unusable_output_is_friendly(api, resume_pdf):
    use_llm("not json", "not json")
    response = upload(api, resume_pdf)
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "bad_output"


def test_visitor_limit_returns_429(api, resume_pdf):
    for _ in range(5):
        use_llm(output())
        assert upload(api, resume_pdf).status_code == 200
    use_llm(output())
    response = upload(api, resume_pdf)
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "visitor_limit"


def test_database_outage_is_friendly(api, resume_pdf):
    use_llm(output())
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        database_url="postgresql://x:x@127.0.0.1:1/x?connect_timeout=1",
        ip_hash_secret="t",
    )
    response = upload(api, resume_pdf)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "unavailable"


class FakeVoice:
    def __init__(self, reply=b"mp3"):
        self.reply, self.said = reply, []

    def say(self, text: str) -> bytes:
        self.said.append(text)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def use_voice(reply=b"mp3") -> FakeVoice:
    voice = FakeVoice(reply)
    app.dependency_overrides[get_voice] = lambda: voice
    return voice


def roast(api, pdf) -> dict:
    use_llm(output())
    return upload(api, pdf).json()


def speak(api, body: dict, line=0, **changes):
    data = {"text": body["roast"][line], "level": "spicy", "token": body["voice"][line]}
    return api.post("/api/speech", json=data | changes)


def test_speaks_a_line_we_wrote(api, resume_pdf):
    voice = use_voice()
    response = speak(api, roast(api, resume_pdf))
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content == b"mp3"
    assert voice.said == ["[sarcastic] opener joke"]


def test_refuses_to_say_anything_else(api, resume_pdf):
    voice = use_voice()
    response = speak(api, roast(api, resume_pdf), text="Buy my coin")
    assert response.status_code == 403
    assert voice.said == []


def test_one_line_cannot_be_replayed_to_drain_the_quota(api, resume_pdf):
    use_voice()
    body = roast(api, resume_pdf)
    assert [speak(api, body).status_code for _ in range(4)] == [200, 200, 429, 429]


def test_when_the_daily_voice_runs_out_roasts_still_work(api, resume_pdf, db_url):
    with psycopg.connect(db_url) as db:
        for i in range(VOICED_PER_DAY):
            assert take_voice(db, f"someone-{i}")
    body = roast(api, resume_pdf)
    assert body["voice"] is None
    assert len(body["roast"]) == 5


def test_voice_failure_is_reported_cleanly(api, resume_pdf):
    use_voice(LLMBusy())
    response = speak(api, roast(api, resume_pdf))
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "voice_unavailable"


def test_share_page_and_image_exist_only_once_shared(api, resume_pdf):
    use_llm(output())
    roast_id = upload(api, resume_pdf).json()["id"]
    for path in (f"/r/{roast_id}", f"/api/og/{roast_id}.png"):
        assert api.get(path).status_code == 404

    api.post(f"/api/roast/{roast_id}/share")
    page = api.get(f"/r/{roast_id}")
    assert page.status_code == 200
    assert "Columbus did less" in page.text
    assert "script-src" not in page.headers["content-security-policy"]
    assert api.get(f"/api/og/{roast_id}.png").headers["content-type"] == "image/png"


@pytest.mark.parametrize("bad_id", ["nope", str(uuid.UUID(int=0))])
def test_dead_share_link_is_a_page_not_json(api, bad_id):
    page = api.get(f"/r/{bad_id}")
    assert page.status_code == 404
    assert page.headers["content-type"].startswith("text/html")
    assert 'href="/"' in page.text


def configure(db_url, **changes):
    values = {"database_url": db_url, "ip_hash_secret": "test", "groq_api_key": "k"} | changes
    app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None, **values)


def test_ready_when_everything_is_connected(api, db_url):
    configure(db_url, trust_proxy=True)
    response = api.get("/api/ready", headers={"x-real-ip": "203.0.113.9"})
    assert response.status_code == 200
    assert all(response.json().values())


def test_ready_says_what_is_missing_without_revealing_anything(api):
    configure("postgresql://u:hunter2@127.0.0.1:1/x?connect_timeout=1", groq_api_key="")
    response = api.get("/api/ready")
    assert response.status_code == 503
    assert response.json() == {
        "ai_key": False,
        "ip_secret": True,
        "visitor_ip": False,
        "assets": True,
        "database": False,
    }
    assert "hunter2" not in response.text


def test_visitors_are_told_apart_only_by_a_trusted_header(api, db_url, resume_pdf):
    def roast_as(ip):
        use_llm(output())
        files = {"file": ("r.pdf", resume_pdf, "application/pdf")}
        return api.post(
            "/api/roast", files=files, data={"level": "mild"}, headers={"x-real-ip": ip}
        ).status_code

    configure(db_url, trust_proxy=False)
    assert [roast_as(f"203.0.113.{i}") for i in range(6)] == [200] * 5 + [429]
    configure(db_url, trust_proxy=True)
    assert roast_as("203.0.113.99") == 200


def test_share_links_use_the_address_the_visitor_is_on(api, db_url):
    configure(db_url, trust_proxy=True)
    with psycopg.connect(db_url) as db:
        roast_id = save_roast(db, "mild", 50, "A joke.")
        publish(db, roast_id)
    page = api.get(
        f"/r/{roast_id}", headers={"host": "roast.example", "x-forwarded-proto": "https"}
    )
    assert f'content="https://roast.example/api/og/{roast_id}.png"' in page.text


def test_a_set_public_address_wins_over_whatever_the_proxy_reports(api, db_url):
    configure(db_url, trust_proxy=True, public_base_url="https://roast.example/")
    with psycopg.connect(db_url) as db:
        roast_id = save_roast(db, "mild", 50, "A joke.")
        publish(db, roast_id)
    page = api.get(f"/r/{roast_id}", headers={"host": "internal.invalid"})
    assert f'content="https://roast.example/api/og/{roast_id}.png"' in page.text


def test_ready_checks_the_files_the_share_page_needs(api, db_url, monkeypatch):
    configure(db_url, trust_proxy=True)
    monkeypatch.setattr("main.assets_present", lambda: False)
    response = api.get("/api/ready", headers={"x-real-ip": "203.0.113.9"})
    assert response.status_code == 503
    assert response.json()["assets"] is False
