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

