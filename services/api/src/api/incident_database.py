"""Incident database dependency sharing the existing SQLModel engine."""

from collections.abc import Generator

from fastapi import HTTPException
from sqlmodel import Session

from api.inventory_database import _database_url, get_engine


def get_incident_db() -> Generator[Session, None, None]:
    try:
        _database_url()
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail="Incident database is not configured") from error
    with Session(get_engine()) as session:
        yield session
