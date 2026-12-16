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
    after = "Added Redis caching to [add which pages], reducing load time by 40%"
    assert check(resume_text, before, after) is None


def test_rejects_swapping_one_word(resume_text):
    before = "Reduced page load time by 40% by adding Redis caching"
    after = "Reduced page load time by 40% using Redis caching"
    assert check(resume_text, before, after) == "cosmetic"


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


SHEET = "Spearheaded a spreadsheet that tracked the team's weekly deployments"


@pytest.mark.parametrize(
    "after",
    [
        # Real outputs from the model: no invented number, but an invented project or result.
        "Implemented an automated deployment dashboard, cutting tracking time by [add number]",
        "Built a deployment dashboard that replaced manual status meetings for the team",
        "Created a deployment tracking spreadsheet, reducing status-update time by [add number]",
    ],
)
def test_rejects_invented_story(resume_text, after):
    assert check(resume_text, SHEET, after) in ("invented_result", "invented_story")


@pytest.mark.parametrize(
    ("before", "after"),
    [
        (SHEET, "Built the spreadsheet the team used to track [add number] deployments a week"),
        (
            "Helped with onboarding of 3 junior developers",
            "Onboarded 3 junior developers, who [add result]",
        ),
        (BEFORE, "Built [add what you built] in Python and Django, used by [add number] people"),
    ],
)
def test_accepts_blanks_instead_of_claims(resume_text, before, after):
    assert check(resume_text, before, after) is None


def test_same_result_in_another_tense_is_not_invented():
    before = "Built a forecast in LightGBM for 24,000 products that cut food waste by 19%"
    after = "Forecast demand for 24,000 products in LightGBM, cutting food waste by 19% across [add number] stores"
    assert check(before, before, after) is None


@pytest.mark.parametrize(
    ("before", "after"),
    [
        (
            "Tasked with making food",
            "Prepared food orders, completing [add number] meals per shift",
        ),
        (
            "Worked the till and did stock",
            "Operated cash register for [add number] transactions and restocked [add number] items per shift",
        ),
    ],
)
def test_the_label_after_a_blank_is_not_a_new_claim(before, after):
    assert check(before, before, after) is None


def test_rejects_claims_of_standards_nobody_mentioned():
    before = "Tasked with making food"
    after = "Prepared [add number] meals per shift, maintaining food safety standards"
    assert check(before, before, after) == "invented_result"
