# Nexova Incident Analysis API

FastAPI backend for processing and analyzing support ticket CSV files.

## Setup

### Installation

```bash
cd services/api
pip install -r requirements.txt
```

### Running the Server

```bash
python main.py
```

The API will be available at `http://localhost:8000`

**Interactive Documentation:**
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Endpoints

### POST `/api/incidents/analyze`

Analyze a CSV file of support incidents.

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: CSV file

**Response (200 OK):**
```json
{
  "total_records": 100,
  "valid_records": 96,
  "invalid_records": 4,
  "invalid_breakdown": {
    "missing_client_company": 1,
    "invalid_category": 1,
    "invalid_email": 1,
    "closed_no_score": 1
  },
  "category_breakdown": {
    "TECHNICAL": 28,
    "BILLING": 18,
    "ACCESS": 21,
    "HR_QUERY": 17,
    "COMPLAINT": 12
  },
  "status_breakdown": {
    "OPEN": 27,
    "CLOSED": 56,
    "DISCARDED": 13
  },
  "avg_satisfaction": 3.84,
  "num_closed_with_score": 56,
  "satisfaction_distribution": {
    "1": 2,
    "2": 5,
    "3": 10,
    "4": 22,
    "5": 17
  }
}
```

**Error Responses:**

- **400 Bad Request**: Invalid file format, empty file, or CSV parsing error
  ```json
  {"detail": "File must be a CSV file (.csv)"}
  ```

- **413 Payload Too Large**: File exceeds 5MB
  ```json
  {"detail": "File is too large (max 5MB)"}
  ```

- **500 Internal Server Error**: Unexpected server error
  ```json
  {"detail": "Error processing file: ..."}
  ```

### GET `/api/incidents/results/export`

Download the last analysis results as CSV.

**Request:**
- Method: `GET`

**Response (200 OK):**
- Returns CSV file as attachment: `results.csv`

**Error Responses:**

- **404 Not Found**: No analysis results available
  ```json
  {"detail": "No analysis results available. Please analyze a CSV file first."}
  ```

### GET `/api/health`

Health check endpoint.

**Response (200 OK):**
```json
{
  "status": "healthy",
  "has_results": true
}
```

## Usage Example

### Using cURL

**Upload CSV for analysis:**
```bash
curl -X POST -F "file=@incidents-nexova.csv" \
  http://localhost:8000/api/incidents/analyze
```

**Download results:**
```bash
curl -X GET http://localhost:8000/api/incidents/results/export \
  -o results.csv
```

### Using Python requests

```python
import requests

# Analyze
files = {'file': open('incidents-nexova.csv', 'rb')}
response = requests.post('http://localhost:8000/api/incidents/analyze', files=files)
metrics = response.json()
print(f"Valid records: {metrics['valid_records']}")

# Export
response = requests.get('http://localhost:8000/api/incidents/results/export')
with open('results.csv', 'wb') as f:
    f.write(response.content)
```

## API Features

- ✅ CSV file validation
- ✅ Detection of 7 error types
- ✅ Automatic metrics calculation
- ✅ JSON response format
- ✅ CSV export functionality
- ✅ CORS support for frontend
- ✅ File size limit (5MB)
- ✅ Automatic documentation (Swagger)
- ✅ Sensitive data protection (no emails in responses)

## Architecture

The API reuses the same validation and metrics logic from the CLI script (`scripts/analyze.py`), ensuring consistency between the script and the API.

**Code sharing:**
- Shared validation logic: `shared/incident_analysis.py`
- CLI script: `scripts/analyze.py`
- FastAPI backend: `services/api/main.py`

## Development

### Running with auto-reload

```bash
python main.py
```

### Running with Uvicorn directly

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Testing endpoints with Swagger

Navigate to `http://localhost:8000/docs` and use the interactive UI to test endpoints.
