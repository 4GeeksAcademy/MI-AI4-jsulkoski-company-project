#!/usr/bin/env python3
"""
Nexova Support Ticket Analysis Script

Analyzes a CSV file of support incidents, validates records, and calculates metrics.
Usage: python analyze.py <csv_file_path>
"""

import csv
import re
import sys
from collections import defaultdict
from csv import Error as CsvError

# Constants
VALID_CATEGORIES = {'TECHNICAL', 'BILLING', 'ACCESS', 'HR_QUERY', 'COMPLAINT'}
VALID_STATUSES = {'OPEN', 'CLOSED', 'DISCARDED'}
TICKET_ID_PATTERN = r'^NXV-\d{6}$'
AGENT_ID_PATTERN = r'^AGT-\d{2}$'

# Validation error types
class ValidationError:
    MISSING_CLIENT_COMPANY = 'missing_client_company'
    INVALID_CATEGORY = 'invalid_category'
    INVALID_EMAIL = 'invalid_email'
    CLOSED_NO_SCORE = 'closed_no_score'
    MISSING_DESCRIPTION = 'missing_description'
    INVALID_AGENT_ID = 'invalid_agent_id'
    INVALID_SATISFACTION = 'invalid_satisfaction'


def validate_email(email):
    """Check if email contains @ symbol (basic validation)."""
    return email and '@' in email and email.strip() != ''


def validate_agent_id(agent_id):
    """Check if agent_id matches AGT-XX format."""
    return agent_id and re.match(AGENT_ID_PATTERN, agent_id.strip()) is not None


def validate_record(row):
    """
    Validate a single record. Returns (is_valid, primary_error, all_errors).
    """
    errors = []

    # Check required fields
    if not row.get('client_company', '').strip():
        errors.append(ValidationError.MISSING_CLIENT_COMPANY)

    # Check category
    if not row.get('category', '').strip() or row.get('category', '').strip() not in VALID_CATEGORIES:
        errors.append(ValidationError.INVALID_CATEGORY)

    # Check email
    if not validate_email(row.get('customer_email', '')):
        errors.append(ValidationError.INVALID_EMAIL)

    # Check description (min 5 characters)
    description = row.get('description', '').strip()
    if not description or len(description) < 5:
        errors.append(ValidationError.MISSING_DESCRIPTION)

    # Check agent_id
    if not validate_agent_id(row.get('agent_id', '')):
        errors.append(ValidationError.INVALID_AGENT_ID)

    # Check status
    status = row.get('status', '').strip()
    if status not in VALID_STATUSES:
        # Treat invalid status as an error type for now
        pass

    # Check satisfaction score for CLOSED tickets
    if status == 'CLOSED':
        satisfaction = row.get('satisfaction_score', '').strip()
        if not satisfaction:
            errors.append(ValidationError.CLOSED_NO_SCORE)
        else:
            try:
                score = int(satisfaction)
                if score < 1 or score > 5:
                    errors.append(ValidationError.INVALID_SATISFACTION)
            except (ValueError, TypeError):
                errors.append(ValidationError.INVALID_SATISFACTION)

    # Check satisfaction score range if present and not CLOSED
    elif row.get('satisfaction_score', '').strip():
        try:
            score = int(row.get('satisfaction_score'))
            if score < 1 or score > 5:
                errors.append(ValidationError.INVALID_SATISFACTION)
        except (ValueError, TypeError):
            errors.append(ValidationError.INVALID_SATISFACTION)

    is_valid = len(errors) == 0
    return is_valid, errors[0] if errors else None, errors


def analyze_csv(csv_path):
    """
    Analyze incidents CSV file and return metrics.
    """
    try:
        with open(csv_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            if reader.fieldnames is None:
                return None, "File is empty"

            records = list(reader)
    except FileNotFoundError:
        return None, "Input file was not found. Check the path and try again."
    except PermissionError:
        return None, "Input file cannot be read. Check file permissions and try again."
    except (OSError, CsvError, UnicodeError, TypeError, ValueError):
        return None, "Input file could not be read as a valid UTF-8 CSV. Check the file and try again."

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
        'avg_satisfaction': avg_satisfaction,
        'satisfaction_distribution': dict(satisfaction_distribution),
        'num_closed_with_score': len(satisfaction_scores)
    }, None


def format_percentage(count, total):
    """Format count as percentage of total."""
    if total == 0:
        return "0.0%"
    return f"{(count / total * 100):.1f}%"


