"""Persistent centralized incident records and seed idempotency keys."""

from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import CheckConstraint, Column, DateTime, String
from sqlmodel import Field, SQLModel


class IncidentCategory(StrEnum):
    TECHNICAL_FAILURE = "technical_failure"
    PROCESS_ERROR = "process_error"
    CLIENT_COMPLAINT = "client_complaint"
    CANDIDATE_ISSUE = "candidate_issue"
    STAFF_ISSUE = "staff_issue"
    SLA_BREACH = "sla_breach"
    DATA_QUALITY = "data_quality"
    OTHER = "other"


class IncidentStatus(StrEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    DISCARDED = "discarded"


class IncidentOrigin(StrEnum):
    CUSTOMER = "customer"
    BRANCH = "branch"
    INTERNAL = "internal"


class IncidentBranch(StrEnum):
    CENTRAL = "central"
    VALENCIA_OPERATIONS = "valencia_operations"
    MIAMI_OFFICE = "miami_office"
    REMOTE = "remote"


def utc_now() -> datetime:
    return datetime.now(UTC)


class Incident(SQLModel, table=True):
    __table_args__ = (
        CheckConstraint("category IN ('technical_failure','process_error','client_complaint','candidate_issue','staff_issue','sla_breach','data_quality','other')", name="ck_incident_category"),
        CheckConstraint("status IN ('open','in_progress','resolved','discarded')", name="ck_incident_status"),
        CheckConstraint("origin IN ('customer','branch','internal')", name="ck_incident_origin"),
        CheckConstraint("branch IN ('central','valencia_operations','miami_office','remote')", name="ck_incident_branch"),
    )

    id: int | None = Field(default=None, primary_key=True)
    title: str = Field(min_length=1, max_length=120, index=True)
    description: str = Field(min_length=1)
    category: str = Field(index=True, sa_type=String)
    status: str = Field(default=IncidentStatus.OPEN.value, index=True, sa_type=String)
    origin: str = Field(index=True, sa_type=String)
    branch: str = Field(index=True, sa_type=String)
    created_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False, index=True))
    updated_at: datetime = Field(default_factory=utc_now, sa_column=Column(DateTime(timezone=True), nullable=False))


class IncidentSeedKey(SQLModel, table=True):
    """Private idempotency ledger; CSV identifiers are not incident fields."""

    source_key: str = Field(primary_key=True, max_length=256)
    incident_id: int = Field(foreign_key="incident.id", index=True)
    created_at: datetime = Field(default_factory=utc_now)
