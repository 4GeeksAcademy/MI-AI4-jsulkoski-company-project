# Nexova Incident Analysis - Quick Start Guide

## 🎯 Project Overview

This project implements a 3-phase incident analysis system for Nexova support tickets:

1. **Phase 1 (Complete)**: Python CLI script for batch CSV analysis
2. **Phase 2 (Complete)**: FastAPI backend REST API
3. **Phase 3 (Complete)**: React web interface for UI

All three phases share the same validation logic from `shared/incident_analysis.py`.

## 📋 CSV File Structure

**Filename:** `incidents-nexova.csv`  
**Format:** UTF-8, comma-separated  
**Rows:** 1,000 (test file)

Required fields:
- `ticket_id` - Format: NXV-XXXXXX
- `date` - Format: YYYY-MM-DD
- `client_company` - Company name
- `category` - One of: TECHNICAL, BILLING, ACCESS, HR_QUERY, COMPLAINT
- `description` - Min 5 characters
- `agent_id` - Format: AGT-XX
- `status` - One of: OPEN, CLOSED, DISCARDED
- `customer_email` - Must contain @
- `satisfaction_score` - Integer 1-5 (required if status=CLOSED)

## 🚀 Quick Start (All 3 Phases)

### Prerequisites
- Python 3.9+
- Node.js 16+ (for frontend)
- npm (comes with Node.js)

### Installation

```bash
# Backend dependencies
python3 -m pip install -r services/api/requirements.txt

# Frontend dependencies
cd uis/backoffice
npm install
cd ../..
```

### Run All Services

**Terminal 1 - Backend:**
```bash
python3 -m uvicorn services.api.main:app --reload --host 0.0.0.0 --port 8000
# Backend: http://localhost:8000
# Docs: http://localhost:8000/docs
```

**Terminal 2 - Frontend:**
```bash
cd uis/backoffice
npm run dev
# Frontend: http://localhost:3000
```

### Usage

1. Open browser to `http://localhost:3000`
2. Click upload area or drag CSV file
3. View analysis results on page
4. Click "Download Results CSV" to export

---

## 📌 Phase 1: CLI Script

Run analysis on a CSV file from the command line.

```bash
python scripts/analyze.py <csv_file>
```

**Example:**
```bash
python scripts/analyze.py scripts/incidents-nexova.csv
# Output: Console summary + option to export results.csv
```

**Output includes:**
- Total records (valid and invalid)
- Invalid record breakdown (7 error types)
- Category breakdown with percentages
- Status breakdown with percentages
- Satisfaction score statistics

---

## 🔌 Phase 2: FastAPI Backend

REST API for processing CSV files.

### Endpoints

#### 1. Analyze CSV
```
POST /api/incidents/analyze
Content-Type: multipart/form-data

Request:
  - file: (CSV file)

Response: 200 OK
{
  "total_records": 100,
  "valid_records": 96,
  "invalid_records": 4,
  "invalid_breakdown": {
    "Missing client_company": 1,
    "Invalid or missing category": 1,
    "Invalid or missing email": 1,
    "Closed ticket, no score": 1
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

#### 2. Export Results
```
GET /api/incidents/results/export

Response: 200 OK (CSV file download)
Metric,Value
Total Records,100
Valid Records,96
...
```

#### 3. Health Check
```
GET /api/health

Response:
{
  "status": "healthy",
  "has_results": true
}
```

### Error Responses

- `400` - Invalid file format or structure
- `404` - No analysis results available
- `413` - File too large (max 5MB)
- `500` - Server error

### Testing with curl

```bash
# Upload and analyze
curl -F "file=@incidents-nexova.csv" http://localhost:8000/api/incidents/analyze | jq

# Export results
curl http://localhost:8000/api/incidents/results/export -o results.csv

# Health check
curl http://localhost:8000/api/health | jq
```

### Interactive API Docs

Visit `http://localhost:8000/docs` (Swagger UI) for interactive testing.

---

## 🎨 Phase 3: React Frontend

Web interface for uploading CSVs and viewing results.

### Features

**File Upload**
- Drag-and-drop support
- Click to browse
- File type validation (CSV only)
- Loading spinner during upload

**Results Display**
- Summary cards (total, valid, invalid)
- Invalid records breakdown
- Category breakdown with percentages
- Status breakdown with percentages
- Satisfaction distribution (1-5 scale)
- Color-coded satisfaction levels

**Export**
- Download results as CSV
- One metric per row format
- Ready for client reports

### Component Structure

