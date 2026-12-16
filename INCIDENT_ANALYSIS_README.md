# Nexova Incident Analysis System

A comprehensive system for analyzing support ticket data with three integrated components: a Python CLI script, a FastAPI backend API, and a React web interface.

## Project Structure

```
.
├── scripts/                      # Phase 1: CLI Analysis Script
│   ├── analyze.py              # Main CLI script (entry point)
│   ├── incidents-nexova.csv    # Test CSV file (1000 rows)
│   └── README.md               # Script documentation
│
├── services/                     # Phase 2: Backend API
│   ├── api/
│   │   ├── main.py             # FastAPI application
│   │   ├── requirements.txt    # Python dependencies
│   │   └── README.md           # API documentation
│   └── README.md
│
├── uis/                          # Phase 3: Web Frontend
│   ├── backoffice/
│   │   ├── src/
│   │   │   ├── App.tsx         # Main App component
│   │   │   ├── App.css         # App styling
│   │   │   ├── main.tsx        # Entry point
│   │   │   └── components/
│   │   │       ├── IncidentAnalyzer.tsx      # Main analyzer container
│   │   │       ├── FileUpload.tsx            # Drag-and-drop upload
│   │   │       ├── AnalysisResults.tsx       # Results display
│   │   │       ├── MetricsCard.tsx           # Metric cards
│   │   │       └── InvalidRecordsBreakdown.tsx # Error breakdown
│   │   ├── index.html          # HTML template
│   │   ├── package.json        # NPM dependencies
│   │   ├── vite.config.ts      # Vite configuration
│   │   ├── tsconfig.json       # TypeScript configuration
│   │   └── README.md           # Frontend documentation
│   └── README.md
│
└── shared/                       # Shared Validation Logic
    └── incident_analysis.py     # Core validation & metrics module
```

## Features

### Phase 1: CLI Script (`scripts/analyze.py`)

A standalone Python script that:
- Accepts a CSV file path as a command-line argument
- Validates records against 7 error types
- Calculates 5 key metrics:
  - Total/valid/invalid record counts
  - Breakdown by category (TECHNICAL, BILLING, ACCESS, HR_QUERY, COMPLAINT)
  - Breakdown by status (OPEN, CLOSED, DISCARDED)
  - Satisfaction score distribution and average (closed tickets only)
  - Invalid record types and counts
- Displays results in a readable console format with separators and alignment
- Optionally exports results to CSV

### Phase 2: FastAPI Backend

RESTful API for ticket analysis with endpoints:
- `POST /api/incidents/analyze` - Upload and analyze CSV file
- `GET /api/incidents/results/export` - Download last analysis as CSV
- `GET /` - Health check
- `GET /api/health` - Detailed health status

Features:
- CORS enabled for frontend integration
- File validation (UTF-8, CSV format, size limits)
- Comprehensive error responses with descriptive messages
- In-memory result storage (production would use database)

### Phase 3: React Web Interface

Modern, responsive web UI with:
- **File Upload** - Drag-and-drop CSV upload component
- **Results Display** - Shows all 5 metrics with visualizations
- **Category Breakdown** - Pie/bar chart visualization by category
- **Status Breakdown** - Pie/bar chart visualization by status
- **Satisfaction Analysis** - Distribution and average score
- **Invalid Records** - Details of data quality issues
- **Export Button** - Download results as CSV

## Code Reuse

All three components share the same validation logic from `shared/incident_analysis.py`:
- **ValidationError** class: Error type constants
- **validate_record()** - Single record validation
- **analyze_csv_data()** - Batch CSV analysis
- **generate_csv_export()** - Results to CSV conversion

This ensures consistency across CLI, API, and frontend.

## Running the Project

### Phase 1: CLI Script

```bash
# Run analysis and export results
python scripts/analyze.py scripts/incidents-nexova.csv

# Input: y (when prompted to export CSV)
# Output: Console output + results.csv
```

### Phase 2: Backend API

```bash
# Install dependencies
pip install -r services/api/requirements.txt

# Start server
python3 -m uvicorn services.api.main:app --reload --host 0.0.0.0 --port 8000

# API available at: http://localhost:8000
# Interactive docs: http://localhost:8000/docs
```

### Phase 3: Frontend

```bash
# Install dependencies
cd uis/backoffice
npm install

# Start development server (Vite)
npm run dev

# Frontend available at: http://localhost:3000
# API calls proxied to http://localhost:8000
```

### Full Stack (All 3 Phases)

Terminal 1 - Backend:
```bash
python3 -m uvicorn services.api.main:app --reload --port 8000
```

Terminal 2 - Frontend:
```bash
cd uis/backoffice && npm run dev
```

Then open: `http://localhost:3000`

## Data Processing Rules

### Valid Record Requirements

A record is valid if it has:
- Non-empty `ticket_id` (format: NXV-XXXXXX)
- Valid `date` (YYYY-MM-DD)
- Non-empty `client_company`
- Valid `category` (one of 5 allowed values)
- Non-empty `description` (min 5 characters)
- Valid `agent_id` (format: AGT-XX)
- Valid `status` (OPEN, CLOSED, or DISCARDED)
- Valid `customer_email` (must contain @)
- **If status = CLOSED**: must have `satisfaction_score` (1-5)

### Invalid Record Types

