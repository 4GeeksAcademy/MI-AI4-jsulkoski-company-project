"""
Nexova Incident Analysis - Shared Validation & Metrics Logic

This module contains the core validation and analysis logic used by both
the CLI script and the FastAPI backend.
"""

import csv
from collections import defaultdict
from io import StringIO

# Public compatibility exports used by analyzer callers and tests.
from nexova_shared.incident_validation import (  # noqa: F401
    AGENT_ID_PATTERN,
    TICKET_ID_PATTERN,
    VALID_CATEGORIES,
    VALID_STATUSES,
    ValidationError,
    validate_agent_id,
    validate_email,
    validate_record,
)


def analyze_csv_data(csv_content: str) -> tuple[dict | None, str | None]:
    """
    Analyze incidents CSV data and return metrics.

    Args:
        csv_content: CSV data as string

    Returns:
        Tuple of (metrics_dict, error_message)
    """
    try:
        reader = csv.DictReader(StringIO(csv_content))
        if reader.fieldnames is None:
            return None, "File is empty"

        records = list(reader)
    except (csv.Error, TypeError, ValueError):
        return None, "Could not read this file as a valid CSV. Check its format and try again."

    if not records:
        return None, "No records found in CSV"

    total_records = len(records)
    valid_records = []
    invalid_records = defaultdict(int)

    # Validate all records
    for record in records:
        is_valid, primary_error, _all_errors = validate_record(record)
        if is_valid:
            valid_records.append(record)
        else:
            # Count first error type for reporting
            if primary_error:
                invalid_records[primary_error] += 1

    num_valid = len(valid_records)
    num_invalid = total_records - num_valid

    # Calculate metrics on valid records
    category_breakdown = defaultdict(int)
    status_breakdown = defaultdict(int)
    satisfaction_scores = []

    for record in valid_records:
        category = record.get('category', '').strip()
        status = record.get('status', '').strip()

        category_breakdown[category] += 1
        status_breakdown[status] += 1

        # Only collect satisfaction scores for CLOSED records
        if status == 'CLOSED':
            satisfaction = record.get('satisfaction_score', '').strip()
            if satisfaction:
                try:
                    score = int(satisfaction)
                    satisfaction_scores.append(score)
                except (ValueError, TypeError):
                    pass

    # Calculate average satisfaction
    avg_satisfaction = sum(satisfaction_scores) / len(satisfaction_scores) if satisfaction_scores else 0

    # Count satisfaction distribution
    satisfaction_distribution = defaultdict(int)
    for score in satisfaction_scores:
        satisfaction_distribution[score] += 1

    return {
        'total_records': total_records,
        'valid_records': num_valid,
        'invalid_records': num_invalid,
        'invalid_breakdown': dict(invalid_records),
        'category_breakdown': dict(category_breakdown),
        'status_breakdown': dict(status_breakdown),
        'satisfaction_scores': satisfaction_scores,
        'avg_satisfaction': round(avg_satisfaction, 2),
        'satisfaction_distribution': dict(satisfaction_distribution),
        'num_closed_with_score': len(satisfaction_scores)
    }, None


def format_percentage(count: int, total: int) -> str:
    """Format count as percentage of total."""
    if total == 0:
        return "0.0%"
    return f"{(count / total * 100):.1f}%"


def generate_csv_export(metrics: dict) -> str:
    """Generate CSV export content from metrics."""

    rows = [
        ['Metric', 'Value'],
        ['', ''],
        ['TOTAL RECORDS', metrics['total_records']],
        ['Valid records', metrics['valid_records']],
        ['Invalid records', metrics['invalid_records']],
        ['', ''],
        ['CATEGORY BREAKDOWN', ''],
    ]

    # Add categories
    categories_ordered = ['TECHNICAL', 'BILLING', 'ACCESS', 'HR_QUERY', 'COMPLAINT']
    for cat in categories_ordered:
        count = metrics['category_breakdown'].get(cat, 0)
        rows.append([f'  {cat}', count])

    rows.append(['', ''])
    rows.append(['STATUS BREAKDOWN', ''])

    # Add statuses
    statuses_ordered = ['OPEN', 'CLOSED', 'DISCARDED']
    for status in statuses_ordered:
        count = metrics['status_breakdown'].get(status, 0)
        rows.append([f'  {status}', count])

    rows.append(['', ''])
    rows.append(['SATISFACTION INDEX', ''])
    rows.append(['Average score', f"{metrics['avg_satisfaction']:.2f}"])
    rows.append(['Closed tickets scored', metrics['num_closed_with_score']])

    # Add satisfaction distribution
    for score in range(1, 6):
        count = metrics['satisfaction_distribution'].get(score, 0)
        rows.append([f'  Score {score}', count])

    rows.append(['', ''])
    rows.append(['INVALID RECORDS', ''])

    # Add invalid record types
    error_names = {
        ValidationError.MISSING_CLIENT_COMPANY: "Missing client_company",
        ValidationError.INVALID_CATEGORY: "Invalid or missing category",
        ValidationError.INVALID_EMAIL: "Invalid or missing email",
        ValidationError.CLOSED_NO_SCORE: "Closed ticket, no score",
        ValidationError.MISSING_DESCRIPTION: "Missing or short description",
        ValidationError.INVALID_AGENT_ID: "Invalid agent_id",
        ValidationError.INVALID_SATISFACTION: "Invalid satisfaction score"
    }

    for error_type, count in metrics['invalid_breakdown'].items():
        display_name = error_names.get(error_type, error_type)
        rows.append([f'  {display_name}', count])

    # Convert to CSV format
    output = []
    for row in rows:
        output.append(','.join(str(val) for val in row))

    return '\n'.join(output)
