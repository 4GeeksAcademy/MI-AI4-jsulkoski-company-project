"""CRUD and summary endpoints for the centralized incident manager."""

from collections import Counter
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from api.incident_database import get_incident_db
from api.incident_models import (
    Incident,
    IncidentBranch,
    IncidentCategory,
    IncidentOrigin,
    IncidentStatus,
)
from api.incident_schemas import (
    IncidentCreate,
    IncidentRead,
    IncidentStatusUpdate,
    IncidentSummary,
)
from api.security import get_current_user

router = APIRouter(prefix="/api/incidents", tags=["incident manager"], dependencies=[Depends(get_current_user)])


@router.post("", response_model=IncidentRead, status_code=201)
def create_incident(payload: IncidentCreate, session: Annotated[Session, Depends(get_incident_db)]) -> Incident:
    incident = Incident(**payload.model_dump())
    session.add(incident)
    session.commit()
    session.refresh(incident)
    return incident


@router.get("", response_model=list[IncidentRead])
def list_incidents(
    session: Annotated[Session, Depends(get_incident_db)],
    status: IncidentStatus | None = None,
    origin: IncidentOrigin | None = None,
    branch: IncidentBranch | None = None,
    category: IncidentCategory | None = None,
) -> list[Incident]:
    statement = select(Incident).order_by(Incident.created_at.desc(), Incident.id.desc())
    for field, value in ((Incident.status, status), (Incident.origin, origin), (Incident.branch, branch), (Incident.category, category)):
        if value is not None:
            statement = statement.where(field == value)
    return list(session.exec(statement).all())


@router.get("/summary", response_model=IncidentSummary)
def incident_summary(session: Annotated[Session, Depends(get_incident_db)]) -> dict[str, object]:
    incidents = session.exec(select(Incident)).all()
    return {
        "total": len(incidents),
        "by_status": dict(Counter(str(item.status) for item in incidents)),
        "by_category": dict(Counter(str(item.category) for item in incidents)),
        "by_origin": dict(Counter(str(item.origin) for item in incidents)),
        "by_branch": dict(Counter(str(item.branch) for item in incidents)),
    }


@router.get("/{incident_id}", response_model=IncidentRead)
def get_incident(incident_id: int, session: Annotated[Session, Depends(get_incident_db)]) -> Incident:
    incident = session.get(Incident, incident_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@router.patch("/{incident_id}/status", response_model=IncidentRead)
def update_incident_status(
    incident_id: int,
    payload: IncidentStatusUpdate,
    session: Annotated[Session, Depends(get_incident_db)],
) -> Incident:
    incident = session.get(Incident, incident_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")

    valid_transitions = {
        IncidentStatus.OPEN.value: {IncidentStatus.IN_PROGRESS.value, IncidentStatus.DISCARDED.value},
        IncidentStatus.IN_PROGRESS.value: {IncidentStatus.RESOLVED.value, IncidentStatus.DISCARDED.value},
        IncidentStatus.RESOLVED.value: set(),
        IncidentStatus.DISCARDED.value: set(),
    }
    current_status = str(incident.status)
    next_status = payload.status.value
    if next_status not in valid_transitions[current_status]:
        raise HTTPException(
            status_code=400,
            detail={"field": "status", "message": f"Cannot change status from {current_status} to {next_status}."},
        )

    incident.status = next_status
    incident.updated_at = datetime.now(UTC)
    session.add(incident)
    session.commit()
    session.refresh(incident)
    return incident