The system tracks 7 error types:
1. Missing `client_company`
2. Invalid or missing `category`
3. Invalid or missing email
4. `CLOSED` ticket without satisfaction score
5. Missing description (or < 5 characters)
6. Invalid `agent_id` format
7. `satisfaction_score` out of range (1-5)

## Sensitive Data Handling

⚠️ **Important**: The `customer_email` field contains personally identifiable information.

Security measures:
- Emails are **never** printed in console output
- Emails are **never** exported in results files
- Only validation status ("valid email" / "invalid email") is reported
- All CSV processing respects UTF-8 encoding

## Expected Output Format

The console output follows this structure:

```
============================================================
  NEXOVA — SUPPORT TICKET ANALYSIS
  Source file: incidents-nexova.csv
============================================================

TOTAL RECORDS IN FILE .......... 100
  ├─ Valid records ................ 96
  └─ Invalid / incomplete .......... 4

INVALID RECORDS BREAKDOWN
  ├─ Missing client_company ........ 1
  ├─ Invalid or missing category ... 1
  ├─ Invalid or missing email ...... 1
  └─ Closed ticket, no score ....... 1

BREAKDOWN BY CATEGORY (valid records)
  ├─ TECHNICAL .................... 28  (29.2%)
  ├─ BILLING ...................... 18  (18.8%)
  ├─ ACCESS ....................... 21  (21.9%)
  ├─ HR_QUERY ..................... 17  (17.7%)
  └─ COMPLAINT .................... 12  (12.5%)

BREAKDOWN BY STATUS (valid records)
  ├─ OPEN ......................... 27  (28.1%)
  ├─ CLOSED ....................... 56  (58.3%)
  └─ DISCARDED .................... 13  (13.5%)

SATISFACTION INDEX (closed tickets)
  Scored tickets: 56 of 56
  Average score: 3.84 / 5.00
  ├─ Score 1 (Very dissatisfied) ... 2
  ├─ Score 2 (Dissatisfied) ........ 5
  ├─ Score 3 (Neutral) ............ 10
  ├─ Score 4 (Satisfied) .......... 22
  └─ Score 5 (Very satisfied) ..... 17

============================================================
Export results to CSV? [y / n]:
```

## Testing

### Unit Tests

The shared validation module includes comprehensive validation logic:

```python
from shared.incident_analysis import analyze_csv_data

csv_content = "... CSV data ..."
metrics, error = analyze_csv_data(csv_content)

assert metrics['valid_records'] == 96
assert metrics['invalid_records'] == 4
assert metrics['avg_satisfaction'] == 3.84
```

### Integration Tests

1. **CLI + CSV**: Run script on test file
2. **API + CSV**: Upload via POST endpoint
3. **Frontend**: Upload via web interface and verify display

### Manual Testing

```bash
# 1. Start backend
python3 -m uvicorn services.api.main:app --reload --port 8000

# 2. Test API with curl
curl -F "file=@scripts/incidents-nexova.csv" http://localhost:8000/api/incidents/analyze

# 3. Download results
curl http://localhost:8000/api/incidents/results/export -o results.csv

# 4. Start frontend
cd uis/backoffice && npm run dev

# 5. Upload file via web UI at http://localhost:3000
```

## Browser Compatibility

The frontend supports:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Responsive design works on mobile, tablet, and desktop.

## Performance

### Script
- Processes 1000 rows in < 1 second
- Memory efficient (streaming CSV parsing available)

### API
- Handles files up to 5MB
- Processes 1000 rows in < 2 seconds
- Returns JSON response with detailed metrics

### Frontend
- Fast initial load (Vite optimized)
- Smooth animations and transitions
- Responsive grid layouts

## Troubleshooting

### "Module not found: incident_analysis"
Ensure `shared/incident_analysis.py` exists and Python path includes the shared directory.

### "FastAPI not installed"
```bash
python3 -m pip install fastapi uvicorn python-multipart pydantic
```

### "React module not found"
```bash
cd uis/backoffice
npm install
```

### "Port 8000/3000 already in use"
```bash
# Change port in backend
python3 -m uvicorn services.api.main:app --port 9000

# Change port in frontend vite.config.ts
server: { port: 3001 }
```

### "CORS errors in browser console"
Ensure backend is running with CORS middleware enabled (it is by default).

## API Documentation

Once the backend is running, visit `http://localhost:8000/docs` for interactive Swagger UI documentation.

## CSV Export Format

The exported `results.csv` contains one metric per row:

```csv
Metric,Value
Total Records,100
Valid Records,96
Invalid Records,4
Missing client_company,1
Invalid or missing category,1
Invalid or missing email,1
Closed ticket no score,1
TECHNICAL,28
BILLING,18
ACCESS,21
HR_QUERY,17
COMPLAINT,12
OPEN,27
CLOSED,56
DISCARDED,13
Average Satisfaction Score,3.84
Scored Tickets,56
Score 1,2
Score 2,5
Score 3,10
Score 4,22
Score 5,17
```

## Contributing

When making changes:
1. Keep validation logic in `shared/incident_analysis.py`
2. Update all three components if validation rules change
3. Maintain error message consistency across CLI/API/Frontend
4. Test with the provided test CSV before submitting

## License

Internal use only - 4Geeks Academy AI Engineering Track

---

**Last Updated:** December 2024
**Version:** 1.0.0
