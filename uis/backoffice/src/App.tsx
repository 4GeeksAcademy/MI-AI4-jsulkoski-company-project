import { useEffect, useMemo } from 'react'
import './App.css'
import IncidentAnalyzer from './components/IncidentAnalyzer'

function LegacyRedirect() {
  const backofficeUrl = useMemo(() => {
    const destination = new URL(window.location.href)
    if (destination.hostname.includes('github.dev')) {
      destination.hostname = destination.hostname.replace(/-\d+(?=\.|$)/, '-3002')
      destination.port = ''
    } else if (destination.hostname === 'localhost' || destination.hostname === '127.0.0.1') {
      destination.port = '3002'
    } else {
      return `${window.location.protocol}//${destination.hostname}:3002/incidents`
    }
    destination.pathname = '/incidents'
    destination.search = ''
    destination.hash = ''
    return destination.toString()
  }, [])

  useEffect(() => {
    window.location.replace(backofficeUrl)
  }, [backofficeUrl])

  return (
    <div className="app">
      <main>
        <h1>Incident Analysis moved</h1>
        <p>Incident Analysis now shares a sign-in with the Nexova Supplier Directory.</p>
        <a href={backofficeUrl}>Open Incident Analysis</a>
      </main>
    </div>
  )
}

function App() {
  // In the production Docker build Vite sets BASE_URL to /backoffice/.
  // Render the app here instead of redirecting to the legacy port 3002.
  if (import.meta.env.BASE_URL === '/backoffice/') {
    return <IncidentAnalyzer />
  }

  return <LegacyRedirect />
}

export default App
