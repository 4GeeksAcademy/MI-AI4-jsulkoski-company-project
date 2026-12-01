# Screenshots Guide

This document describes the two required screenshots for the PR submission and provides step-by-step instructions on how to generate them.

---

## Screenshot 1: CLI Script Console Output

**Location:** `screenshots/01-cli-console-output.png`

### What It Shows

The console output from running the analysis script on the 100-row test CSV file. This demonstrates:

1. **Header** - Project name and file name
2. **Summary** - Total records, valid, and invalid counts
3. **Invalid Records Breakdown** - Each error type with count
4. **Category Breakdown** - All 5 categories with counts and percentages
5. **Status Breakdown** - OPEN, CLOSED, DISCARDED with counts and percentages
6. **Satisfaction Index** - Average score and distribution (1-5)
7. **Export Prompt** - Option to export results to CSV

### Expected Output Format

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

### How to Generate

**Step 1:** Open a terminal in the project root
```bash
cd /workspaces/MI-AI4-jsulkoski-company-project
```

**Step 2:** Run the analysis script
```bash
python scripts/analyze.py scripts/incidents-nexova.csv
```

**Step 3:** When prompted to export, type `n` (we just want the output)
```
Export results to CSV? [y / n]: n
```

**Step 4:** Take a screenshot
- Capture the entire terminal output showing all metrics
- Include the header and footer separators
- Ensure all 5 metrics are visible
- File name: `01-cli-console-output.png`

### Key Metrics to Verify in Screenshot

- ✓ Total records: 100
- ✓ Valid records: 96
- ✓ Invalid records: 4
- ✓ All 7 error types listed (or at least the ones present)
- ✓ 5 categories shown with counts
- ✓ 3 statuses shown with counts
- ✓ Satisfaction average: 3.84
- ✓ No customer email addresses visible

---

## Screenshot 2: Web Interface with Loaded Analysis

**Location:** `screenshots/02-web-interface-analysis.png`

### What It Shows

The React web interface displaying the analysis results after uploading the CSV file. This demonstrates:

1. **Header** - "Nexova Support Ticket Analysis" title
2. **Summary Cards** - Total, Valid, and Invalid record counts
3. **Invalid Records Warning** - Breakdown of error types (if any)
4. **Category Breakdown** - Visual bars showing all 5 categories
5. **Status Breakdown** - Visual bars showing OPEN, CLOSED, DISCARDED
6. **Satisfaction Analysis** - Distribution chart and average score
7. **Export Button** - Download results CSV button

### Expected Layout

The page should show:

**Top Section:**
- Purple gradient header with title
- 3 summary metric cards (Total, Valid, Invalid)

**Middle Section:**
- Category breakdown with progress bars and percentages
- Status breakdown with progress bars and percentages

**Bottom Section:**
- Satisfaction index with:
  - Average score display
  - Score distribution (1-5)
  - Color-coded bars (red for 1, orange for 2, yellow for 3, green for 4-5)
  - Count for each score

**Top-Right:**
- Download Results CSV button

### How to Generate

**Step 1:** Start the backend server (Terminal 1)
```bash
cd /workspaces/MI-AI4-jsulkoski-company-project
python3 -m uvicorn services.api.main:app --reload --host 0.0.0.0 --port 8000
# Wait for: "Uvicorn running on http://0.0.0.0:8000"
```

**Step 2:** Start the frontend dev server (Terminal 2)
```bash
cd /workspaces/MI-AI4-jsulkoski-company-project/uis/backoffice
npm install  # First time only
npm run dev
# Wait for: "Local: http://localhost:3000"
```

**Step 3:** Open browser
- Navigate to `http://localhost:3000`
- Wait for the page to load completely

**Step 4:** Upload the CSV file

**Option A: Drag and Drop**
- Open file manager and find `scripts/incidents-nexova.csv`
- Drag it onto the upload area on the web page
- Watch the loading spinner

**Option B: Click to Browse**
- Click the upload area
- Select `scripts/incidents-nexova.csv` from file dialog
- Wait for upload to complete

**Step 5:** View results
- Wait for the analysis to complete (1-2 seconds)
- Scroll down to see all metrics and charts
- Verify all results are displayed

**Step 6:** Take a full-page screenshot
- Capture the entire page showing all sections
- Include the header, all metric cards, breakdowns, and satisfaction analysis
- File name: `02-web-interface-analysis.png`

### Key Elements to Verify in Screenshot

