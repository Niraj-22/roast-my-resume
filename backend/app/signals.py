"""Facts counted in code and handed to the model, so scores rest on more than a hunch."""

import re
from dataclasses import dataclass

BULLET = re.compile(r"^\s*[•▪●◦‣∙·*–-]\s+")
SECTION = {
    "experience": r"(?:work |professional )?(?:experience|employment)(?: history)?",
    "education": r"education",
    "skills": r"(?:technical |key |core )?skills",
    "projects": r"(?:personal |key |selected )?projects",
    "summary": r"(?:professional )?(?:summary|profile|objective)",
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
    headings = [line.strip().rstrip(":").lower() for line in lines]
    return [
        name for name, pattern in SECTION.items() if any(re.fullmatch(pattern, h) for h in headings)
    ]


def _bullets(lines: list[str]) -> list[str]:
    bullets: list[str] = []
    in_bullet = False
    for line in lines:
        if BULLET.match(line):
            bullets.append(BULLET.sub("", line).strip())
            in_bullet = True
        elif in_bullet and line[:1].islower():  # a wrapped line continues its bullet
            bullets[-1] += " " + line.strip()
        else:
            in_bullet = False
    return bullets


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