```
App.tsx (main)
  └─ IncidentAnalyzer.tsx (container)
      ├─ FileUpload.tsx (drag-drop upload)
      └─ AnalysisResults.tsx (results display)
          ├─ MetricsCard.tsx (summary cards)
          ├─ InvalidRecordsBreakdown.tsx (error details)
          └─ Satisfaction chart
```

### Responsive Design

- Mobile: Single column layout
- Tablet: 2-column layout
- Desktop: Full multi-column layout

### Configuration

**API URL** can be set via environment variable:
```bash
VITE_API_URL=http://api.example.com npm run dev
```

Default: `http://localhost:8000`

---

## 🔄 Data Flow

```
User uploads CSV
       ↓
Frontend sends to /api/incidents/analyze
       ↓
Backend validates & analyzes (shared module)
       ↓
Returns JSON metrics
       ↓
Frontend displays results with charts
       ↓
User can export via /api/incidents/results/export
```

---

## 📊 Validation Rules

A record is **invalid** if:

| Error Type | Condition |
|---|---|
| Missing client_company | Field is empty |
| Invalid/missing category | Not in allowed list or empty |
| Invalid/missing email | Doesn't contain @ or empty |
| Closed, no score | status=CLOSED but no satisfaction_score |
| Missing description | Empty or < 5 characters |
| Invalid agent_id | Doesn't match AGT-XX format |
| Invalid satisfaction_score | Outside 1-5 range |

The script counts all 7 error types separately.

---

## 🔐 Security & Privacy

✅ **Email Handling**
- Emails are **never** printed to console
- Emails are **never** exported in results
- Only error counts are reported

✅ **File Handling**
- UTF-8 encoding validation
- File size limit (5MB)
- CSV format validation
- No data stored after export

---

## 📈 Expected Results (Test File)

```
Total records: 100
Valid records: 96 (96%)
Invalid records: 4 (4%)

By category:
  TECHNICAL: 28 (29.2%)
  BILLING: 18 (18.8%)
  ACCESS: 21 (21.9%)
  HR_QUERY: 17 (17.7%)
  COMPLAINT: 12 (12.5%)

By status:
  OPEN: 27 (28.1%)
  CLOSED: 56 (58.3%)
  DISCARDED: 13 (13.5%)

Satisfaction (closed tickets):
  Average: 3.84 / 5.00
  Scored: 56 of 56
  Scores 1-5: [2, 5, 10, 22, 17]
```

---

## 🐛 Troubleshooting

### Backend won't start
```bash
# Check Python version
python3 --version  # Must be 3.9+

# Install dependencies
python3 -m pip install fastapi uvicorn python-multipart pydantic

# Check port 8000 is available
lsof -i :8000
```

### Frontend won't start
```bash
# Check Node version
node --version  # Must be 16+

# Reinstall dependencies
cd uis/backoffice
rm -rf node_modules package-lock.json
npm install

# Clear Vite cache
npm run build
npm run preview
```

### CORS errors
- Ensure backend is running with CORS enabled (default: enabled)
- Check API URL in frontend matches backend address
- Try `VITE_API_URL=http://localhost:8000 npm run dev`

### Port conflicts
- Backend: `python3 -m uvicorn services.api.main:app --port 9000`
- Frontend: Edit `vite.config.ts` port and `server.proxy.target`

### File upload fails
- Check file is valid UTF-8 CSV
- Check file size < 5MB
- Check CSV headers match BRIEFING (case-sensitive)

---

## 📚 Additional Resources

- [INCIDENT_ANALYSIS_README.md](./INCIDENT_ANALYSIS_README.md) - Full documentation
- [services/api/README.md](./services/api/README.md) - API details
- [uis/backoffice/README.md](./uis/backoffice/README.md) - Frontend details
- [scripts/README.md](./scripts/README.md) - CLI script details

---

## 🎓 Learning Path

1. **Understand the data** → Read BRIEFING and CSV structure
2. **Review validation logic** → Check `shared/incident_analysis.py`
3. **Test CLI** → Run `python scripts/analyze.py`
4. **Start backend** → Run FastAPI server
5. **Test API** → Use Swagger UI at `/docs`
6. **Start frontend** → Run npm dev
7. **Full integration test** → Upload via web UI

---

## ✅ Verification Checklist

Before submitting:

- [ ] CLI script runs and produces correct metrics
- [ ] Backend API accepts CSV and returns JSON
- [ ] Frontend loads and displays results
- [ ] File upload works (drag-and-drop)
- [ ] Export button downloads CSV
- [ ] Invalid records are shown
- [ ] No email addresses in any output
- [ ] All metrics match test file expectations
- [ ] Responsive design works on mobile

---

**Version:** 1.0.0  
**Last Updated:** December 2024
