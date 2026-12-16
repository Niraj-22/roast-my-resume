"""Facts counted in code and handed to the model, so scores rest on more than a hunch."""

import re
from dataclasses import dataclass

BULLET = re.compile(r"^\s*[•▪●◦‣∙·*–\uf0b7\uf0a7-]\s+")
SECTION = {
    "experience": r"\b(?:experience|employment|work history)\b",
    "education": r"\b(?:education|academic)\b",
    "skills": r"\bskills\b",
    "projects": r"\bprojects\b",
    "summary": r"\b(?:summary|profile|objective)\b",
}
WEAK_OPENERS = (
    "responsible for",
    "worked on",
    "helped",
    "assisted",
    "involved in",
    "participated in",
    "duties included",
    "tasked with",
)
# Dates that mark a job title: a range, or a year at the end of the line.
JOB_DATES = re.compile(r"\b(?:19|20)\d{2}\s*(?:[-–—]|to\b|$)")
OPENING_VERB = re.compile(
    r"\s*(?:[A-Z][a-z]+ed|Built|Led|Cut|Ran|Wrote|Won|Grew|Taught|Made|Drove|Set|Sold|Held|Kept|Oversaw"
    r"|Beat|Hit|Met|Rebuilt|Rewrote|Brought|Took|Gave|Began|Spearheaded|Responsible|Duties|Various|Manage|Lead|Build|Develop|Design"
    r"|Create|Maintain|Support|Work|Write|Run|Own|Drive|Coordinate|Analy[sz]e|Implement|Deliver|Train"
    r"|Teach|Assist|Help|Handle|Prepare|Provide|Conduct|Monitor|Plan|Organi[sz]e|Test|Deploy)\b"
)
BUZZWORDS = (
    "synergy",
    "spearheaded",
    "leveraged",
    "passionate",
    "results-driven",
    "team player",
    "hard-working",
    "hardworking",
    "detail-oriented",
    "self-starter",
    "dynamic",
    "go-getter",
)
YEAR = re.compile(r"\b(?:19|20)\d{2}\b")


@dataclass(frozen=True)
class Signals:
    words: int
    bullets: int
    bullets_with_numbers: int
    weak_openers: int
    buzzwords: list[str]
    longest_bullet_words: int
    sections_found: list[str]


def _sections(lines: list[str]) -> list[str]:
    headings = [line.lower() for line in lines if len(line.split()) <= 5 and not BULLET.match(line)]
    return [
        name for name, pattern in SECTION.items() if any(re.search(pattern, h) for h in headings)
    ]


def _is_heading(line: str) -> bool:
    return len(line.split()) <= 5 and any(re.search(p, line.lower()) for p in SECTION.values())


def _join_wraps(lines: list[str], starts: list[bool]) -> list[str]:
    """Bullets in full: a line that ran out of width carries on in the next one."""
    full_width = max((len(line) for line in lines), default=0) * 0.8
    bullets: list[str] = []
    previous = ""  # the last physical line, while we are inside a bullet
    for line, is_start in zip(lines, starts, strict=True):
        if is_start:
            bullets.append(BULLET.sub("", line).strip())
            previous = line
        elif previous and not _is_heading(line):
            if line[:1].islower() or len(previous) >= full_width:
                bullets[-1] += " " + line.strip()
                previous = line
            else:
                previous = ""
        else:
            previous = ""
    return bullets


def _bullets(lines: list[str]) -> list[str]:
    marked = [bool(BULLET.match(line)) for line in lines]
    if any(marked):
        return _join_wraps(lines, marked)

    # Chrome and others draw bullets as shapes, so no symbol reaches the text. Under experience
    # or projects, a line of three words or more that opens with a verb is one.
    guessed, inside = [], False
    for line in lines:
        if _is_heading(line):
            inside = bool(re.search(f"{SECTION['experience']}|{SECTION['projects']}", line.lower()))
        guessed.append(
            inside
            and not _is_heading(line)
            and len(line.split()) >= 3
            and not JOB_DATES.search(line)
            and bool(OPENING_VERB.match(line))
        )
    return _join_wraps(lines, guessed)


def count_signals(text: str) -> Signals:
    lines = [line for line in text.splitlines() if line.strip()]
    bullets = _bullets(lines)
    lowered = text.lower()
    return Signals(
        words=len(text.split()),
        bullets=len(bullets),
        bullets_with_numbers=sum(bool(re.search(r"\d", YEAR.sub("", b))) for b in bullets),
        weak_openers=sum(b.lower().startswith(WEAK_OPENERS) for b in bullets),
        buzzwords=[word for word in BUZZWORDS if word in lowered],
        longest_bullet_words=max((len(b.split()) for b in bullets), default=0),
        sections_found=_sections(lines),
    )
