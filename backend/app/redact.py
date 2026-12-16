"""Strip contact details before any text leaves for the AI provider.

Names are not removed: there is no reliable way to spot them, and the upload screen says so.
"""

import re

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
# Bare domains are limited to profile hosts, so "Socket.io" and "Booking.com" survive.
URL = re.compile(
    r"(?:https?://|www\.)\S+"
    r"|\b(?:[\w-]+\.)*(?:linkedin|github|gitlab|behance|dribbble|medium|leetcode|twitter)\.com(?:/\S*)?"
    r"|\b[\w-]+\.(?:github\.io|vercel\.app|netlify\.app|pages\.dev)(?:/\S*)?",
    re.IGNORECASE,
)
PHONE = re.compile(r"(?<![\w$€£₹.,])\+?\(?\d[\d ().\-–]{8,}\d(?!\w)")
YEAR = re.compile(r"(?:19|20)\d{2}")


def _phone(match: re.Match[str]) -> str:
    groups = re.findall(r"\d+", match.group())
    only_years = all(YEAR.fullmatch(group) for group in groups)
    is_phone = 10 <= sum(map(len, groups)) <= 15 and not only_years
    return "[phone]" if is_phone else match.group()


def redact(text: str) -> str:
    text = EMAIL.sub("[email]", text)
    text = URL.sub("[link]", text)
    return PHONE.sub(_phone, text)
