import React from 'react'
import './InvalidRecordsBreakdown.css'

interface InvalidRecordsBreakdownProps {
  breakdown: Record<string, number>
}

const errorDescriptions: Record<string, string> = {
  'Missing client_company': 'Missing client company field',
  'Invalid or missing category': 'Category field is empty or invalid',
  'Invalid or missing email': 'Email field is empty or does not contain @',
  'Closed ticket, no score': 'Closed ticket without satisfaction score'
}

export default function InvalidRecordsBreakdown({ breakdown }: InvalidRecordsBreakdownProps) {
  return (
    <div className="invalid-records-container">
      <h3>⚠️ Invalid Records Breakdown</h3>
      <div className="invalid-records-list">
        {Object.entries(breakdown).map(([reason, count]) => (
          <div key={reason} className="invalid-record-item">
            <div className="invalid-record-info">
              <span className="invalid-record-reason">{reason}</span>
              <span className="invalid-record-desc">
                {errorDescriptions[reason] || reason}
              </span>
            </div>
            <span className="invalid-record-count">{count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
