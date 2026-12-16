import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getUser, getUserProjects, linkify } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'
import { User, Clock, Heart, Cloud, MessageCircle, Eye } from 'lucide-react'

export function UserPage() {
  const { username } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  const isDark = document.documentElement.classList.contains('dark')

  useEffect(() => {
    if (!username) return
    setOffset(0)
    setHasMore(true)
    setProjects([])
    loadData(false)
  }, [username])

  const loadData = async (append = false) => {
    if (append) setLoadingMore(true)
    else setLoading(true)
    try {
      const [userRes, projectsRes] = await Promise.all([
        getUser(username),
        getUserProjects(username, offset),
      ])
      setUser(userRes.data)
      const fetchedProjects = projectsRes.data || []
      const projectsWithAuthor = fetchedProjects.map((p) => ({
        ...p,
        author: p.author || { username: username },
      }))
      setProjects((prev) => (append ? [...prev, ...projectsWithAuthor] : projectsWithAuthor))
      setHasMore(fetchedProjects.length >= 40)
      if (!append) setOffset(40)
      else setOffset((prev) => prev + 40)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen pt-16 flex items-center justify-center ${isDark ? 'bg-slate-900' : ''}`}>
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange"></div>
      </div>
    )
  }

  if (error || !user) {
    return (
      <div className={`min-h-screen pt-16 flex flex-col items-center justify-center text-center p-4 ${isDark ? 'bg-slate-900 text-white' : ''}`}>
        <h1 className="text-2xl font-bold text-scratch-orange">User Not Found</h1>
        <p className={`text-gray-600 dark:text-gray-400 mt-2`}>
          The user "{username}" could not be found.
        </p>
        <button
          onClick={() => navigate('/')}
          className="mt-4 px-6 py-2 bg-scratch-orange text-white rounded-full hover:bg-scratch-orange/90 transition-colors"
        >
          Go Home
        </button>
      </div>
    )
  }

  const avatarUrl = `https://uploads.scratch.mit.edu/get_image/user/${user?.id || username}_100x100.png`

  const profile = user.profile || {}
  const lovesGiven = profile.loves_given || profile.lovesGiven || 0
  const favoritesGiven = profile.favorites_given || profile.favoritesGiven || 0
  const lovesReceived = profile.loves_received || profile.lovesReceived || 0
  const favoritesReceived = profile.favorites_received || profile.favoritesReceived || 0
  const totalViews = profile.total_views || profile.totalViews || 0
  const joinedDate = user.history?.joined || 0
  const whatImWorkingOn = profile.what_i_am_working_on || profile.whatImWorkingOn || null

  return (
    <div className={`min-h-screen pt-16 pb-12 ${isDark ? 'bg-slate-900' : ''}`}>
      <header className={`bg-white border-b ${isDark ? 'bg-slate-800 border-slate-700' : ''}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <button
            onClick={() => navigate(-1)}
            className={`flex items-center gap-2 text-scratch-orange hover:text-scratch-orange/80 mb-6 block md:hidden ${isDark ? 'text-scratch-orange/90' : ''}`}
          >
            <span className="text-[24px]">←</span>
            <span className="font-medium">Back</span>
          </button>
          <div className="flex flex-col md:flex-row md:items-center gap-6 py-8">
            <div className="flex-shrink-0">
              <img
                src={avatarUrl}
                alt={`${username}'s avatar`}
                className="w-32 h-32 rounded-full border-4 border-white shadow-lg object-cover"
                onError={(e) => {
                  e.target.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
                }}
              />
            </div>
            <div className="flex-1">
              <h1 className={`text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{user.username}</h1>
              {user.profile?.bio && (
                <div className={`mt-2 text-gray-600 dark:text-gray-400 whitespace-pre-line`} dangerouslySetInnerHTML={{ __html: linkify(user.profile.bio) }} />
              )}
              {whatImWorkingOn && (
                <div className={`mt-4 p-4 rounded-lg border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-gray-100 border-gray-200'}`}>
                  <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'} mb-1`}>What I'm working on</p>
                  <div className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`} dangerouslySetInnerHTML={{ __html: linkify(whatImWorkingOn) }} />
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-4 text-sm">
                <span className={`flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  <User className="w-4 h-4" />
                  Joined {new Date(joinedDate).toLocaleDateString()}
                </span>
                <span className={`flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  <Heart className="w-4 h-4" />
                  {lovesGiven} loves given
                </span>
                <span className={`flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  <Heart className="w-4 h-4" />
                  {lovesReceived} loves received
                </span>
                <span className={`flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  <Cloud className="w-4 h-4" />
                  {favoritesGiven} favorites given
                </span>
                <span className={`flex items-center gap-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  <Eye className="w-4 h-4" />
                  {totalViews} total views
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Projects</h2>
          <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
            {projects.length} shared
          </span>
        </div>

        {projects.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <Cloud className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`} mb-2>
              No projects shared yet
            </h3>
            <p className={`text-gray-500 dark:text-gray-400`}>
              {user.username} hasn't shared any projects on Scratch yet.
            </p>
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
                  onClick={() => loadData(true)}
                  disabled={loadingMore}
                  className={`px-8 py-3 border rounded-lg text-sm font-medium transition-colors ${
                    isDark
                      ? 'border-slate-600 text-gray-300 hover:bg-slate-700'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {loadingMore ? <Eye className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
