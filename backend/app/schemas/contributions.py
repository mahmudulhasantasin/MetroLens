"""Citizen civic contribution schemas (points, levels, and badges)."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ContributionBreakdownItem(BaseModel):
    """One transparent line item explaining where points came from."""

    key: str
    label_en: str
    label_bn: str
    count: int = Field(ge=0)
    points_each: int = Field(ge=0)
    points: int = Field(ge=0)


class ContributionBadge(BaseModel):
    """A deterministic badge derived from real platform activity."""

    code: str
    label_en: str
    label_bn: str
    description_en: str
    description_bn: str
    earned: bool


class ContributionLevel(BaseModel):
    """A civic contribution level threshold."""

    code: str
    label_en: str
    label_bn: str
    min_points: int = Field(ge=0)


class ContributionSummary(BaseModel):
    """The signed-in citizen's contribution record.

    Points are derived from real reports and community confirmations only. They are
    never awarded for page visits, shares, or fabricated metrics.
    """

    points: int = Field(ge=0)
    level: ContributionLevel
    next_level: ContributionLevel | None = None
    points_to_next_level: int | None = Field(default=None, ge=0)
    progress_pct: int = Field(ge=0, le=100)
    breakdown: list[ContributionBreakdownItem] = Field(default_factory=list)
    badges: list[ContributionBadge] = Field(default_factory=list)
    award_rules: dict[str, int] = Field(default_factory=dict)
    disclaimer_en: str
    disclaimer_bn: str
