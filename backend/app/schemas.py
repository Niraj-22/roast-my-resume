from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Level = Literal["mild", "spicy", "brutal"]
PartScore = Annotated[int, Field(ge=0, le=25)]
RoastLine = Annotated[str, Field(min_length=1, max_length=300)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Scores(Strict):
    clarity: PartScore
    impact: PartScore
    skills: PartScore
    format: PartScore

    @property
    def total(self) -> int:
        return self.clarity + self.impact + self.skills + self.format


class Fix(Strict):
    before: str
    after: str
    why: str


class ModelOutput(Strict):
    """What the model must return."""

    roast: Annotated[list[RoastLine], Field(min_length=5, max_length=5)]
    scores: Scores
    fixes: list[Fix]
    headline: Annotated[str, Field(min_length=1, max_length=160)]


class Report(BaseModel):
    """What the visitor gets."""

    roast: list[str]
    scores: Scores
    total: int
    fixes: list[Fix]
    headline: str


def _plain(node: object) -> object:
    """Drop limits that constrained decoding may not support. Pydantic still enforces them."""
    unsupported = {"minItems", "maxItems", "minLength", "maxLength", "minimum", "maximum", "title"}
    if isinstance(node, dict):
        return {k: _plain(v) for k, v in node.items() if k not in unsupported}
    if isinstance(node, list):
        return [_plain(item) for item in node]
    return node


MODEL_SCHEMA = _plain(ModelOutput.model_json_schema())
