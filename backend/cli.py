"""Roast a PDF from the terminal: uv run python cli.py resume.pdf --level brutal"""

import argparse
import logging
import sys
from pathlib import Path

from app.config import get_settings
from app.engine import RoastFailed, roast_resume
from app.llm import GroqLLM, LLMBusy, LLMUnavailable
from app.pdf import ResumeError, extract_text


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    logging.basicConfig(level=logging.WARNING)
    logging.getLogger("roast").setLevel(logging.INFO)
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--level", choices=["mild", "spicy", "brutal"], default="spicy")
    parser.add_argument("--model")
    args = parser.parse_args()

    settings = get_settings()
    if not settings.groq_api_key:
        sys.exit("GROQ_API_KEY is missing from backend/.env")
    try:
        resume = extract_text(args.pdf.read_bytes())
        llm = GroqLLM(settings.groq_api_key, args.model or settings.groq_model)
        print(roast_resume(resume.text, args.level, llm).model_dump_json(indent=2))
    except ResumeError as error:
        sys.exit(error.message)
    except (LLMBusy, LLMUnavailable, RoastFailed) as error:
        sys.exit(f"{type(error).__name__}: {error.__cause__ or 'no usable answer'}")


if __name__ == "__main__":
    main()
