import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('ScratchyFetch failed to render:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <section role="alert" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--page)', color: 'var(--ink)' }}>
          <div style={{ maxWidth: 520, textAlign: 'center' }}>
            <h1>ScratchyFetch couldn't load this page</h1>
            <p style={{ color: 'var(--muted)', lineHeight: 1.6 }}>A page component crashed while rendering. Reload the page to try again. If this keeps happening, check the browser console for the error details.</p>
            <button className="button button-primary" onClick={() => window.location.reload()}>Reload ScratchyFetch</button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('ScratchyFetch root element is missing')
}

const root = ReactDOM.createRoot(rootElement)
root.render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
)
