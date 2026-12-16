import io
from uuid import UUID

import pytest
from PIL import Image

from app.db import Card
from app.share import drawable, preview_image, share_page

ID = UUID("00000000-0000-0000-0000-000000000001")
URL = "https://roast.example"


def card(headline="Spearheaded a spreadsheet. Columbus did less.", score=55) -> Card:
    return Card(id=ID, level="spicy", score=score, headline=headline)


def test_page_carries_everything_a_link_preview_needs():
    page = share_page(card(), URL)
    assert (
        '<meta property="og:title" content="Spearheaded a spreadsheet. Columbus did less."' in page
    )
    assert f'<meta property="og:image" content="{URL}/api/og/{ID}.png"' in page
    assert f'<meta property="og:url" content="{URL}/r/{ID}"' in page
    assert 'content="summary_large_image"' in page
    assert "55" in page


def test_headline_cannot_inject_markup():
    page = share_page(card('"><script>alert(1)</script>'), URL)
    assert "<script" not in page
    assert "&lt;script&gt;" in page


def test_search_engines_are_asked_to_stay_away():
    assert '<meta name="robots" content="noindex"' in share_page(card(), URL)


@pytest.mark.parametrize(
    "headline",
    [
        "Short.",
        "word " * 32,
        "Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen again",
        "₹ 日本 🙂",
    ],
)
@pytest.mark.parametrize("score", [0, 100])
def test_preview_image_is_the_right_size_whatever_the_text(headline, score):
    png = preview_image(card(headline, score))
    image = Image.open(io.BytesIO(png))
    assert image.size == (1200, 630)
    assert len(png) < 600_000  # WhatsApp skips heavy previews


def test_characters_the_font_lacks_are_left_out_of_the_image():
    assert drawable("Cost ₹5 🙂 – “fine” résumé") == "Cost 5 – “fine” résumé"


def test_image_still_says_something_if_nothing_is_drawable():
    assert drawable("日本") == "A resume got roasted."
