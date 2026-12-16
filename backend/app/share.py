"""The public side of a roast: a page that works without JavaScript, and its link-preview image.

The page is rendered here rather than in React because LinkedIn, WhatsApp and the rest read the HTML
and never run scripts.
"""

import io
from functools import cache
from pathlib import Path

from jinja2 import Environment, FileSystemLoader
from markupsafe import Markup
from PIL import Image, ImageDraw, ImageFont

from app.db import Card

HERE = Path(__file__).parent
ASSETS = HERE / "assets"
templates = Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=True)

INK, DIM, BULB = "#f8eadb", "#d6bcab", "#ffc04d"
LEFT, TEXT_WIDTH = 64, 690
HEADLINE_TOP, HEADLINE_HEIGHT = 132, 290


def share_page(card: Card | None, base_url: str) -> str:
    description = f"This resume scored {card.score} out of 100. See how yours does." if card else ""
    mic = Markup((ASSETS / "mic.svg").read_text("utf-8"))  # our own file, not user input
    return templates.get_template("share.html").render(
        card=card, base_url=base_url.rstrip("/"), description=description, mic=mic
    )


@cache
def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(ASSETS / f"{name}.ttf", size)


def drawable(text: str) -> str:
    """Only what the image font can draw. Anything else would appear as an empty box."""
    kept = "".join(c for c in text if c <= "\u00ff" or c in "–—‘’“”…€™")
    return " ".join(kept.split()) or "A resume got roasted."


def _wrap(text: str, font: ImageFont.FreeTypeFont) -> list[str]:
    lines: list[str] = []
    for word in text.split():
        longer = f"{lines[-1]} {word}" if lines else word
        if lines and font.getlength(longer) <= TEXT_WIDTH:
            lines[-1] = longer
            continue
        while font.getlength(word) > TEXT_WIDTH:  # one enormous word
            fits = next(
                n for n in range(len(word), 0, -1) if font.getlength(word[:n]) <= TEXT_WIDTH
            )
            lines.append(word[:fits])
            word = word[fits:]
        lines.append(word)
    return lines


def _fit(text: str) -> tuple[str, ImageFont.FreeTypeFont]:
    """The largest size at which the joke fits its space."""
    for size in range(66, 21, -4):
        font = _font("dela-gothic-one", size)
        lines = _wrap(text, font)
        if len(lines) * size * 1.2 <= HEADLINE_HEIGHT:
            break
    return "\n".join(lines), font


def preview_image(card: Card) -> bytes:
    image = Image.open(ASSETS / "card.png").convert("RGB")
    draw = ImageDraw.Draw(image)
    draw.text((LEFT, 48), "Roast My Resume", INK, _font("dela-gothic-one", 30))

    text, font = _fit(drawable(card.headline))
    draw.multiline_text((LEFT, HEADLINE_TOP), text, BULB, font, spacing=font.size * 0.12)

    number = _font("dela-gothic-one", 108)
    draw.text((LEFT, 566), str(card.score), INK, number, anchor="ls")
    after = LEFT + number.getlength(str(card.score)) + 22
    draw.text((after, 566), "out of 100", DIM, _font("onest-500", 36), anchor="ls")

    out = io.BytesIO()
    image.quantize(128, dither=Image.Dither.NONE).save(out, "PNG", optimize=True)
    return out.getvalue()
