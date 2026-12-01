"""
Nexova Support Ticket Analysis API

FastAPI backend for processing and analyzing support incident data.
"""

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Dict, Optional
import sys
import os

# Add shared directory to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../shared'))

from incident_analysis import analyze_csv_data, generate_csv_export

# Initialize FastAPI app
app = FastAPI(
    title="Nexova Incident Analysis API",
    description="API for analyzing support ticket data",
    version="1.0.0"
)

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Store last analysis results in memory (in production, use database)
last_analysis_results: Optional[Dict] = None


class AnalysisResponse(BaseModel):
    """Response model for analysis endpoint"""
    total_records: int
    valid_records: int
    invalid_records: int
    invalid_breakdown: Dict[str, int]
    category_breakdown: Dict[str, int]
    status_breakdown: Dict[str, int]
    avg_satisfaction: float
    num_closed_with_score: int
    satisfaction_distribution: Dict[int, int]


@app.get("/", tags=["Health"])
async def root():
    """Health check endpoint"""
    return {
        "status": "ok",
        "service": "Nexova Incident Analysis API",
        "version": "1.0.0"
    }


@app.post("/api/incidents/analyze", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze_incidents(file: UploadFile = File(...)):
    """
    Analyze a CSV file of support incidents.
    
    Args:
        file: CSV file with incident data
        
    Returns:
        Analysis metrics as JSON
        
    Raises:
        400: Invalid file format or structure
        413: File too large
    """
    global last_analysis_results
    
    # Validate file type
    if not file.filename.endswith('.csv'):
        raise HTTPException(
            status_code=400,
            detail="File must be a CSV file (.csv)"
        )
    
    try:
        # Read file content
        content = await file.read()
        if not content:
            raise HTTPException(
                status_code=400,
                detail="File is empty"
            )
        
        # Limit file size (5MB)
        if len(content) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="File is too large (max 5MB)"
            )
        
        # Decode content
        try:
            csv_content = content.decode('utf-8')
        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail="File must be UTF-8 encoded"
            )
        
        # Analyze CSV
        metrics, error = analyze_csv_data(csv_content)
        
        if error:
            raise HTTPException(
                status_code=400,
                detail=error
            )
        
        # Store results for export
        last_analysis_results = metrics
        
        return AnalysisResponse(**metrics)
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing file: {str(e)}"
        )


@app.get("/api/incidents/results/export", tags=["Results"])
async def export_results():
    """
    Export the last analysis results as CSV.
    
    Returns:
        CSV file download
        
    Raises:
        404: No analysis results available
    """
    global last_analysis_results
    
    if not last_analysis_results:
        raise HTTPException(
            status_code=404,
            detail="No analysis results available. Please analyze a CSV file first."
        )
    
    try:
        csv_content = generate_csv_export(last_analysis_results)
        
        # Return as downloadable file
        return FileResponse(
            iter([csv_content.encode('utf-8')]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=results.csv"}
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error generating export: {str(e)}"
        )


@app.get("/api/health", tags=["Health"])
async def health_check():
    """Detailed health check"""
    return {
        "status": "healthy",
        "has_results": last_analysis_results is not None
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
