"""Turn an uploaded PDF into plain text, with a clear message for every way it can fail."""

import io
import re
import unicodedata
from dataclasses import dataclass

from pypdf import PdfReader

MAX_BYTES = 2 * 1024 * 1024
MAX_PAGES = 2
MAX_CHARS = 7000
MIN_CHARS = 200

# Every PDF maker stores bullets differently: control codes, private-use symbols, dingbats.
# Any lone symbol that opens a line is treated as one, except those that can start real text.
ODD_BULLET = re.compile(
    r"^[ \t]*(?:[^\w\s(\[\"'“‘$€£₹#+@<•]|\(cid:\d+\)|[o§¢])[ \t]+(?=\S)", re.MULTILINE
)

MESSAGES = {
    "not_pdf": "That file isn't a PDF. Export your resume as a PDF and try again.",
    "too_large": "That PDF is over 2 MB. Export a smaller version and try again.",
    "encrypted": "That PDF needs a password. Upload a version without one.",
    "broken": "That PDF can't be opened. Export it again from your editor and retry.",
    "too_many_pages": "That PDF is longer than 2 pages. Upload a 1 or 2 page version.",
    "no_text": (
        "There's no readable text in that PDF. It's probably a scan or an image. "
        "Export it from Word, Google Docs or your resume builder instead."
    ),
}


class ResumeError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code
        self.message = MESSAGES[code]


@dataclass(frozen=True)
class ResumeText:
    text: str
    truncated: bool


def extract_text(data: bytes) -> ResumeText:
    if b"%PDF-" not in data[:1024]:
        raise ResumeError("not_pdf")
    if len(data) > MAX_BYTES:
        raise ResumeError("too_large")

    try:
        reader = PdfReader(io.BytesIO(data))
        # Many exporters "encrypt" with an empty password just to restrict editing.
        if reader.is_encrypted and not reader.decrypt(""):
            raise ResumeError("encrypted")
        if len(reader.pages) > MAX_PAGES:
            raise ResumeError("too_many_pages")
        raw = "\n".join(page.extract_text() for page in reader.pages)
    except ResumeError:
        raise
    except Exception as error:  # pypdf raises many types on malformed files
        raise ResumeError("broken") from error

    text = unicodedata.normalize("NFKC", raw).replace("\x00", "").strip()
    text = ODD_BULLET.sub("• ", text)
    if len(text) < MIN_CHARS:
        raise ResumeError("no_text")
    if len(text) <= MAX_CHARS:
        return ResumeText(text, truncated=False)
    cut = text[:MAX_CHARS]
    return ResumeText(cut[: cut.rfind("\n")] if "\n" in cut else cut, truncated=True)
