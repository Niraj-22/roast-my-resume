from pathlib import Path

import pytest

from app.pdf import MAX_BYTES, MAX_CHARS, ResumeError, extract_text
from app.signals import count_signals
from tests.conftest import RESUME, encrypt, make_pdf


def code_for(data: bytes) -> str:
    with pytest.raises(ResumeError) as error:
        extract_text(data)
    assert error.value.message
    return error.value.code


def test_extracts_text(resume_pdf):
    text = extract_text(resume_pdf).text
    assert "Reduced page load time by 40%" in text
    assert "Priya Example" in text


def test_two_pages_are_fine():
    assert extract_text(make_pdf([RESUME, RESUME])).text.count("Acme Widgets") == 2


def test_rejects_three_pages():
    assert code_for(make_pdf([RESUME] * 3)) == "too_many_pages"


def test_rejects_scanned_pdf_with_no_text():
    assert code_for(make_pdf([""])) == "no_text"


def test_rejects_non_pdf():
    assert code_for(b"PK\x03\x04 this is a docx") == "not_pdf"


def test_rejects_empty_file():
    assert code_for(b"") == "not_pdf"


def test_rejects_broken_pdf(resume_pdf):
    assert code_for(b"%PDF-1.7\n" + b"garbage " * 50) == "broken"


def test_rejects_oversized_file():
    assert code_for(b"%PDF-1.7" + b"0" * MAX_BYTES) == "too_large"


def test_rejects_password_protected(resume_pdf):
    assert code_for(encrypt(resume_pdf, "secret")) == "encrypted"


def test_reads_pdf_that_only_restricts_editing(resume_pdf):
    assert "Acme Widgets" in extract_text(encrypt(resume_pdf, "")).text


def test_long_resume_is_cut_and_flagged():
    page = "\n".join(["word " * 18] * 48)
    result = extract_text(make_pdf([page, page]))
    assert len(result.text) <= MAX_CHARS
    assert result.truncated


@pytest.mark.parametrize("maker", ["chrome", "libreoffice"])
def test_bullets_survive_real_pdf_makers(maker):
    """Chrome draws bullets as shapes, so no symbol reaches the text. Office uses private symbols."""
    data = (Path(__file__).parent / "fixtures" / f"{maker}.pdf").read_bytes()
    signals = count_signals(extract_text(data).text)
    assert signals.bullets == 4
    assert signals.bullets_with_numbers == 3
    assert signals.weak_openers == 1


def test_our_own_test_pdf_keeps_its_bullets(resume_pdf):
    assert "• Reduced page load time" in extract_text(resume_pdf).text


@pytest.mark.parametrize(
    "line", ["$2M raised in seed funding", "+91 98765 43210", "(Remote) Engineer"]
)
def test_ordinary_lines_are_not_turned_into_bullets(line):
    assert f"\n{line}" in extract_text(make_pdf([f"{RESUME}\n{line}"])).text
