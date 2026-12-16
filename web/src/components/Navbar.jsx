import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Search, Cloud, MessageCircle, Activity, Moon, Sun, Menu, X } from 'lucide-react'

export function Navbar() {
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')

  const isDark = document.documentElement.classList.contains('dark')

  const navLinks = [
    { href: '/', label: 'Home', icon: Cloud },
    { href: '/explore', label: 'Explore', icon: Search },
    { href: '/forums', label: 'Forums', icon: MessageCircle },
    { href: '/activity', label: 'Activity', icon: Activity },
  ]

  return (
    <nav className={`fixed top-0 w-full z-50 border-b ${
      isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-200 text-gray-900'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-scratch-orange rounded-lg flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-sm">S</span>
            </div>
            <span className={`font-bold text-xl tracking-tight ${isDark ? 'text-white' : 'text-scratch-orange'}`}>
            </span>{' '}
            <span className="font-bold text-xl tracking-tight text-gray-900">ScratchyFetch</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-8">
            <div className="flex items-center gap-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    location.pathname === link.href
                      ? (isDark ? 'bg-slate-800 text-white' : 'bg-scratch-orange text-white')
                      : (isDark ? 'text-gray-300 hover:bg-slate-800 hover:text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-scratch-orange')
                  }`}
                >
                  <link.icon className="w-4 h-4" />
                  {link.label}
                </Link>
              ))}
              <button
                onClick={() => document.documentElement.classList.toggle('dark')}
                className="p-2 rounded-md text-sm transition-colors"
                title={isDark ? 'Light mode' : 'Dark mode'}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" />
              <input
                type="text"
                placeholder="Search projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && searchQuery && (window.location.href = `/explore?q=${encodeURIComponent(searchQuery)}`)}
                className={`pl-10 pr-4 py-2 rounded-full text-sm focus:outline-none transition-all w-full ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-white placeholder-gray-400 focus:ring-2 focus:ring-scratch-orange'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-scratch-orange'
                }`}
              />
            </div>
          </div>

          {/* Mobile menu toggle */}
          <div className="md:hidden flex items-center gap-3">
            <button
              onClick={() => document.documentElement.classList.toggle('dark')}
              className="p-2 rounded-md"
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 dark:border-slate-800">
          <div className="px-4 py-4 space-y-4">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === link.href
                    ? (isDark ? 'bg-slate-800 text-white' : 'bg-scratch-orange text-white')
                    : (isDark ? 'text-gray-300 hover:bg-slate-800' : 'text-gray-600 hover:bg-gray-100')
                }`}
              >
                <link.icon className="w-4 h-4" />
                {link.label}
              </Link>
            ))}
            <div className="pt-4 border-t border-gray-200 dark:border-slate-800">
              <button
                onClick={() => {
                  document.documentElement.classList.toggle('dark')
                  setMobileMenuOpen(false)
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors"
              >
                <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
