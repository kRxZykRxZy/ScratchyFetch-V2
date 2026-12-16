import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { exploreProjects } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'
import { Cloud, User, Star, Heart, Eye, Flame, TrendingUp, Zap } from 'lucide-react'

export function Home() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [featuredUsers, setFeaturedUsers] = useState([])

  const isDark = document.documentElement.classList.contains('dark')

  useEffect(() => {
    setOffset(0)
    setHasMore(true)
    setProjects([])
    loadProjects(false)
  }, [])

  const loadProjects = async (append = false) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    try {
      const res = await exploreProjects('popular', 12, offset)
      const newProjects = res.data || []
      setProjects((prev) => (append ? [...prev, ...newProjects] : newProjects))
      setHasMore(newProjects.length === 12)
      if (!append) setOffset(12)
      else setOffset((prev) => prev + 12)

      const featured = newProjects.slice(0, 3)
      const users = featured.map((p) => ({
        username: p.author?.username || 'unknown',
        id: p.author?.id || 0,
      }))
      setFeaturedUsers(users)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  const statCards = [
    { icon: Cloud, label: 'Projects', count: '10M+', color: 'text-scratch-orange', bg: 'bg-scratch-orange/10' },
    { icon: User, label: 'Users', count: '100M+', color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { icon: Star, label: 'Studios', count: '500K+', color: 'text-purple-500', bg: 'bg-purple-500/10' },
    { icon: Heart, label: 'Loves', count: '1B+', color: 'text-pink-500', bg: 'bg-pink-500/10' },
  ]

  return (
    <div className={`min-h-screen pt-16 pb-12 ${isDark ? 'bg-slate-950 text-white' : 'bg-white text-gray-900'}`}>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-scratch-orange/10 to-scratch-red/10" />
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-scratch-orange/10 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-scratch-red/10 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-slate-800 text-scratch-orange font-semibold text-sm mb-6 shadow-sm border border-scratch-orange/20">
                <Zap className="w-4 h-4" /> New: TurboWarp Player
              </div>
              <h1 className="text-5xl md:text-6xl font-bold tracking-tight mb-6 leading-tight">
                View Everything <span className="text-transparent bg-clip-text bg-gradient-to-r from-scratch-orange to-scratch-red">Scratch</span>
              </h1>
              <p className="text-lg text-gray-600 dark:text-gray-300 max-w-xl mb-8 leading-relaxed">
                Browse projects, explore user profiles, read forum discussions, and run Scratch projects
                with TurboWarp — all in one fast, modern place.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
                <Link
                  to="/explore"
                  className="px-8 py-4 bg-scratch-orange text-white font-bold rounded-xl hover:bg-scratch-orange/90 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1"
                >
                  Explore Projects
                </Link>
                <Link
                  to="/forums"
                  className="px-8 py-4 border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700 transition-all"
                >
                  Visit Forums
                </Link>
              </div>
            </div>
            <div className="lg:flex lg:justify-center">
              <div className="w-full h-96 bg-white dark:bg-slate-800 backdrop-blur-xl rounded-3xl border border-gray-100 dark:border-slate-700 flex items-center justify-center overflow-hidden relative shadow-xl">
                <div className="absolute inset-0 bg-scratch-orange/10 rounded-full blur-3xl" />
                <div className="relative z-10 flex flex-col items-center gap-6 p-8 text-center">
                  <div className="w-32 h-32 bg-white rounded-2xl flex items-center justify-center shadow-xl mb-4">
                    <Cloud className="w-14 h-14 text-scratch-orange" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white">TurboWarp Player</h3>
                    <p className="text-gray-600 dark:text-gray-400">Run projects instantly in-browser</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {statCards.map((stat, i) => (
              <div key={i} className={`rounded-2xl p-6 shadow-sm border ${stat.bg} ${isDark ? 'border-slate-700' : 'border-gray-100'} hover:border-${stat.color.split('/')[0]}-500/50 transition-colors`}>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color} mb-4`}>
                  <stat.icon className="w-6 h-6 text-white" />
                </div>
                <div className="text-3xl font-bold mb-1">{stat.count}</div>
                <div className={`text-sm uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Creators */}
      {featuredUsers.length > 0 && (
        <section className="py-12 border-y border-gray-100 dark:border-slate-800 bg-gray-50 dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-bold">Featured Creators</h2>
                <p className="text-gray-500">Amazing Scratchers to follow</p>
              </div>
              <Link to="/explore" className="text-scratch-orange font-medium hover:underline">
                Browse all →
              </Link>
            </div>
            <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory">
              {featuredUsers.map((user) => (
                <div key={user.username} className="flex-shrink-0 snap-start flex flex-col items-center gap-3">
                  <Link to={`/users/${user.username}`} className="relative group">
                    <img
                      src={`https://uploads.scratch.mit.edu/get_image/user/${user.id || user.username}_100x100.png`}
                      alt={user.username}
                      className="w-20 h-20 rounded-full border-4 border-scratch-orange object-cover shadow-lg group-hover:border-scratch-red transition-colors"
                      onError={(e) => {
                        e.target.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
                      }}
                    />
                  </Link>
                  <Link to={`/users/${user.username}`} className="text-sm font-medium text-gray-900 dark:text-white hover:text-scratch-orange transition-colors">
                    {user.username}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Projects */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold">Featured Projects</h2>
              <p className="text-gray-500">Community favorites</p>
            </div>
            <Link to="/explore" className="flex items-center gap-2 text-scratch-orange font-medium hover:underline">
              View all <Flame className="w-4 h-4" />
            </Link>
          </div>
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-scratch-orange" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
          {hasMore && (
            <div className="mt-10 flex justify-center">
              <button
                onClick={() => loadProjects(true)}
                disabled={loadingMore}
                className={`px-8 py-3 border rounded-xl text-sm font-medium transition-all ${
                  isDark
                    ? 'border-slate-600 text-gray-300 hover:bg-slate-700 hover:text-white'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-scratch-orange hover:border-scratch-orange'
                }`}
              >
                {loadingMore ? <TrendingUp className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-gray-50 dark:bg-slate-900 border-y border-gray-100 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">Why ScratchyFetch?</h2>
            <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Everything you love about Scratch, reimagined with modern performance and design.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Zap, title: 'Lightning Fast', desc: 'Built with Go and React + Vite for instant page loads.' },
              { icon: TrendingUp, title: 'TurboWarp Player', desc: 'Run any Scratch project in-browser with TurboWarp.' },
              { icon: Eye, title: 'Real-time Stats', desc: 'Live views, loves, and favorites from the Scratch API.' },
            ].map((feature, i) => (
              <div key={i} className="p-6 rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-gray-100 dark:border-slate-700">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-scratch-orange/10 text-scratch-orange mb-4">
                  <feature.icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold mb-2">{feature.title}</h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
