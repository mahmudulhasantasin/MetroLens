"""Citizen civic contribution router (points, level, and badges)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, get_current_user
from app.db.session import get_db
from app.schemas.contributions import ContributionSummary
from app.services.contributions import get_contribution_summary

router = APIRouter(prefix="/me", tags=["contributions"])


@router.get("/contributions", response_model=ContributionSummary)
def read_my_contributions(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ContributionSummary:
    """Return the signed-in citizen's points, level, and badges."""
    return get_contribution_summary(db, user_id=user.user_id)
