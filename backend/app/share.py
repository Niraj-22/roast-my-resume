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

PAPER, BLUE, DEEP, WHITE, PALE = "#f9fafd", "#044bd0", "#0a2f9c", "#f9fafd", "#cfdcf8"
WIDTH, HEIGHT, SPLIT = 1200, 630, 430
LEFT, TEXT_WIDTH, TEXT_HEIGHT = SPLIT + 64, 640, 390


NEEDED = [
    *(
        ASSETS / name
        for name in ("mic.svg", "albert-800.ttf", "albert-500.ttf", "shantell-600.ttf")
    ),
    HERE / "templates" / "share.html",
    HERE.parent / "schema.sql",
]


def assets_present() -> bool:
    """Whether the deployed bundle kept the files the share page and image are made from."""
    return all(path.is_file() for path in NEEDED)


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
    for size in range(72, 21, -4):
        font = _font("shantell-600", size)
        lines = _wrap(text, font)
        if len(lines) * size * 1.24 <= TEXT_HEIGHT:
            break
    return "\n".join(lines), font


def preview_image(card: Card) -> bytes:
    """The score on blue, the joke handwritten on white."""
    image = Image.new("RGB", (WIDTH, HEIGHT), PAPER)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, SPLIT, HEIGHT), BLUE)

    number = _font("albert-800", 190 if card.score == 100 else 250)
    draw.text((SPLIT / 2, HEIGHT / 2 + 40), str(card.score), WHITE, number, anchor="ms")
    draw.text(
        (SPLIT / 2, HEIGHT / 2 + 108), "out of 100", PALE, _font("albert-500", 38), anchor="ms"
    )

    text, font = _fit(drawable(card.headline))
    draw.multiline_text(
        (LEFT, HEIGHT / 2 - 24), text, BLUE, font, anchor="lm", spacing=font.size * 0.14
    )
    draw.text((LEFT, HEIGHT - 48), "Roast My Resume", DEEP, _font("shantell-600", 32), anchor="ls")

    out = io.BytesIO()
    image.quantize(64, dither=Image.Dither.NONE).save(out, "PNG", optimize=True)
    return out.getvalue()