- ✓ Nexova header visible at top
- ✓ 3 summary cards showing (100 total, 96 valid, 4 invalid)
- ✓ Invalid records breakdown visible (if any)
- ✓ Category breakdown with bars and percentages
- ✓ Status breakdown with bars and percentages
- ✓ Satisfaction analysis section with average score
- ✓ Color-coded satisfaction distribution
- ✓ Download button visible
- ✓ No console errors (open DevTools F12 to verify)

### Tips for Best Screenshot

- Use full screen (maximize browser window)
- Ensure good lighting/contrast
- Scroll to show complete results if needed (may need 2 screenshots or scrolling composition)
- Use Chrome or Firefox for consistent rendering
- Disable any browser extensions that might affect appearance

---

## Screenshot Submission Checklist

Before adding screenshots to the PR:

- [ ] CLI screenshot shows all 5 metrics
- [ ] CLI screenshot shows correct numbers (matches BRIEFING)
- [ ] CLI screenshot is clear and readable
- [ ] Web screenshot shows uploaded file results
- [ ] Web screenshot shows all metric cards
- [ ] Web screenshot shows category breakdown with bars
- [ ] Web screenshot shows status breakdown with bars
- [ ] Web screenshot shows satisfaction analysis
- [ ] Web screenshot shows export button
- [ ] Both screenshots have good quality/resolution
- [ ] No sensitive data (emails) visible in either screenshot
- [ ] File names follow convention: `01-*.png` and `02-*.png`
- [ ] Both files saved in `screenshots/` directory

---

## Expected Numbers (From BRIEFING)

These numbers should appear in both screenshots:

**Summary:**
- Total: 100
- Valid: 96
- Invalid: 4

**Categories:**
- TECHNICAL: 28 (29.2%)
- BILLING: 18 (18.8%)
- ACCESS: 21 (21.9%)
- HR_QUERY: 17 (17.7%)
- COMPLAINT: 12 (12.5%)

**Statuses:**
- OPEN: 27 (28.1%)
- CLOSED: 56 (58.3%)
- DISCARDED: 13 (13.5%)

**Satisfaction:**
- Average: 3.84 / 5.00
- Scored: 56 of 56
- Score distribution: 2, 5, 10, 22, 17 (for scores 1-5)

---

## Directory Structure

```
project-root/
├── screenshots/
│   ├── 01-cli-console-output.png      ← CLI script output
│   └── 02-web-interface-analysis.png  ← Web UI with results
└── SCREENSHOTS.md                      ← This file
```

---

## PR Description Template

When creating the PR, include these screenshots and reference them:

```markdown
## Screenshots

### 1. CLI Script Console Output
![CLI Console Output](screenshots/01-cli-console-output.png)

Shows the analysis script processing the 100-row test CSV file and displaying all 5 required metrics.

### 2. Web Interface with Analysis Results
![Web Interface](screenshots/02-web-interface-analysis.png)

Shows the React frontend displaying the analysis results with metrics cards, category/status breakdowns, 
and satisfaction analysis.

## Metrics Verified

- ✓ Total records: 100
- ✓ Valid records: 96
- ✓ Invalid records: 4
- ✓ Category breakdown: 5 categories shown correctly
- ✓ Status breakdown: OPEN, CLOSED, DISCARDED shown correctly
- ✓ Satisfaction average: 3.84/5.00
- ✓ All results match BRIEFING expectations exactly
```

---

## Troubleshooting Screenshots

### CLI Screenshot Issues

**Problem:** Script doesn't run
```bash
# Solution: Check Python path
python3 scripts/analyze.py scripts/incidents-nexova.csv
```

**Problem:** "File not found"
```bash
# Solution: Run from project root
cd /workspaces/MI-AI4-jsulkoski-company-project
python3 scripts/analyze.py scripts/incidents-nexova.csv
```

**Problem:** Wrong output format
- Verify `shared/incident_analysis.py` exists
- Check that it's being imported correctly
- Run the validation logic test first

### Web Screenshot Issues

**Problem:** Backend won't start
```bash
# Check if port 8000 is free
lsof -i :8000
# Kill any process using it
kill -9 <PID>
```

**Problem:** Frontend won't start
```bash
# Reinstall dependencies
cd uis/backoffice
rm -rf node_modules
npm install
npm run dev
```

**Problem:** API calls failing
- Check backend is running: `curl http://localhost:8000/api/health`
- Check CORS is enabled
- Check browser console for specific errors

**Problem:** Results not displaying
- Check Network tab in browser DevTools
- Verify API response is JSON
- Check for JavaScript errors in console

---

## Notes

- Screenshots should be in PNG format (clear, lossless)
- Minimum resolution: 1280×720 (HD)
- Recommended: 1920×1080 or higher
- Both screenshots should be included in PR
- These are required for submission approval

---

**Last Updated:** December 2024
**Version:** 1.0.0
