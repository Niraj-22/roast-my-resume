from app.signals import count_signals


def test_counts_facts(resume_text):
    s = count_signals(resume_text)
    assert s.bullets == 4
    assert s.bullets_with_numbers == 2
    assert s.weak_openers == 2
    assert set(s.sections_found) == {"experience", "skills", "education"}


def test_wrapped_bullet_counts_once():
    s = count_signals(
        "Experience\n• Built a tool that helps the whole\nteam ship 20% faster\n• Fixed bugs"
    )
    assert s.bullets == 2
    assert s.bullets_with_numbers == 1


def test_year_is_not_a_metric():
    assert count_signals("• Joined the platform team in 2021").bullets_with_numbers == 0


def test_no_bullets_does_not_crash():
    assert count_signals("just some text").bullets == 0
