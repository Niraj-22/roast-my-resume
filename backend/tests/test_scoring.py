from app.schemas import Scores
from app.scoring import final_scores
from app.signals import count_signals

MODEL = Scores(clarity=15, impact=15, skills=15, format=15)


def resume(*bullets: str) -> str:
    lines = "\n".join(f"• {b}" for b in bullets)
    return f"Experience\n{lines}\nSkills\nPython\nEducation\nBSc"


WEAK = resume(
    "Responsible for tasks", "Helped with things", "Worked on the site", "Assisted the team"
)
STRONG = resume(
    "Cut latency by 40%", "Led 4 engineers", "Served 1.2 million requests", "Trained 6 reps"
)


def score(text: str, model: Scores = MODEL) -> Scores:
    return final_scores(model, count_signals(text))


def test_measured_parts_ignore_the_models_mood():
    generous = Scores(clarity=15, impact=25, skills=15, format=25)
    harsh = Scores(clarity=15, impact=0, skills=15, format=0)
    assert score(STRONG, generous) == score(STRONG, harsh)


def test_results_beat_duties():
    assert score(WEAK).impact <= 6
    assert score(STRONG).impact >= 22
    assert score(STRONG).clarity > score(WEAK).clarity


def test_scale_counts_in_any_job():
    nurse = resume("Cared for up to 8 patients a shift", "Wrote care plans", "Ran handovers")
    assert score(nurse).impact > score(WEAK).impact


def test_skills_stay_the_models_call():
    assert score(WEAK, Scores(clarity=1, impact=1, skills=19, format=1)).skills == 19


def test_without_readable_bullets_the_model_decides():
    assert score("A plain paragraph about work, with no bullets or headings.") == MODEL


def test_scores_stay_in_range():
    for model in (
        Scores(clarity=0, impact=0, skills=0, format=0),
        Scores(clarity=25, impact=25, skills=25, format=25),
    ):
        for text in (WEAK, STRONG):
            assert all(0 <= v <= 25 for v in score(text, model).model_dump().values())
