import pytest

from app.redact import redact


@pytest.mark.parametrize(
    "secret",
    [
        "priya@example.com",
        "first.last+jobs@mail.example.co.uk",
        "+91 98765 43210",
        "(415) 555-0132",
        "415.555.0132",
        "+44 20 7946 0958",
        "9876543210",
        "https://priya.dev/about",
        "www.priya.dev",
        "linkedin.com/in/priya-example",
        "github.com/priya",
        "priya.github.io",
    ],
)
def test_removes_contact_details(secret):
    assert secret not in redact(f"Contact: {secret} today")


@pytest.mark.parametrize(
    "kept",
    [
        "2019 - 2023",
        "2019-2021 2021-2023",
        "Jan 2019 to Mar 2023",
        "Socket.io",
        "ASP.NET/C#",
        "Node.js",
        "saved $1,200,000 in 12 months",
        "served 2500000 users",
        "Booking.com",
    ],
)
def test_keeps_resume_content(kept):
    assert kept in redact(f"Did {kept} well")
