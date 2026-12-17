import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Navbar } from './components/Navbar'
import { ThemeProvider } from './context/ThemeContext'
import { Home } from './pages/Home'
import { Explore } from './pages/Explore'
import { ProjectView } from './pages/ProjectView'
import { UserPage } from './pages/UserPage'
import { Forums } from './pages/Forums'
import { Intelligence } from './pages/Intelligence'

function NotFound() {
  return (
    <section className="page">
      <div className="container">
        <div className="empty-state">
          <div className="empty-icon"><Compass size={26} /></div>
          <span className="eyebrow">404 · Page not found</span>
          <h1 className="page-title">Looks like this page wandered off.</h1>
          <p className="page-description">The address may be incorrect, or the page may have moved.</p>
          <Link to="/" className="button button-primary"><ArrowLeft size={16} /> Back home</Link>
        </div>
      </div>
    </section>
  )
}

function AppRoutes() {
  return (
    <>
      <Navbar />
      <main className="app-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/insights" element={<Intelligence />} />
          <Route path="/projects/:id" element={<ProjectView />} />
          <Route path="/users/:username" element={<UserPage />} />
          <Route path="/forums" element={<Forums />} />
          <Route path="/forums/:category/:topicId" element={<Forums />} />
          <Route path="/forums/:category" element={<Forums />} />
          <Route path="/activity" element={<Navigate to="/insights" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <span><strong>ScratchyFetch</strong> <span className="footer-muted">· An independent Scratch explorer</span></span>
          <a href="https://scratch.mit.edu/" target="_blank" rel="noopener noreferrer">Scratch website ↗</a>
        </div>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ThemeProvider>
  )
}
