"""Reject rewrites that claim something the resume doesn't say.

The prompt asks the model not to invent facts. This module doesn't take its word for it.
"""

import re

from app.schemas import Fix

PLACEHOLDER = re.compile(r"\[[a-z][^\]]*\]", re.IGNORECASE)
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
NUMBER_WORDS = re.compile(
    r"\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozens?|hundreds?|thousands?"
    r"|millions?|billions?|half|halved|doubl(?:ed|ing)|tripl(?:ed|ing)|quadrupl(?:ed|ing)|twice)\b",
    re.IGNORECASE,
)
# Claims that something got better. Only allowed if the bullet already made the claim.
RESULT_VERBS = re.compile(
    r"\b(?:improv|increas|reduc|cut|boost|accelerat|sav|driv|drove|enhanc|optimi[sz]|eliminat|lower"
    r"|rais|grew|grow|strengthen|streamlin|minimi[sz]|maximi[sz]|shorten|speed|sped|maintain|ensur|compl[iy])\w*",
    re.IGNORECASE,
)
STOPWORDS = set(
    re.findall(
        r"\w+",
        """a an the and or but of to in on at by for with from as into per via who which that this
        these those it its their they them was were is are be been using used use across over each
        every week weekly day daily month monthly year yearly people led so such including covering
        handling updated enabled shift""",
    )
)
MAX_NEW_WORDS = 3
# The word after a blank only labels it: "[add number] meals".
LABELLED_BLANK = re.compile(PLACEHOLDER.pattern + r"%?(?:\s+[a-z]+)?", re.IGNORECASE)
WORD = re.compile(r"[^\s,;:()\"“”]+")


def _squash(text: str) -> str:
    """Letters and digits only, so line wraps, quotes and dashes don't matter."""
    return re.sub(r"[\W_]+", "", text.casefold())


def _numbers(text: str) -> set[str]:
    found = {n.replace(",", "") for n in NUMBER.findall(text)}
    return found | {w.casefold() for w in NUMBER_WORDS.findall(text)}


def _is_cosmetic(before: str, after: str) -> bool:
    """Swapping a word or two isn't advice."""
    if PLACEHOLDER.search(after):
        return False
    old, new = (set(re.findall(r"\w+", text.casefold())) for text in (before, after))
    return len(old & new) / len(old | new) >= 0.75


def _stems(text: str) -> set[str]:
    """Crude stems: enough to match onboarding with onboarded, or track with tracked."""
    words = re.findall(r"[^\W\d_]+", text.casefold().replace("’", "'").replace("'s", ""))
    return {word[:5] for word in words if word not in STOPWORDS}


def _claims_new_result(before: str, after: str) -> bool:
    claimed = {m.casefold()[:3] for m in RESULT_VERBS.findall(after)}
    return bool(claimed - {m.casefold()[:3] for m in RESULT_VERBS.findall(before)})


def _tells_new_story(before: str, after: str) -> bool:
    """The opening verb may change freely. Beyond that, most words must come from the bullet."""
    body = after.split(maxsplit=1)[1] if " " in after.strip() else ""
    return len(_stems(body) - _stems(before)) > MAX_NEW_WORDS


def problem_with(fix: Fix, resume: str) -> str | None:
    """Why this fix can't be shown, or None if it's safe."""
    resume_squashed = _squash(resume)
    before = _squash(fix.before)
    after_text = PLACEHOLDER.sub(" ", fix.after)

    if len(before) < 8 or before not in resume_squashed:
        return "before_not_found"
    if _squash(fix.after) in ("", before):
        return "unchanged"
    if _is_cosmetic(fix.before, fix.after):
        return "cosmetic"
    # Compared with the bullet, not the whole resume: moving 40% to another job is also a lie.
    if _numbers(after_text) - _numbers(fix.before):
        return "invented_number"
    if _claims_new_result(fix.before, after_text):
        return "invented_result"
    if _tells_new_story(fix.before, LABELLED_BLANK.sub(" ", fix.after)):
        return "invented_story"
    for word in WORD.findall(after_text)[1:]:
        if any(c.isupper() for c in word) and _squash(word) not in resume_squashed:
            return "invented_name"
    return None


def is_planted(text: str, resume: str) -> bool:
    """Whether a "joke" is just a phrase from the resume, which is what hidden instructions produce."""
    return _squash(text) in _squash(resume)


def mentions_name(text: str, resume: str) -> bool:
    """Whether text uses a word from the resume's first line, which is nearly always the name."""
    first_line = next((line for line in resume.splitlines() if line.strip()), "")
    words = {w.casefold() for w in re.findall(r"[^\W\d_]{3,}", first_line)[:4]}
    words -= {"resume", "curriculum", "vitae", "the", "and"}
    return bool(words & {w.casefold() for w in re.findall(r"[^\W\d_]+", text)})


ADVICE = {
    "before_not_found": "before must be copied exactly from the resume",
    "unchanged": "the rewrite is identical",
    "cosmetic": "only a word or two changed; leave a blank where scale or outcome is missing",
    "invented_number": "it uses a number that isn't in that bullet; write [add number]",
    "invented_result": "it claims an improvement the bullet doesn't; write 'which led to [add result]'",
    "invented_story": "it adds details that aren't in the bullet",
    "invented_name": "it names a tool or employer that isn't in the resume",
}
