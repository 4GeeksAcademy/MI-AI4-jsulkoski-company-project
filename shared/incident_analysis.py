"""
Nexova Incident Analysis - Shared Validation & Metrics Logic

This module contains the core validation and analysis logic used by both
the CLI script and the FastAPI backend.
"""

import csv
import re
from io import StringIO, TextIOWrapper
from collections import defaultdict
from typing import Tuple, List, Dict, Optional

# Constants
VALID_CATEGORIES = {'TECHNICAL', 'BILLING', 'ACCESS', 'HR_QUERY', 'COMPLAINT'}
VALID_STATUSES = {'OPEN', 'CLOSED', 'DISCARDED'}
TICKET_ID_PATTERN = r'^NXV-\d{6}$'
AGENT_ID_PATTERN = r'^AGT-\d{2}$'


class ValidationError:
    """Error type constants"""
    MISSING_CLIENT_COMPANY = 'missing_client_company'
    INVALID_CATEGORY = 'invalid_category'
    INVALID_EMAIL = 'invalid_email'
    CLOSED_NO_SCORE = 'closed_no_score'
    MISSING_DESCRIPTION = 'missing_description'
    INVALID_AGENT_ID = 'invalid_agent_id'
    INVALID_SATISFACTION = 'invalid_satisfaction'


def validate_email(email: str) -> bool:
    """Check if email contains @ symbol (basic validation)."""
    return email and '@' in email and email.strip() != ''


def validate_agent_id(agent_id: str) -> bool:
    """Check if agent_id matches AGT-XX format."""
    return agent_id and re.match(AGENT_ID_PATTERN, agent_id.strip()) is not None


def validate_record(row: Dict[str, str]) -> Tuple[bool, Optional[str], List[str]]:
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


def analyze_csv_data(csv_content: str) -> Tuple[Optional[Dict], Optional[str]]:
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
    except Exception as e:
        return None, f"Error reading file: {str(e)}"
    
    if not records:
        return None, "No records found in CSV"
    
    total_records = len(records)
    valid_records = []
    invalid_records = defaultdict(int)
    
    # Validate all records
    for record in records:
        is_valid, primary_error, all_errors = validate_record(record)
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


def generate_csv_export(metrics: Dict) -> str:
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
