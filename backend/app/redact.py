"""Strip contact details, name and college before any text leaves for the AI provider.

Contact details go for privacy. Name and college go for fairness too: the same resume must get the
same score whoever it belongs to. Spotting those two is best effort, and the site says so.
"""

import re

from app.signals import BULLET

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


COLLEGE = re.compile(
    r"\b(?:University of(?: [A-Z][\w'-]+)+"
    r"|(?:[A-Z][\w.&'-]*\s+){1,5}(?:University|College|Institute|Polytechnic)"
    r"(?:\s+of(?:\s+[A-Z][\w'-]+)+)?"
    r"|(?:IIT|NIT|IIIT|IIM|BITS|VIT)(?:[ -][A-Z][a-z]+)?"
    r"|MIT|UCLA|NYU|LSE|NUS|ETH)\b"
)
NAME = re.compile(r"[^\W\d_][\w.'’-]*(?: [^\W\d_][\w.'’-]*){1,3}")
NOT_A_NAME = re.compile(
    r"\b(?:resume|curriculum|vitae|experience|summary|profile|education|skills|engineer|developer"
    r"|manager|analyst|designer|nurse|teacher|assistant|consultant|scientist|director|executive)\b",
    re.IGNORECASE,
)


def _without_name(text: str) -> str:
    first = next((line.strip() for line in text.splitlines() if line.strip()), "")
    capitalised = all(part[0].isupper() for part in first.split())
    if not capitalised or not NAME.fullmatch(first) or NOT_A_NAME.search(first):
        return text
    text = text.replace(first, "[name]")
    for part in first.split():
        # Case matters: Grace Page must not turn "page load time" into "[name] load time".
        if len(part) > 2:
            text = re.sub(rf"\b{re.escape(part)}\b", "[name]", text)
    return text


def _without_college(text: str) -> str:
    # Bullets are left alone: they get quoted back, and there the place is part of the work.
    return "\n".join(
        line if BULLET.match(line) else COLLEGE.sub("[college]", line) for line in text.split("\n")
    )


def _phone(match: re.Match[str]) -> str:
    groups = re.findall(r"\d+", match.group())
    only_years = all(YEAR.fullmatch(group) for group in groups)
    is_phone = 10 <= sum(map(len, groups)) <= 15 and not only_years
    return "[phone]" if is_phone else match.group()


def redact(text: str) -> str:
    text = EMAIL.sub("[email]", text)
    text = URL.sub("[link]", text)
    text = PHONE.sub(_phone, text)
    return _without_name(_without_college(text))
