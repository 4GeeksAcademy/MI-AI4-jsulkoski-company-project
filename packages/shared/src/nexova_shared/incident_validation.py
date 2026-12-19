"""Validation rules shared by the incident analyzer and historical seed loader."""

import re
from typing import ClassVar

VALID_CATEGORIES = {"TECHNICAL", "BILLING", "ACCESS", "HR_QUERY", "COMPLAINT"}
VALID_STATUSES = {"OPEN", "CLOSED", "DISCARDED"}
TICKET_ID_PATTERN = r"^NXV-\d{6}$"
AGENT_ID_PATTERN = r"^AGT-\d{2}$"


class ValidationError:
    MISSING_CLIENT_COMPANY: ClassVar[str] = "missing_client_company"
    INVALID_CATEGORY: ClassVar[str] = "invalid_category"
    INVALID_EMAIL: ClassVar[str] = "invalid_email"
    CLOSED_NO_SCORE: ClassVar[str] = "closed_no_score"
    MISSING_DESCRIPTION: ClassVar[str] = "missing_description"
    INVALID_AGENT_ID: ClassVar[str] = "invalid_agent_id"
    INVALID_SATISFACTION: ClassVar[str] = "invalid_satisfaction"


def validate_email(email: str) -> bool:
    """Match the original analyzer's basic email validation."""
    return bool(email and "@" in email and email.strip())


def validate_agent_id(agent_id: str) -> bool:
    """Check the analyzer's AGT-XX identifier format."""
    return bool(agent_id and re.match(AGENT_ID_PATTERN, agent_id.strip()))


def validate_record(row: dict[str, str]) -> tuple[bool, str | None, list[str]]:
    """Return validity, primary error, and all errors for an analyzer CSV row."""
    errors: list[str] = []
    if not row.get("client_company", "").strip():
        errors.append(ValidationError.MISSING_CLIENT_COMPANY)

    category = row.get("category", "").strip()
    if category not in VALID_CATEGORIES:
        errors.append(ValidationError.INVALID_CATEGORY)

    if not validate_email(row.get("customer_email", "")):
        errors.append(ValidationError.INVALID_EMAIL)

    if len(row.get("description", "").strip()) < 5:
        errors.append(ValidationError.MISSING_DESCRIPTION)

    if not validate_agent_id(row.get("agent_id", "")):
        errors.append(ValidationError.INVALID_AGENT_ID)

    status = row.get("status", "").strip()
    if status not in VALID_STATUSES:
        errors.append("invalid_status")
    satisfaction = row.get("satisfaction_score", "").strip()
    if status == "CLOSED" and not satisfaction:
        errors.append(ValidationError.CLOSED_NO_SCORE)
    elif satisfaction:
        try:
            score = int(satisfaction)
            if not 1 <= score <= 5:
                errors.append(ValidationError.INVALID_SATISFACTION)
        except (TypeError, ValueError):
            errors.append(ValidationError.INVALID_SATISFACTION)

    return not errors, errors[0] if errors else None, errors
