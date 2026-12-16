"""Reads the roast aloud with an expressive AI voice.

Clips are scarce: about 32 a day on the free plan. So the server signs each line it writes, and only
signed lines are ever spoken. Otherwise anyone could spend the quota making it say anything.
"""

import hashlib
import hmac
import io
import re
import wave
from datetime import UTC, date, datetime, timedelta
from typing import Protocol

import groq
import lameenc

from app.llm import LLMBusy, LLMUnavailable
from app.schemas import Level

MAX_INPUT = 200  # the provider's limit, stage direction included
DIRECTION: dict[Level, str] = {"mild": "cheerful", "spicy": "sarcastic", "brutal": "deadpan"}


def script(line: str, level: Level) -> str:
    """The joke with its stage direction. Brackets in the joke itself would act as directions."""
    plain = re.sub(r"\[[^\]]*\]|[\[\]]", "", line)
    plain = re.sub(r"[“”\"]", "", plain)
    return f"[{DIRECTION[level]}] " + " ".join(plain.split())


def speakable(lines: list[str], level: Level) -> bool:
    """A change of voice halfway through is jarring, so it's the whole show or none of it."""
    return all(len(script(line, level)) <= MAX_INPUT for line in lines)


def _signature(text: str, level: Level, secret: str, day: str) -> str:
    message = f"speech\n{day}\n{level}\n{text}".encode()
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def sign(text: str, level: Level, secret: str, now: datetime | None = None) -> str:
    day = (now or datetime.now(UTC)).date().isoformat()
    return f"{day}.{_signature(text, level, secret, day)}"


def verify(token: str, text: str, level: Level, secret: str, now: datetime | None = None) -> bool:
    day, _, signature = token.partition(".")
    expected = _signature(text, level, secret, day)
    if not hmac.compare_digest(signature.encode(), expected.encode()):
        return False
    return (now or datetime.now(UTC)).date() - date.fromisoformat(day) <= timedelta(days=1)


class Voice(Protocol):
    def say(self, text: str) -> bytes: ...


def to_mp3(wav: bytes) -> bytes:
    """The provider only returns WAV, which is six times larger and slow on a phone."""
    with wave.open(io.BytesIO(wav)) as clip:
        encoder = lameenc.Encoder()
        encoder.set_bit_rate(64)
        encoder.set_in_sample_rate(clip.getframerate())
        encoder.set_channels(clip.getnchannels())
        encoder.set_quality(2)
        encoder.silence()
        pcm = clip.readframes(clip.getnframes())
    return bytes(encoder.encode(pcm) + encoder.flush())


class GroqVoice:
    def __init__(self, api_key: str, model: str, voice: str):
        self.model, self.voice = model, voice
        self.client = groq.Groq(api_key=api_key, timeout=20, max_retries=0)

    def say(self, text: str) -> bytes:
        try:
            clip = self.client.audio.speech.create(
                model=self.model, voice=self.voice, input=text, response_format="wav"
            )
            return to_mp3(clip.read())
        except groq.RateLimitError as error:
            raise LLMBusy from error
        except (groq.APIError, wave.Error) as error:
            raise LLMUnavailable from error
