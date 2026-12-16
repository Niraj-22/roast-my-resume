"""Record the sample roast once, so it never uses the daily voice limit.

uv run python record_sample.py
"""

import json
import time
from pathlib import Path

from app.config import get_settings
from app.speech import GroqVoice, script

FRONTEND = Path(__file__).parent.parent / "frontend"


def main() -> None:
    settings = get_settings()
    voice = GroqVoice(settings.groq_api_key, settings.tts_model, settings.tts_voice)
    out = FRONTEND / "public" / "sample"
    out.mkdir(parents=True, exist_ok=True)
    roast = json.loads((FRONTEND / "src" / "demo.json").read_text("utf-8"))["roast"]
    for number, line in enumerate(roast, 1):
        clip = voice.say(script(line, "spicy"))
        (out / f"{number}.mp3").write_bytes(clip)
        print(f"{number}.mp3  {len(clip) // 1024} KB  {script(line, 'spicy')}")
        time.sleep(7)  # 10 requests a minute


if __name__ == "__main__":
    main()
