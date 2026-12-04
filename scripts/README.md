# `scripts` folder

This folder contains **helper scripts** for the monorepo: development automation, maintenance utilities, repetitive tasks (setup, lint, migrations, data generation, etc.), and internal tooling.

- **Main purpose**: group support tools that do not belong to a specific app, agent, or pipeline but make the team’s work easier.
- **Recommendation**: document each script (what it does, parameters, requirements, usage examples) and keep them reproducible (and safe) across environments.

## Incident Analysis Script

### `analyze.py`

Main analysis script for validating incident records and generating metrics for Nexova's support team.

**Usage:**
```bash
python analyze.py <path_to_csv_file>
```

**Features:**
- Validates support ticket CSV data against 7 error rules
- Calculates category, status, and satisfaction metrics
- Outputs formatted console report
- Exports results to CSV for client reports
- Handles sensitive data (customer emails) securely

**Example:**
```bash
python analyze.py incidents-nexova.csv
```

See detailed documentation in the script file and the BRIEFING.

> _Spanish version: [README.es.md](./README.es.md)._

## Local interactive testing

From the repository root in a normal PowerShell terminal with network access:

```powershell
.\scripts\start-local.ps1
```

Installs dependencies, builds the candidate demo, starts the API and all five UIs,
then opens pages after successful HTTP checks. Use `-SkipInstall` only after a
successful installation. Test auth/supplier files are separate from the submitted
data. Logs and process IDs are in `../local-servers/`. The tracker still uses the
course API. Public website: 3003; candidate demo: 3004; tracker: 3000; incidents:
3001; suppliers: 3002; backend/docs: 8000. The script requires a terminal that can
access npm/PyPI and local sockets. Parser-checked here; complete startup could not
be verified in this restricted session.
