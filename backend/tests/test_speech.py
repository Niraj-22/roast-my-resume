from datetime import UTC, datetime, timedelta

import pytest

from app.speech import MAX_INPUT, script, sign, speakable, verify

NOW = datetime(2026, 12, 16, 23, 30, tzinfo=UTC)


def test_only_lines_we_wrote_can_be_spoken():
    token = sign("A joke.", "spicy", "secret", NOW)
    assert verify(token, "A joke.", "spicy", "secret", NOW)
    assert not verify(token, "Something else.", "spicy", "secret", NOW)
    assert not verify(token, "A joke.", "brutal", "secret", NOW)
    assert not verify(token, "A joke.", "spicy", "other", NOW)


@pytest.mark.parametrize("junk", ["", ".", "x.y", "2026-12-16", "2026-12-16.zzz", "é.é"])
def test_junk_tokens_are_refused(junk):
    assert not verify(junk, "A joke.", "spicy", "secret", NOW)


def test_token_survives_midnight_but_not_two_days():
    token = sign("A joke.", "spicy", "secret", NOW)
    assert verify(token, "A joke.", "spicy", "secret", NOW + timedelta(hours=1))
    assert not verify(token, "A joke.", "spicy", "secret", NOW + timedelta(days=2))


def test_script_directs_the_voice_and_drops_brackets_from_the_joke():
    """Brackets are stage directions to this model, and a resume could smuggle some in."""
    spoken = script("“Worked at [scream] Initech” – bold.", "brutal")
    assert spoken.startswith("[deadpan] ")
    assert spoken.count("[") == 1


def test_show_is_spoken_whole_or_not_at_all():
    assert speakable(["short"] * 5, "mild")
    assert not speakable(["short"] * 4 + ["x" * MAX_INPUT], "mild")
