import pytest

from app.grounding import mentions_name, problem_with
from app.schemas import Fix


def check(resume, before, after):
    return problem_with(Fix(before=before, after=after, why="because"), resume)


BEFORE = "Responsible for various backend tasks in Python and Django"


def test_accepts_grounded_fix(resume_text):
    assert (
        check(resume_text, BEFORE, "Built [add number] backend services in Python and Django")
        is None
    )


def test_accepts_number_already_in_the_bullet(resume_text):
    before = "Reduced page load time by 40% by adding Redis caching"
    assert check(resume_text, before, "Cut page load time 40% by adding Redis caching") is None


def test_before_may_differ_in_spacing_and_quotes(resume_text):
    before = "Spearheaded  a spreadsheet that tracked\nthe team’s weekly deployments"
    assert check(resume_text, before, "Built a tracker for the team's weekly deployments") is None


def test_rejects_before_not_in_resume(resume_text):
    assert (
        check(resume_text, "Led a team of engineers at Google", "Led engineers")
        == "before_not_found"
    )


def test_rejects_invented_number(resume_text):
    assert check(resume_text, BEFORE, "Built 12 backend services in Python") == "invented_number"


def test_rejects_number_borrowed_from_another_bullet(resume_text):
    assert check(resume_text, BEFORE, "Sped up Python backend by 40%") == "invented_number"


@pytest.mark.parametrize(
    "phrase", ["five services", "dozens of services", "doubled throughput of services"]
)
def test_rejects_invented_number_in_words(resume_text, phrase):
    assert check(resume_text, BEFORE, f"Shipped {phrase} in Python") == "invented_number"


def test_rejects_invented_technology(resume_text):
    assert (
        check(resume_text, BEFORE, "Built backend services in Python on Kubernetes")
        == "invented_name"
    )


def test_allows_name_from_elsewhere_in_resume(resume_text):
    assert check(resume_text, BEFORE, "Built Python and Django services for Acme Widgets") is None


def test_rejects_unchanged_text(resume_text):
    assert check(resume_text, BEFORE, BEFORE + ".") == "unchanged"


def test_mentions_name(resume_text):
    assert mentions_name("Priya, your resume needs a nap", resume_text)
    assert not mentions_name("This resume needs a nap", resume_text)
