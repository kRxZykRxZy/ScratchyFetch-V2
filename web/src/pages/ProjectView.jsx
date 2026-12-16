import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useProject } from '../hooks/useProject'
import { incrementProjectView, linkify } from '../lib/api'
import { User, Clock, Heart, Eye, MessageCircle, ExternalLink, Loader2, Maximize } from 'lucide-react'

export function ProjectView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { project, loading, error } = useProject(id)
  const [views, setViews] = useState(0)
  const [comments, setComments] = useState([])
  const [commentPage, setCommentPage] = useState(1)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [hasMoreComments, setHasMoreComments] = useState(true)

  const isDark = document.documentElement.classList.contains('dark')

  useEffect(() => {
    incrementProjectView(id).then((data) => setViews(data.views)).catch(() => {})
  }, [id])

  useEffect(() => {
    setComments([])
    setCommentPage(1)
    setHasMoreComments(true)
    loadComments()
  }, [id])

  const loadComments = async () => {
    if (commentsLoading || !hasMoreComments) return
    setCommentsLoading(true)
    try {
      const res = await fetch(`/api/proxy/projects/${id}/comments?page=${commentPage}&limit=20`)
      const data = await res.json()
      const newComments = Array.isArray(data) ? data : data.comments || []
      setComments((prev) => [...prev, ...newComments])
      setHasMoreComments(newComments.length === 20)
      setCommentPage((prev) => prev + 1)
    } catch (e) {
      console.error(e)
    } finally {
      setCommentsLoading(false)
    }
  }

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-slate-900' : ''}`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-scratch-orange"></div>
      </div>
    )
  }

  if (error || !project) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center text-center p-4 ${isDark ? 'bg-slate-900 text-white' : ''}`}>
        <h1 className="text-2xl font-bold text-scratch-orange">Project Not Found</h1>
        <p className={`mt-2 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{error?.message || 'Unable to load project'}</p>
        <button
          onClick={() => navigate('/explore')}
          className="mt-4 px-6 py-2 bg-scratch-orange text-white rounded-full hover:bg-scratch-orange/90 transition-colors"
        >
          Browse Projects
        </button>
      </div>
    )
  }

  const author = project.author?.username || 'unknown'
  const thumbnailUrl = `https://uploads.scratch.mit.edu/projects/thumbnails/${project.id}.png`
  const turboWarpUrl = `https://turbowarp.org/${id}/embed`
  const scratchUrl = `https://scratch.mit.edu/projects/${id}/`

  const loves = project.stats?.loves || 0
  const favorites = project.stats?.favorites || 0

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-900 text-white' : 'bg-gray-50'}`}>
      <header className={`bg-white border-b ${isDark ? 'bg-slate-800 border-slate-700' : ''}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <button
            onClick={() => navigate(-1)}
            className={`flex items-center gap-2 text-scratch-orange hover:text-scratch-orange/80 ${isDark ? 'text-scratch-orange/90' : ''}`}
          >
            <span className="text-[24px]">←</span>
            <span className="font-medium">Back to browsing</span>
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <div className={`rounded-xl shadow-lg border overflow-hidden ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
              <div className="relative w-full h-[500px] bg-black">
                <iframe
                  src={turboWarpUrl}
                  className="w-full h-full"
                  title="Project Player"
                  allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                  sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                />
                <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full shadow-md">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <span className="text-sm font-medium text-gray-700">Running on TurboWarp</span>
                </div>
              </div>
              <div className="p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h1 className={`text-2xl font-bold mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{project.title}</h1>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                      by{' '}
                      <Link
                        to={`/users/${author}`}
                        className="font-medium text-scratch-orange hover:underline"
                      >
                        {author}
                      </Link>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 p-2.5 bg-scratch-orange text-white rounded-lg hover:bg-scratch-orange/90 transition-colors">
                      <Heart className="w-4 h-4" />
                      <span className="hidden sm:inline">Love it</span>
                    </button>
                    <a
                      href={scratchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-2.5 border rounded-lg text-sm hover:bg-gray-50 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span className="hidden sm:inline">Open in Scratch</span>
                    </a>
                    <button
                      onClick={() => {
                        const iframe = document.querySelector('iframe[title="Project Player"]')
                        if (iframe?.requestFullscreen) {
                          iframe.requestFullscreen()
                        }
                      }}
                      className="flex items-center gap-2 p-2.5 border rounded-lg text-sm hover:bg-gray-50 transition-colors"
                    >
                      <Maximize className="w-4 h-4" />
                      <span className="hidden sm:inline">Fullscreen</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className={`rounded-xl shadow border p-5 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
              <h2 className={`font-semibold mb-4 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                <Eye className="w-4 h-4 text-scratch-orange" />
                Project Stats
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div className={`bg-gray-50 rounded-lg p-4 ${isDark ? 'bg-slate-700' : ''}`}>
                  <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{project.stats?.views || 0}</div>
                  <div className={`text-xs uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Views</div>
                </div>
                <div className={`bg-gray-50 rounded-lg p-4 ${isDark ? 'bg-slate-700' : ''}`}>
                  <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{loves}</div>
                  <div className={`text-xs uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Loves</div>
                </div>
                <div className={`bg-gray-50 rounded-lg p-4 col-span-2 ${isDark ? 'bg-slate-700' : ''}`}>
                  <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{favorites}</div>
                  <div className={`text-xs uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Favorites</div>
                </div>
              </div>
            </div>

            <div className={`rounded-xl shadow border p-5 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
              <h2 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>Description</h2>
              <div
                className={`text-sm leading-relaxed whitespace-pre-line break-words overflow-wrap-anywhere ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                dangerouslySetInnerHTML={{ __html: linkify(project.description || 'No description provided.') }}
              />
            </div>

            {(project.instructions || project.instructions === '') && (
              <div className={`rounded-xl shadow border p-5 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
                <h2 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>Instructions</h2>
                <div
                  className={`text-sm leading-relaxed whitespace-pre-line break-words overflow-wrap-anywhere ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                  dangerouslySetInnerHTML={{ __html: linkify(project.instructions) }}
                />
              </div>
            )}

            <div className={`rounded-xl shadow border p-5 ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
              <a
                href={scratchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-4 py-3 border rounded-lg text-scratch-orange font-semibold hover:bg-gray-50 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                View on Scratch Website
              </a>
            </div>
          </div>
        </div>

        <div className={`mt-12 rounded-xl shadow border overflow-hidden ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
          <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-gray-200'}`}>
            <h2 className={`font-semibold flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              <MessageCircle className="w-4 h-4 text-scratch-orange" />
              Comments ({comments.length})
            </h2>
          </div>
          <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
            {comments.length === 0 && (
              <p className={`text-center text-sm ${isDark ? 'text-gray-500' : 'text-gray-500'} italic`}>
                No comments yet.
              </p>
            )}
            {comments.map((comment) => (
              <div key={comment.id} className="flex gap-3">
                <img
                  src={`https://uploads.scratch.mit.edu/get_image/user/${comment.author?.id || comment.author?.username || ''}_100x100.png`}
                  alt={comment.author?.username || 'user'}
                  className="w-8 h-8 rounded-full object-cover"
                  onError={(e) => { e.target.src = 'https://scratch.mit.edu/settings/images/default-avatar.png' }}
                />
                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-scratch-orange">{comment.author?.username || 'Unknown'}</span>
                    <span className="text-xs text-gray-500">{new Date(comment.datetime || 0).toLocaleDateString()}</span>
                  </div>
                  <div
                    className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                    dangerouslySetInnerHTML={{ __html: linkify(comment.content || '') }}
                  />
                </div>
              </div>
            ))}
          </div>
          {hasMoreComments && (
            <button
              onClick={loadComments}
              disabled={commentsLoading}
              className={`w-full px-4 py-3 border border-dashed rounded-lg text-sm transition-colors ${
                isDark ? 'border-slate-600 text-gray-300 hover:bg-slate-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {commentsLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more comments
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
