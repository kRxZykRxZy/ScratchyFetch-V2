import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Search, Sun, Moon, Menu, X, MessageCircle, Compass, House, ArrowRight } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

const links = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/forums', label: 'Forums', icon: MessageCircle },
]

export function Navbar() {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')

  function submitSearch(event) {
    event.preventDefault()
    const value = query.trim()
    navigate(value ? '/explore?q=' + encodeURIComponent(value) : '/explore')
    setMenuOpen(false)
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="site-nav">
      <div className="container nav-inner">
        <Link to="/" className="brand" aria-label="ScratchyFetch home" onClick={closeMenu}>
          <span className="brand-mark">S</span>
          <span className="brand-word">ScratchyFetch</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {links.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
              >
                <Icon size={16} strokeWidth={2.1} />
                {item.label}
              </NavLink>
            )
          })}
        </nav>

        <div className="nav-actions">
          <form className="nav-search" onSubmit={submitSearch} role="search">
            <Search size={16} />
            <input
              aria-label="Search Scratch projects"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search projects"
            />
            <button type="submit" aria-label="Submit search"><ArrowRight size={15} /></button>
          </form>
          <button className="icon-button theme-button" type="button" onClick={toggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'} title={isDark ? 'Light theme' : 'Dark theme'}>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="icon-button mobile-menu-button" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-drawer">
          <div className="container mobile-drawer-inner">
            <form className="mobile-search" onSubmit={submitSearch} role="search">
              <Search size={17} />
              <input
                aria-label="Search Scratch projects"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects"
              />
              <button className="button button-primary" type="submit">Search</button>
            </form>
            <nav aria-label="Mobile navigation">
              {links.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={closeMenu}
                    className={({ isActive }) => 'mobile-nav-link' + (isActive ? ' active' : '')}
                  >
                    <Icon size={18} />
                    {item.label}
                  </NavLink>
                )
              })}
            </nav>
            <button className="mobile-theme-toggle" type="button" onClick={toggleTheme}>
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
              Switch to {isDark ? 'light' : 'dark'} theme
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
