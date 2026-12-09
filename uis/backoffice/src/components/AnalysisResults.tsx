import { AnalysisMetrics } from './IncidentAnalyzer'
import MetricsCard from './MetricsCard'
import InvalidRecordsBreakdown from './InvalidRecordsBreakdown'
import './AnalysisResults.css'

interface AnalysisResultsProps {
  metrics: AnalysisMetrics
  onExport: () => void
  exporting: boolean
}

export default function AnalysisResults({ metrics, onExport, exporting }: AnalysisResultsProps) {
  return (
    <div className="analysis-results">
      <div className="results-header">
        <h2>Analysis Complete ✓</h2>
        <button className="export-button" onClick={onExport} disabled={exporting}>
          {exporting ? 'Preparing download…' : '📥 Download Results CSV'}
        </button>
      </div>

      <div className="summary-cards">
        <MetricsCard
          title="Total Records"
          value={metrics.total_records}
          subtitle="Processed"
        />
        <MetricsCard
          title="Valid Records"
          value={metrics.valid_records}
          subtitle={`${((metrics.valid_records / metrics.total_records) * 100).toFixed(1)}% of total`}
        />
        <MetricsCard
          title="Invalid Records"
          value={metrics.invalid_records}
          subtitle={`${((metrics.invalid_records / metrics.total_records) * 100).toFixed(1)}% of total`}
        />
      </div>

      {metrics.invalid_records > 0 && (
        <InvalidRecordsBreakdown breakdown={metrics.invalid_breakdown} />
      )}

      <div className="breakdown-section">
        <div className="breakdown-container">
          <h3>Category Breakdown</h3>
          <div className="breakdown-list">
            {Object.entries(metrics.category_breakdown)
              .sort((a, b) => b[1] - a[1])
              .map(([category, count]) => (
                <div key={category} className="breakdown-item">
                  <span className="breakdown-label">{category}</span>
                  <span className="breakdown-count">
                    {count} ({((count / metrics.valid_records) * 100).toFixed(1)}%)
                  </span>
                  <div className="breakdown-bar">
                    <div
                      className="breakdown-bar-fill"
                      style={{
                        width: `${(count / metrics.valid_records) * 100}%`
                      }}
                    ></div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        <div className="breakdown-container">
          <h3>Status Breakdown</h3>
          <div className="breakdown-list">
            {Object.entries(metrics.status_breakdown)
              .sort((a, b) => b[1] - a[1])
              .map(([status, count]) => (
                <div key={status} className="breakdown-item">
                  <span className="breakdown-label">{status}</span>
                  <span className="breakdown-count">
                    {count} ({((count / metrics.valid_records) * 100).toFixed(1)}%)
                  </span>
                  <div className="breakdown-bar">
                    <div
                      className="breakdown-bar-fill"
                      style={{
                        width: `${(count / metrics.valid_records) * 100}%`
                      }}
                    ></div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      <div className="satisfaction-section">
        <h3>Customer Satisfaction (Closed Tickets)</h3>
        <div className="satisfaction-header">
          <div className="satisfaction-stat">
            <span className="stat-label">Scored Tickets</span>
            <span className="stat-value">
              {metrics.num_closed_with_score} / {metrics.status_breakdown['CLOSED'] || 0}
            </span>
          </div>
          <div className="satisfaction-stat">
            <span className="stat-label">Average Score</span>
            <span className="stat-value">{metrics.avg_satisfaction.toFixed(2)} / 5.00</span>
          </div>
        </div>

        <div className="satisfaction-distribution">
          {[1, 2, 3, 4, 5].map((score) => {
            const count = metrics.satisfaction_distribution[score] || 0
            const labels = {
              1: 'Very dissatisfied',
              2: 'Dissatisfied',
              3: 'Neutral',
              4: 'Satisfied',
              5: 'Very satisfied'
            }
            return (
              <div key={score} className="score-item">
                <div className="score-label">
                  <span className="score-number">Score {score}</span>
                  <span className="score-meaning">({labels[score as keyof typeof labels]})</span>
                </div>
                <div className="score-bar">
                  <div
                    className="score-bar-fill"
                    style={{
                      width: `${(count / (metrics.num_closed_with_score || 1)) * 100}%`,
                      backgroundColor: ['#d32f2f', '#f57c00', '#fbc02d', '#7cb342', '#388e3c'][
                        score - 1
                      ]
                    }}
                  ></div>
                </div>
                <span className="score-count">{count}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
