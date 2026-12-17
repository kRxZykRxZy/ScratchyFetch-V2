import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Eye, Heart, Bookmark, MessageCircle, Maximize2, LoaderCircle, Play, UserRound } from 'lucide-react'
import { useProject } from '../hooks/useProject'
import { formatCount, formatDate, getProjectComments, incrementProjectView, linkify } from '../lib/api'

function Avatar({ user, size = 'normal' }) {
  const identifier = user?.id || user?.username || 'unknown'
  return (
    <img
      className={'avatar' + (size === 'small' ? ' small' : '')}
      src={'https://uploads.scratch.mit.edu/get_image/user/' + identifier + '_100x100.png'}
      alt=""
      loading="lazy"
      onError={(event) => {
        event.currentTarget.onerror = null
        event.currentTarget.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
      }}
    />
  )
}

export function ProjectView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { project, loading, error } = useProject(id)
  const [localViews, setLocalViews] = useState(0)
  const [comments, setComments] = useState([])
  const [commentPage, setCommentPage] = useState(1)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [hasMoreComments, setHasMoreComments] = useState(true)
  const [commentsError, setCommentsError] = useState('')

  const loadComments = useCallback(async (page = 1, replace = false) => {
    setCommentsLoading(true)
    setCommentsError('')
    try {
      const response = await getProjectComments(id, page, 20)
      const nextComments = Array.isArray(response.data) ? response.data : response.data?.comments || []
      setComments((current) => replace ? nextComments : current.concat(nextComments))
      setHasMoreComments(nextComments.length === 20)
      setCommentPage(page + 1)
    } catch (err) {
      setCommentsError(err.response?.data?.error || err.message || 'Comments are temporarily unavailable.')
    } finally {
      setCommentsLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    incrementProjectView(id).then((data) => {
      if (active) setLocalViews(Number(data.views) || 0)
    }).catch(() => {})
    return () => { active = false }
  }, [id])

  useEffect(() => {
    setComments([])
    setCommentPage(1)
    setHasMoreComments(true)
    loadComments(1, true)
  }, [loadComments])

  if (loading) {
    return <section className="page"><div className="container"><div className="loading-message"><LoaderCircle className="spin" size={24} /> Loading project…</div></div></section>
  }

  if (error || !project) {
    return (
      <section className="page"><div className="container">
        <div className="empty-state">
          <div className="empty-icon"><Play size={25} /></div>
          <h1>Project unavailable</h1>
          <p>{error?.message || 'This project could not be found.'}</p>
          <button className="button button-primary" type="button" onClick={() => navigate('/explore')}><ArrowLeft size={16} /> Back to explore</button>
        </div>
      </div></section>
    )
  }

  const author = project.author?.username || 'unknown'
  const scratchUrl = 'https://scratch.mit.edu/projects/' + id + '/'
  const turboWarpUrl = 'https://turbowarp.org/' + id + '/embed'
  const views = project.stats?.views || localViews
  const loves = project.stats?.loves || project.loves || 0
  const favorites = project.stats?.favorites || project.favorites || 0

  return (
    <section className="page">
      <div className="container">
        <button className="back-link" type="button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>

        <div className="project-layout">
          <div className="project-main-column">
            <div className="player-card">
              <div className="player-topline"><span><span className="status-dot" /> TurboWarp player</span><a href={scratchUrl} target="_blank" rel="noopener noreferrer">Open on Scratch <ExternalLink size={14} /></a></div>
              <div className="player-frame">
                <iframe
                  src={turboWarpUrl}
                  title="TurboWarp Scratch project player"
                  allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                />
              </div>
              <div className="project-title-row">
                <div>
                  <h1>{project.title || 'Untitled project'}</h1>
                  <Link to={'/users/' + encodeURIComponent(author)} className="author-inline"><UserRound size={15} /> {author}</Link>
                </div>
                <a className="button button-secondary compact-button" href={scratchUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> View on Scratch</a>
              </div>
            </div>

            <div className="surface-card project-description-card">
              <div className="card-heading"><h2>About this project</h2></div>
              <div className="rich-text" dangerouslySetInnerHTML={{ __html: linkify(project.description || 'No description provided.') }} />
              {project.instructions && (
                <div className="instructions-block">
                  <h3>Instructions</h3>
                  <div className="rich-text" dangerouslySetInnerHTML={{ __html: linkify(project.instructions) }} />
                </div>
              )}
            </div>

            <div className="surface-card comments-card">
              <div className="card-heading"><div><h2>Comments</h2><p>{comments.length.toLocaleString()} loaded from Scratch</p></div><MessageCircle size={19} /></div>
              {commentsError && <p className="inline-error">{commentsError}</p>}
              {comments.length === 0 && !commentsLoading ? (
                <div className="empty-inline">No comments to show yet.</div>
              ) : (
                <div className="comment-list">
                  {comments.map((comment) => {
                    const commentAuthor = comment.author?.username || 'unknown'
                    return (
                      <article className="comment-item" key={comment.id}>
                        <Avatar user={comment.author} size="small" />
                        <div className="comment-content">
                          <div className="comment-meta"><Link to={'/users/' + encodeURIComponent(commentAuthor)}>{commentAuthor}</Link><time>{formatDate(comment.datetime)}</time></div>
                          <div className="rich-text" dangerouslySetInnerHTML={{ __html: linkify(comment.content || '') }} />
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
              {hasMoreComments && (
                <button className="load-more-button" type="button" onClick={() => loadComments(commentPage)} disabled={commentsLoading}>
                  {commentsLoading ? <><LoaderCircle className="spin" size={16} /> Loading comments…</> : 'Load more comments'}
                </button>
              )}
            </div>
          </div>

          <aside className="project-sidebar">
            <div className="surface-card">
              <div className="card-heading"><h2>Project stats</h2><Eye size={18} /></div>
              <div className="project-stat-grid">
                <div className="project-stat"><strong>{formatCount(views)}</strong><span><Eye size={14} /> Views</span></div>
                <div className="project-stat"><strong>{formatCount(loves)}</strong><span><Heart size={14} /> Loves</span></div>
                <div className="project-stat"><strong>{formatCount(favorites)}</strong><span><Bookmark size={14} /> Favorites</span></div>
              </div>
              <p className="stats-footnote">Statistics supplied by Scratch.</p>
            </div>
            <div className="surface-card">
              <div className="card-heading"><h2>Play anywhere</h2><Play size={18} /></div>
              <p className="card-copy">This project runs inside the page using the TurboWarp player.</p>
              <button className="button button-secondary full-button" type="button" onClick={() => {
                const frame = document.querySelector('.player-frame iframe')
                frame?.requestFullscreen?.()
              }}><Maximize2 size={16} /> Fullscreen player</button>
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
