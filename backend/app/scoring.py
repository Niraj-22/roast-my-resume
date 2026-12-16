"""Scores the measurable half of a resume in code.

Asked for all four scores, the model gave one resume 63, 80 and 82 on three runs. Impact and format
are mostly countable, so they're counted. Skills needs judgement and stays the model's. Clarity is
shared. When a resume has no bullets we can read, there's nothing to count and the model decides.
"""

from app.schemas import Scores
from app.signals import Signals

ENOUGH_MEASURED = 0.75  # beyond this share of bullets with numbers, more doesn't help


def _impact(s: Signals) -> int:
    measured = min(1, s.bullets_with_numbers / s.bullets / ENOUGH_MEASURED)
    strong_openers = 1 - s.weak_openers / s.bullets
    return round(4 + 15 * measured + 6 * strong_openers)


def _format(s: Signals) -> int:
    sections = sum(name in s.sections_found for name in ("experience", "skills", "education"))
    score = 5 + 4 * sections
    score += 3 if 4 <= s.bullets <= 24 else 0
    score += 3 if s.longest_bullet_words <= 35 else 0
    score += 2 if s.words >= 80 else 0
    return score


def _clarity(s: Signals) -> float:
    return 23 - 14 * s.weak_openers / s.bullets - 2 * min(3, len(s.buzzwords))


def final_scores(model: Scores, signals: Signals) -> Scores:
    if not signals.bullets:
        return model
    return Scores(
        clarity=round((model.clarity + _clarity(signals)) / 2),
        impact=_impact(signals),
        skills=model.skills,
        format=_format(signals) if signals.sections_found else model.format,
    )
