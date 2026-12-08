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

function IncidentAnalyzerContent() {
  const { request } = useSession()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<AnalysisMetrics | null>(null)

  const handleFileUpload = async (file: File) => {
    setLoading(true)
    setError(null)
    setMetrics(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await request(`${API_URL}/api/incidents/analyze`, {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || 'Failed to analyze file')
      }

      const data = await response.json()
      setMetrics(data as AnalysisMetrics)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    try {
      const response = await request(`${API_URL}/api/incidents/results/export`)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || 'Failed to export results')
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export results')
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
            </div>
          </div>
        )}

        {loading && (
          <div className="loading-container">
            <div className="spinner"></div>
            <p>Analyzing your file...</p>
          </div>
        )}

        {metrics && (
          <AnalysisResults metrics={metrics} onExport={handleExport} />
        )}
      </main>
    </div>
  )
}

export default function IncidentAnalyzer() {
  return <AuthGate apiBase={API_URL}><IncidentAnalyzerContent /></AuthGate>
}
