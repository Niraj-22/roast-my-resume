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


def test_word_export_bullets_are_recognised():
    """Word's PDF export turns its bullets into this private-use character."""
    assert count_signals("Experience\n Built a tool\n Fixed bugs").bullets == 2


def test_section_headings_are_found_in_real_wordings():
    s = count_signals("WORK EXPERIENCE & INTERNSHIPS\nTechnical Skills:\nEducation and Training")
    assert set(s.sections_found) == {"experience", "skills", "education"}


NO_SYMBOLS = """Amara Example
Summary
Built for scale and led by curiosity
Experience
Backend Engineer, Tidepool, 2021 - 2024
Cut latency from 900 ms to 210 ms by moving fraud checks out of the request and into
Kafka, saving 3 servers
Manage a rota of 6 people
Responsible for on-call
Remote, London
Skills
Managed Kubernetes, Go
"""


def test_bullets_without_symbols_are_found_by_their_verbs():
    s = count_signals(NO_SYMBOLS)
    assert s.bullets == 3
    assert s.bullets_with_numbers == 2
    assert s.weak_openers == 1


def test_wrap_that_starts_with_a_capital_still_belongs_to_its_bullet():
    text = "Experience\n• Cut latency by moving the slow fraud checks out of the request and into\nKafka, saving 3 servers\n• Fixed bugs"
    s = count_signals(text)
    assert s.bullets == 2
    assert s.bullets_with_numbers == 1