def print_analysis(metrics):
    """Print analysis results in formatted output."""

    print("=" * 60)
    print("  NEXOVA — SUPPORT TICKET ANALYSIS")
    print("=" * 60)
    print()

    print(f"TOTAL RECORDS IN FILE .......... {metrics['total_records']}")
    print(f"  ├─ Valid records ................ {metrics['valid_records']}")
    print(f"  └─ Invalid / incomplete .......... {metrics['invalid_records']}")
    print()

    if metrics['invalid_records'] > 0:
        print("INVALID RECORDS BREAKDOWN")
        # Map error types to display names
        error_names = {
            ValidationError.MISSING_CLIENT_COMPANY: "Missing client_company",
            ValidationError.INVALID_CATEGORY: "Invalid or missing category",
            ValidationError.INVALID_EMAIL: "Invalid or missing email",
            ValidationError.CLOSED_NO_SCORE: "Closed ticket, no score",
            ValidationError.MISSING_DESCRIPTION: "Missing or short description",
            ValidationError.INVALID_AGENT_ID: "Invalid agent_id",
            ValidationError.INVALID_SATISFACTION: "Invalid satisfaction score"
        }

        invalid_data = metrics['invalid_breakdown']
        last_key = list(invalid_data.keys())[-1] if invalid_data else None

        for error_type, count in invalid_data.items():
            prefix = "  └─" if error_type == last_key else "  ├─"
            display_name = error_names.get(error_type, error_type)
            print(f"{prefix} {display_name} ........ {count}")
        print()

    # Category breakdown
    print("BREAKDOWN BY CATEGORY (valid records)")
    categories_ordered = ['TECHNICAL', 'BILLING', 'ACCESS', 'HR_QUERY', 'COMPLAINT']
    category_data = metrics['category_breakdown']

    for i, cat in enumerate(categories_ordered):
        if cat in category_data:
            count = category_data[cat]
            percentage = format_percentage(count, metrics['valid_records'])
            prefix = "  └─" if i == len(categories_ordered) - 1 else "  ├─"
            print(f"{prefix} {cat} .................... {count}  ({percentage})")
    print()

    # Status breakdown
    print("BREAKDOWN BY STATUS (valid records)")
    statuses_ordered = ['OPEN', 'CLOSED', 'DISCARDED']
    status_data = metrics['status_breakdown']

    for i, status in enumerate(statuses_ordered):
        if status in status_data:
            count = status_data[status]
            percentage = format_percentage(count, metrics['valid_records'])
            prefix = "  └─" if i == len(statuses_ordered) - 1 else "  ├─"
            print(f"{prefix} {status} ......................... {count}  ({percentage})")
    print()

    # Satisfaction index
    print("SATISFACTION INDEX (closed tickets)")
    num_closed = metrics['status_breakdown'].get('CLOSED', 0)
    num_with_score = metrics['num_closed_with_score']
    print(f"  Scored tickets: {num_with_score} of {num_closed}")
    print(f"  Average score: {metrics['avg_satisfaction']:.2f} / 5.00")

    sat_dist = metrics['satisfaction_distribution']
    satisfaction_labels = {
        1: "(Very dissatisfied)",
        2: "(Dissatisfied)",
        3: "(Neutral)",
        4: "(Satisfied)",
        5: "(Very satisfied)"
    }

    for score in range(1, 6):
        count = sat_dist.get(score, 0)
        label = satisfaction_labels.get(score, "")
        prefix = "  └─" if score == 5 else "  ├─"
        print(f"{prefix} Score {score} {label} ... {count}")

    print()
    print("=" * 60)


def export_to_csv(metrics, output_file='results.csv'):
    """Export metrics to CSV format."""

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

    try:
        with open(output_file, 'w', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerows(rows)
        print(f"✓ Results exported to {output_file}")
        return True
    except (OSError, CsvError, UnicodeError) as error:
        print(f"✗ Could not write results CSV: {error}", file=sys.stderr)
        return False


def main():
    """Main entry point."""

    if len(sys.argv) < 2:
        print("Usage: python analyze.py <csv_file_path>")
        print("Example: python analyze.py incidents-nexova.csv")
        sys.exit(1)

    csv_path = sys.argv[1]

    # Analyze CSV
    metrics, error = analyze_csv(csv_path)

    if error:
        print(f"Error: {error}", file=sys.stderr)
        sys.exit(1)

    # Print results
    print_analysis(metrics)

    # Ask for export
    while True:
        try:
            response = input("Export results to CSV? [y / n]: ").strip().lower()
        except EOFError:
            print("Input ended before a choice was made. Run the script in an interactive terminal.", file=sys.stderr)
            sys.exit(1)
        if response in ['y', 'yes']:
            if not export_to_csv(metrics):
                sys.exit(1)
            break
        elif response in ['n', 'no']:
            print("Skipped export.")
            break
        else:
            print("Please enter 'y' or 'n'.")


if __name__ == '__main__':
    main()
