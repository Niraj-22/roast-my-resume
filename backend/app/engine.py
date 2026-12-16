"""Resume text in, checked report out."""

import json
import logging
import time
from collections import Counter

from pydantic import ValidationError

from app.grounding import ADVICE, is_planted, mentions_name, problem_with
from app.llm import LLM, InvalidOutput, LLMBusy, LLMUnavailable
from app.prompt import build_messages, retry_message
from app.redact import redact
from app.schemas import MODEL_SCHEMA, Fix, Level, ModelOutput, Report
from app.scoring import final_scores
from app.signals import count_signals

log = logging.getLogger("roast")
# The model likes typographic hyphens and spaces that many fonts and voices don't handle.
PLAIN = str.maketrans({"\u2010": "-", "\u2011": "-", "\u00a0": " ", "\u202f": " ", "\u2009": " "})
MAX_ATTEMPTS = 2
MIN_FIXES = 3
MAX_FIXES = 5
SAFE_HEADLINE = "My resume walked into a comedy club. It did not walk out."


def _plain_text(reply: str) -> str:
    """Works on the raw JSON, where the model may also have written them as escapes."""
    for code, plain in (("\\u2011", "-"), ("\\u202f", " "), ("\\u00a0", " ")):
        reply = reply.replace(code, plain)
    return reply.translate(PLAIN)


class RoastFailed(Exception):
    """The model never produced a usable answer."""


def roast_resume(resume: str, level: Level, llm: LLM) -> Report:
    started = time.perf_counter()
    text = redact(resume)
    signals = count_signals(text)
    messages = build_messages(text, level, signals)
    # Don't spend a retry asking for more fixes than the resume has weak bullets.
    unmeasured = signals.bullets - signals.bullets_with_numbers
    enough_fixes = min(MIN_FIXES, unmeasured) if signals.bullets else MIN_FIXES

    answer: ModelOutput | None = None
    fixes: dict[str, Fix] = {}
    stats: Counter[str] = Counter()

    for _ in range(MAX_ATTEMPTS):
        stats["attempts"] += 1
        try:
            reply = llm.complete(messages, MODEL_SCHEMA)
            stats["prompt_tokens"] += reply.prompt_tokens
            stats["completion_tokens"] += reply.completion_tokens
            output = ModelOutput.model_validate_json(_plain_text(reply.text))
        except (InvalidOutput, ValidationError):
            stats["invalid_output"] += 1
            continue
        except (LLMBusy, LLMUnavailable):
            if answer is None:
                raise
            break

        answer = answer or output
        rejected: list[tuple[str, str]] = []
        for fix in output.fixes:
            if problem := problem_with(fix, text):
                stats[f"dropped_{problem}"] += 1
                rejected.append((fix.after, ADVICE[problem]))
            else:
                fixes.setdefault(fix.before.casefold(), fix)
        if len(fixes) >= enough_fixes:
            break
        messages = [*messages, retry_message(rejected)]

    # Counts only. Resume text must never reach the logs.
    stats["fixes"] = len(fixes)
    stats["ms"] = round((time.perf_counter() - started) * 1000)
    log.info(json.dumps({"event": "roast", "level": level, **stats}))

    if answer is None:
        raise RoastFailed
    scores = final_scores(answer.scores, signals)
    unsafe_headline = mentions_name(answer.headline, resume) or is_planted(answer.headline, text)
    return Report(
        roast=answer.roast.as_list(),
        scores=scores,
        total=scores.total,
        fixes=list(fixes.values())[:MAX_FIXES],
        headline=SAFE_HEADLINE if unsafe_headline else answer.headline,
    )
