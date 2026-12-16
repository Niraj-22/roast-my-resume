import io
import os

import psycopg
import pytest
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas

from app.db import migrate

RESUME = """Priya Example
priya@example.com | +91 98765 43210 | linkedin.com/in/priya-example
Experience
Software Engineer, Acme Widgets, 2021 - 2024
• Responsible for various backend tasks in Python and Django
• Spearheaded a spreadsheet that tracked the team's weekly deployments
• Reduced page load time by 40% by adding Redis caching
• Helped with onboarding of 3 junior developers
Skills
Python, Django, Redis, PostgreSQL, Socket.io, teamwork, Microsoft Word
Education
B.Tech Computer Science, Example University, 2021
"""


def make_pdf(pages: list[str]) -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    for page in pages:
        y = 800
        for line in page.splitlines():
            pdf.drawString(40, y, line)
            y -= 16
        pdf.showPage()
    pdf.save()
    return buffer.getvalue()


def encrypt(data: bytes, user_password: str) -> bytes:
    writer = PdfWriter(clone_from=PdfReader(io.BytesIO(data)))
    writer.encrypt(user_password=user_password, owner_password="owner", algorithm="AES-256")
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


@pytest.fixture
def resume_text() -> str:
    return RESUME


@pytest.fixture
def resume_pdf() -> bytes:
    return make_pdf([RESUME])


TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://postgres:postgres@localhost:54329/roast_test"
)


@pytest.fixture(scope="session")
def _migrated():
    migrate(TEST_DATABASE_URL)


@pytest.fixture
def db_url(_migrated) -> str:
    with psycopg.connect(TEST_DATABASE_URL) as db:
        db.execute("truncate roasts, usage")
    return TEST_DATABASE_URL
