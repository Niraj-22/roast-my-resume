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


HEADER = "Priya Example\npriya@example.com\nEducation\n"


@pytest.mark.parametrize(
    "college",
    [
        "Harvard University",
        "University of Example",
        "Massachusetts Institute of Technology",
        "Sunnydale Community College",
        "IIT Bombay",
        "MIT",
    ],
)
def test_removes_college(college):
    assert college not in redact(f"{HEADER}BSc Computer Science, {college}, 2021")
    assert "BSc Computer Science, [college]" in redact(
        f"{HEADER}BSc Computer Science, {college}, 2021"
    )


def test_removes_name_everywhere():
    text = redact("Priya Example\nEngineer\n• Priya led the launch")
    assert "Priya" not in text
    assert text.startswith("[name]")


@pytest.mark.parametrize(
    "first_line", ["Curriculum Vitae", "RESUME", "Senior Software Engineer", "Experience"]
)
def test_heading_is_not_mistaken_for_a_name(first_line):
    assert redact(f"{first_line}\nPython").startswith(first_line)


def test_bullets_keep_institutions_so_they_can_still_be_quoted():
    line = "• Built the admissions portal for Northgate University"
    assert line in redact(f"Priya Example\n{line}")


def test_surname_that_is_also_a_word_does_not_damage_bullets():
    assert "Cut page load time" in redact("Grace Page\n• Cut page load time")
