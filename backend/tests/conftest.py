import io

import pytest
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas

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
