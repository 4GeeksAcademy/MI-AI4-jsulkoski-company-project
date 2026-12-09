#!/usr/bin/env python3
"""
Generate test CSV file for incident analysis script.
Creates incidents-nexova.csv with 100 rows matching the expected BRIEFING output.
"""

import csv
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

# Constants matching BRIEFING
VALID_CATEGORIES = ['TECHNICAL', 'BILLING', 'ACCESS', 'HR_QUERY', 'COMPLAINT']
VALID_STATUSES = ['OPEN', 'CLOSED', 'DISCARDED']
COMPANY_NAMES = [
    'TechCorp Inc', 'RetailChain LLC', 'FinanceFlow', 'DataDriven Co',
    'CloudSystems', 'SecureBank', 'DevTools Inc', 'ShopHub Ltd',
    'PaymentGateway', 'SecurityPlus', 'APIServices', 'DataVault'
]

# Expected distribution for valid records
CATEGORY_DISTRIBUTION = {
    'TECHNICAL': 28,
    'BILLING': 18,
    'ACCESS': 21,
    'HR_QUERY': 17,
    'COMPLAINT': 12
}

STATUS_DISTRIBUTION = {
    'OPEN': 27,
    'CLOSED': 56,
    'DISCARDED': 13
}

# Satisfaction scores for 56 closed records
SATISFACTION_DISTRIBUTION = {
    1: 2,
    2: 5,
    3: 10,
    4: 22,
    5: 17
}

def generate_test_csv(filename='incidents-nexova.csv', output_dir=''):
    """Generate test CSV with controlled distribution and 4 invalid records."""

    full_path = Path(output_dir) / filename if output_dir else Path(filename)

    rows = []
    ticket_num = 1

    # Generate 96 valid records with correct distribution
    created_categories = {cat: 0 for cat in VALID_CATEGORIES}
    created_statuses = {status: 0 for status in VALID_STATUSES}
    created_satisfactions = {score: 0 for score in range(1, 6)}

    # First, create the right distribution of valid records
    for cat in VALID_CATEGORIES:
        target = CATEGORY_DISTRIBUTION[cat]
        for _ in range(target):
            # Assign status based on distribution
            status = random.choices(
                VALID_STATUSES,
                weights=[STATUS_DISTRIBUTION[s] / 96 for s in VALID_STATUSES]
            )[0]

            satisfaction = None
            if status == 'CLOSED':
                # Assign satisfaction score with correct distribution
                available_scores = [s for s in range(1, 6)
                                   if created_satisfactions[s] < SATISFACTION_DISTRIBUTION[s]]
                if available_scores:
                    satisfaction = random.choice(available_scores)
                    created_satisfactions[satisfaction] += 1
                else:
                    # Fallback if distribution is off
                    satisfaction = random.randint(1, 5)

            row = {
                'ticket_id': f'NXV-{ticket_num:06d}',
                'date': (datetime.now() - timedelta(days=random.randint(0, 30))).strftime('%Y-%m-%d'),
                'client_company': random.choice(COMPANY_NAMES),
                'category': cat,
                'description': f'Sample issue description for {cat} - {random.randint(100, 9999)}',
                'agent_id': f'AGT-{random.randint(1, 20):02d}',
                'status': status,
                'customer_email': f'customer{random.randint(1, 999)}@example.com',
                'satisfaction_score': satisfaction if satisfaction else ''
            }
            rows.append(row)
            ticket_num += 1

    # Add 4 invalid records with specific error types
    # 1. Missing client_company
    rows.append({
        'ticket_id': f'NXV-{ticket_num:06d}',
        'date': datetime.now().strftime('%Y-%m-%d'),
        'client_company': '',  # Missing
        'category': 'TECHNICAL',
        'description': 'Issue with missing company field',
        'agent_id': 'AGT-05',
        'status': 'OPEN',
        'customer_email': 'test@example.com',
        'satisfaction_score': ''
    })
    ticket_num += 1

    # 2. Invalid/missing category
    rows.append({
        'ticket_id': f'NXV-{ticket_num:06d}',
        'date': datetime.now().strftime('%Y-%m-%d'),
        'client_company': 'TestCorp',
        'category': 'INVALID_CATEGORY',  # Invalid
        'description': 'Issue with invalid category field',
        'agent_id': 'AGT-06',
        'status': 'OPEN',
        'customer_email': 'test2@example.com',
        'satisfaction_score': ''
    })
    ticket_num += 1

    # 3. Invalid/missing email
    rows.append({
        'ticket_id': f'NXV-{ticket_num:06d}',
        'date': datetime.now().strftime('%Y-%m-%d'),
        'client_company': 'TestCorp2',
        'category': 'BILLING',
        'description': 'Issue with invalid email field',
        'agent_id': 'AGT-07',
        'status': 'OPEN',
        'customer_email': 'invalid-email-no-at-sign',  # Invalid email
        'satisfaction_score': ''
    })
    ticket_num += 1

    # 4. Closed ticket without satisfaction score
    rows.append({
        'ticket_id': f'NXV-{ticket_num:06d}',
        'date': datetime.now().strftime('%Y-%m-%d'),
        'client_company': 'TestCorp3',
        'category': 'ACCESS',
        'description': 'Closed ticket without satisfaction score',
        'agent_id': 'AGT-08',
        'status': 'CLOSED',
        'customer_email': 'test3@example.com',
        'satisfaction_score': ''  # Missing but status is CLOSED
    })

    # Shuffle to randomize order
    random.shuffle(rows)

    # Write CSV
    try:
        with full_path.open('w', newline='', encoding='utf-8') as f:
            writer = csv.DictWriter(f, fieldnames=[
                'ticket_id', 'date', 'client_company', 'category', 'description',
                'agent_id', 'status', 'customer_email', 'satisfaction_score'
            ])
            writer.writeheader()
            writer.writerows(rows)
    except (OSError, csv.Error, UnicodeError) as error:
        print(f"Could not write test CSV: {error}", file=sys.stderr)
        raise

    print(f"✓ Generated {full_path} with 100 rows (96 valid, 4 invalid)")
    return full_path

if __name__ == '__main__':
    try:
        generate_test_csv()
    except (OSError, csv.Error, UnicodeError):
        sys.exit(1)
