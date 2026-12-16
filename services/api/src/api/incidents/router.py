"""Original incident endpoints with JWT access and a separate latest result per user."""
import csv
from io import StringIO
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel

from api.incidents.analysis import analyze_csv_data, generate_csv_export
from api.security import get_current_user

router = APIRouter(tags=["incidents"])
CurrentUser = Annotated[dict, Depends(get_current_user)]
MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_CACHED_USERS = 256


class AnalysisResponse(BaseModel):
    total_records: int
    valid_records: int
    invalid_records: int
    invalid_breakdown: dict[str, int]
    category_breakdown: dict[str, int]
    status_breakdown: dict[str, int]
    avg_satisfaction: float
    num_closed_with_score: int
    satisfaction_distribution: dict[int, int]


@router.post("/api/incidents/analyze", response_model=AnalysisResponse)
async def analyze_incidents(request: Request, current_user: CurrentUser, file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV file (.csv)")
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="File is empty")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File is too large (max 5MB)")
    try:
        csv_content = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="File must be UTF-8 encoded") from None
    required_fields = {"ticket_id", "date", "client_company", "category", "description", "agent_id", "status", "customer_email", "satisfaction_score"}
    if not required_fields.issubset(csv.DictReader(StringIO(csv_content)).fieldnames or []):
        raise HTTPException(status_code=400, detail="CSV is missing required incident columns")
    metrics, error = analyze_csv_data(csv_content)
    if error:
        raise HTTPException(status_code=400, detail=error)
    response = AnalysisResponse(**metrics)
    results = request.app.state.incident_results
    results[current_user["id"]] = response.model_dump()
    results.move_to_end(current_user["id"])
    if len(results) > MAX_CACHED_USERS:
        results.popitem(last=False)
    return response


@router.get("/api/incidents/results/export")
async def export_results(request: Request, current_user: CurrentUser):
    metrics = request.app.state.incident_results.get(current_user["id"])
    if metrics is None:
        raise HTTPException(status_code=404, detail="No analysis results available. Please analyze a CSV file first.")
    return Response(
        generate_csv_export(metrics),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=results.csv"},
    )


@router.get("/api/health")
async def health_check(request: Request, current_user: CurrentUser):
    return {"status": "healthy", "has_results": current_user["id"] in request.app.state.incident_results}
