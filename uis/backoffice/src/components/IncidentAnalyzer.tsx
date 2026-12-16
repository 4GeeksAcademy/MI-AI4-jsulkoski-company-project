import { useState } from 'react'
import FileUpload from './FileUpload'
import AnalysisResults from './AnalysisResults'
import './IncidentAnalyzer.css'
import AuthGate, { useSession } from './AuthGate'

export interface AnalysisMetrics {
  total_records: number
  valid_records: number
  invalid_records: number
  invalid_breakdown: Record<string, number>
  category_breakdown: Record<string, number>
  status_breakdown: Record<string, number>
  avg_satisfaction: number
  num_closed_with_score: number
  satisfaction_distribution: Record<number, number>
}

const API_URL = import.meta.env.VITE_API_URL || ''

function friendlyError() {
  return 'We could not complete this request. Check the file or your connection, then try again.'
}

function IncidentAnalyzerContent() {
  const { request } = useSession()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<AnalysisMetrics | null>(null)
  const [exporting, setExporting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleFileUpload = async (file: File) => {
    setLoading(true)
    setError(null)
    setMetrics(null)
    setFeedback(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await request(`${API_URL}/api/incidents/analyze`, {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error(friendlyError())
      }

      const data = await response.json()
      setMetrics(data as AnalysisMetrics)
      setFeedback('Your incident report is ready.')
    } catch {
      setError(friendlyError())
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    setExporting(true)
    setError(null)
    setFeedback(null)
    try {
      const response = await request(`${API_URL}/api/incidents/results/export`)

      if (!response.ok) {
        throw new Error(friendlyError())
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'results.csv'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
      setFeedback('Your results download has started.')
    } catch {
      setError(friendlyError())
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="analyzer-container">
      <header className="analyzer-header">
        <h1>Nexova Support Ticket Analysis</h1>
        <p>Upload your incident CSV to analyze ticket data and generate metrics</p>
      </header>

      <main className="analyzer-main">
        <FileUpload onUpload={handleFileUpload} loading={loading} />

        {error && (
          <div className="error-message">
            <span className="error-icon">⚠️</span>
            <div className="error-content">
              <p className="error-title">Error</p>
              <p className="error-text">{error}</p>
              <button type="button" onClick={() => setError(null)}>Dismiss and try again</button>
            </div>
          </div>
        )}

        {feedback && <p role="status">{feedback}</p>}

        {loading && (
          <div className="loading-container">
            <div className="spinner"></div>
            <p>Analyzing your file...</p>
          </div>
        )}

        {metrics && (
          <AnalysisResults metrics={metrics} onExport={handleExport} exporting={exporting} />
        )}
      </main>
    </div>
  )
}

export default function IncidentAnalyzer() {
  return <AuthGate apiBase={API_URL}><IncidentAnalyzerContent /></AuthGate>
}
