import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { exploreProjects, searchProjects } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'
import { Search, Clock, Flame, Loader2 } from 'lucide-react'

export function Explore() {
  const [searchParams] = useSearchParams()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [mode, setMode] = useState(searchParams.get('mode') || 'popular')
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  const isDark = document.documentElement.classList.contains('dark')

  const modes = [
    { key: 'popular', label: 'Popular', icon: Flame },
    { key: 'recent', label: 'Recent', icon: Clock },
    { key: 'trending', label: 'Trending', icon: Search },
  ]

  useEffect(() => {
    setOffset(0)
    setHasMore(true)
    setProjects([])
    loadProjects(false)
  }, [mode, query])

  const loadProjects = async (append = false) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    try {
      let res
      if (query) {
        res = await searchProjects(query, 40, offset)
      } else {
        res = await exploreProjects(mode, 40, offset)
      }
      const newProjects = res.data || []
      setProjects((prev) => (append ? [...prev, ...newProjects] : newProjects))
      setHasMore(newProjects.length === 40)
      if (!append) setOffset(40)
      else setOffset((prev) => prev + 40)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  return (
    <div className={`min-h-screen pt-16 pb-12 ${isDark ? 'bg-slate-900' : ''}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4">
          <div>
            <h1 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Explore Projects</h1>
            <p className={`text-gray-600 dark:text-gray-400`}>
              Discover amazing projects from the Scratch community
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search projects..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={`pl-10 pr-4 py-2.5 rounded-lg text-sm focus:outline-none transition-all w-full md:w-80 ${
                  isDark
                    ? 'bg-slate-800 border-slate-600 text-white placeholder-gray-400 focus:ring-2 focus:ring-scratch-orange'
                    : 'bg-white border-gray-200 text-gray-900 placeholder-gray-500 focus:ring-2 focus:ring-scratch-orange'
                }`}
              />
            </div>
            {modes.map((m) => (
              <button
                key={m.key}
                onClick={() => setMode(m.key)}
                className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  mode === m.key
                    ? 'bg-scratch-orange text-white'
                    : isDark
                    ? 'bg-slate-800 text-gray-300 border border-slate-700 hover:bg-slate-700'
                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {query ? `Search results for "${query}"` : `${mode.charAt(0).toUpperCase() + mode.slice(1)} Projects`}
          </h2>
          <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            {projects.length} projects found
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange"></div>
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`} mb-2>
              No projects found
            </h3>
            <p className={`text-gray-500 dark:text-gray-400 mb-6`}>
              Try adjusting your search or browse popular projects instead.
            </p>
            <Link
              to="/explore"
              className="px-6 py-2 bg-scratch-orange text-white rounded-lg font-medium hover:bg-scratch-orange/90 transition-colors"
            >
              Browse Popular
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => loadProjects(true)}
                  disabled={loadingMore}
                  className={`px-8 py-3 border rounded-lg text-sm font-medium transition-colors ${
                    isDark
                      ? 'border-slate-600 text-gray-300 hover:bg-slate-700'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {loadingMore ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
