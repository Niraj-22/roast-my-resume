"""Reject rewrites that claim something the resume doesn't say.

The prompt asks the model not to invent facts. This module doesn't take its word for it.
"""

import re

from app.schemas import Fix

PLACEHOLDER = re.compile(r"\[add [^\]]*\]", re.IGNORECASE)
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
NUMBER_WORDS = re.compile(
    r"\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?|hundreds?|thousands?"
    r"|millions?|billions?|half|halved|doubl(?:ed|ing)|tripl(?:ed|ing)|quadrupl(?:ed|ing)|twice)\b",
    re.IGNORECASE,
)
WORD = re.compile(r"[^\s,;:()\"“”]+")


def _squash(text: str) -> str:
    """Letters and digits only, so line wraps, quotes and dashes don't matter."""
    return re.sub(r"[\W_]+", "", text.casefold())


def _numbers(text: str) -> set[str]:
    found = {n.replace(",", "") for n in NUMBER.findall(text)}
    return found | {w.casefold() for w in NUMBER_WORDS.findall(text)}


def problem_with(fix: Fix, resume: str) -> str | None:
    """Why this fix can't be shown, or None if it's safe."""
    resume_squashed = _squash(resume)
    before = _squash(fix.before)
    after_text = PLACEHOLDER.sub(" ", fix.after)

    if len(before) < 8 or before not in resume_squashed:
        return "before_not_found"
    if _squash(fix.after) in ("", before):
        return "unchanged"
    # Compared with the bullet, not the whole resume: moving 40% to another job is also a lie.
    if _numbers(after_text) - _numbers(fix.before):
        return "invented_number"
    for word in WORD.findall(after_text)[1:]:
        if any(c.isupper() for c in word) and _squash(word) not in resume_squashed:
            return "invented_name"
    return None


def mentions_name(text: str, resume: str) -> bool:
    """Whether text uses a word from the resume's first line, which is nearly always the name."""
    first_line = next((line for line in resume.splitlines() if line.strip()), "")
    words = {w.casefold() for w in re.findall(r"[^\W\d_]{3,}", first_line)[:4]}
    words -= {"resume", "curriculum", "vitae", "the", "and"}
    return bool(words & {w.casefold() for w in re.findall(r"[^\W\d_]+", text)})
