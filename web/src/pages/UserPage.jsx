import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Heart, Eye, Bookmark, CalendarDays, Cloud, LoaderCircle, UserRound, MessageCircle } from 'lucide-react'
import { getUser, getUserProjects, getUserComments, formatCount, formatDate, linkify } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'

function profilePageSize() {
  if (window.matchMedia('(max-width: 420px)').matches) return 5
  if (window.matchMedia('(max-width: 980px)').matches) return 10
  return 15
}

function normaliseProject(project, username) {
  const sourceAuthor = project.author
  const author = typeof sourceAuthor === 'string'
    ? { username: sourceAuthor }
    : { ...(sourceAuthor || {}), username: sourceAuthor?.username || project.author_username || username }
  return { ...project, author }
}

function addProjectStats(current, projects) {
  const next = { ...current }
  for (const project of projects) {
    const stats = project.stats || {}
    const views = stats.views ?? project.views
    const loves = stats.loves ?? project.loves
    const favorites = stats.favorites ?? stats.favourites ?? project.favorites ?? project.favourites
    if (views != null) { next.views += Number(views) || 0; next.hasViews = true }
    if (loves != null) { next.loves += Number(loves) || 0; next.hasLoves = true }
    if (favorites != null) { next.favorites += Number(favorites) || 0; next.hasFavorites = true }
  }
  return next
}

function emptyProjectStats() {
  return { views: 0, loves: 0, favorites: 0, hasViews: false, hasLoves: false, hasFavorites: false }
}

export function UserPage() {
  const { username } = useParams()
  const navigate = useNavigate()
  const [pageSize] = useState(profilePageSize)
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [projectStats, setProjectStats] = useState(emptyProjectStats)
  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState('')
  const [comments, setComments] = useState([])
  const [commentsPage, setCommentsPage] = useState(2)
  const [commentsHasMore, setCommentsHasMore] = useState(false)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState('')

  useEffect(() => {
    let active = true

    async function loadAllProjectStats(firstPage, firstSummary) {
      let summary = firstSummary
      let nextOffset = firstPage.length
      let pageLength = firstPage.length
      setStatsLoading(pageLength === pageSize)
      setStatsError('')

      try {
        while (active && pageLength === pageSize) {
          const response = await getUserProjects(username, nextOffset, pageSize)
          if (!active) return
          const nextPage = Array.isArray(response.data) ? response.data : []
          if (nextPage.length === 0) break
          summary = addProjectStats(summary, nextPage)
          setProjectStats(summary)
          nextOffset += nextPage.length
          pageLength = nextPage.length
        }
      } catch (err) {
        if (active) setStatsError(err.response?.data?.error || err.message || 'Some project statistics could not be loaded.')
      } finally {
        if (active) setStatsLoading(false)
      }
    }

    async function loadProfile() {
      setLoading(true)
      setError('')
      setUser(null)
      setProjects([])
      setOffset(0)
      setHasMore(true)
      setProjectStats(emptyProjectStats())
      setStatsLoading(false)
      setStatsError('')

      try {
        const [userResponse, projectsResponse] = await Promise.all([
          getUser(username),
          getUserProjects(username, 0, pageSize),
        ])
        if (!active) return

        setUser(userResponse.data)
        const fetched = Array.isArray(projectsResponse.data) ? projectsResponse.data : []
        const normalised = fetched.map((project) => normaliseProject(project, username))
        setProjects(normalised)
        setOffset(fetched.length)
        setHasMore(fetched.length === pageSize)

        const initialSummary = addProjectStats(emptyProjectStats(), fetched)
        setProjectStats(initialSummary)
        void loadAllProjectStats(fetched, initialSummary)
      } catch (err) {
        if (active) setError(err.response?.data?.error || err.message || 'Could not load this Scratch profile.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfile()
    return () => { active = false }
  }, [username])

  useEffect(() => {
    let active = true
    setComments([])
    setCommentsPage(2)
    setCommentsHasMore(false)
    setCommentsError('')
    setCommentsLoading(true)

    getUserComments(username, 1).then((response) => {
      if (!active) return
      const data = response.data || {}
      const nextComments = Array.isArray(data) ? data : data.comments || []
      setComments(nextComments)
      setCommentsPage((Number(data.page) || 1) + 1)
      setCommentsHasMore(Boolean(data.has_more))
    }).catch((err) => {
      if (active) setCommentsError(err.response?.data?.error || err.message || 'Profile comments are temporarily unavailable.')
    }).finally(() => {
      if (active) setCommentsLoading(false)
    })

    return () => { active = false }
  }, [username])

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    setMoreError('')
    try {
      const response = await getUserProjects(username, offset, pageSize)
      const fetched = Array.isArray(response.data) ? response.data : []
      setProjects((current) => current.concat(fetched.map((project) => normaliseProject(project, username))))
      setOffset((current) => current + fetched.length)
      setHasMore(fetched.length === pageSize)
    } catch (err) {
      setMoreError(err.response?.data?.error || err.message || 'Could not load more projects.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function loadMoreComments() {
    if (commentsLoading || !commentsHasMore) return
    setCommentsLoading(true)
    setCommentsError('')
    try {
      const response = await getUserComments(username, commentsPage)
      const data = response.data || {}
      const nextComments = Array.isArray(data) ? data : data.comments || []
      setComments((current) => {
        const seen = new Set(current.map((comment) => String(comment.id)))
        return current.concat(nextComments.filter((comment) => !seen.has(String(comment.id))))
      })
      setCommentsPage((Number(data.page) || commentsPage) + 1)
      setCommentsHasMore(Boolean(data.has_more))
    } catch (err) {
      setCommentsError(err.response?.data?.error || err.message || 'Could not load more profile comments.')
    } finally {
      setCommentsLoading(false)
    }
  }

  if (loading) {
    return <section className="page"><div className="container"><div className="loading-message"><LoaderCircle className="spin" size={24} /> Loading @{username}…</div></div></section>
  }

  if (error || !user) {
    return (
      <section className="page"><div className="container">
        <div className="empty-state">
          <div className="empty-icon"><UserRound size={26} /></div>
          <h1>Profile unavailable</h1>
          <p>{error || 'The Scratch user “' + username + '” could not be found.'}</p>
          <button className="button button-primary" type="button" onClick={() => navigate('/explore')}><ArrowLeft size={16} /> Browse projects</button>
        </div>
      </div></section>
    )
  }

  const profile = user.profile || {}
  const joined = user.history?.joined
  const workingOn = profile.what_i_am_working_on || profile.whatImWorkingOn
  const stats = [
    { label: 'Loves received', value: projectStats.hasLoves ? projectStats.loves : (profile.loves_received ?? profile.lovesReceived ?? 0), icon: Heart },
    { label: 'Favourites received', value: projectStats.hasFavorites ? projectStats.favorites : (profile.favorites_received ?? profile.favoritesReceived ?? 0), icon: Bookmark },
    { label: 'Views received', value: projectStats.hasViews ? projectStats.views : (profile.total_views ?? profile.totalViews ?? profile.views_received ?? 0), icon: Eye },
  ]

  return (
    <section className="page">
      <div className="container">
        <button className="back-link" type="button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>
        <div className="profile-hero">
          <img
            className="profile-avatar"
            src={'https://uploads.scratch.mit.edu/get_image/user/' + encodeURIComponent(user.username || username) + '_100x100.png'}
            alt=""
            onError={(event) => {
              event.currentTarget.onerror = null
              event.currentTarget.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
            }}
          />
          <div className="profile-copy">
            <span className="eyebrow">Scratch creator</span>
            <h1>{user.username || username}</h1>
            {profile.bio && <div className="rich-text profile-bio" dangerouslySetInnerHTML={{ __html: linkify(profile.bio) }} />}
            <div className="profile-meta"><span><CalendarDays size={15} /> Joined {formatDate(joined)}</span><a href={'https://scratch.mit.edu/users/' + encodeURIComponent(username) + '/'} target="_blank" rel="noopener noreferrer">Scratch profile ↗</a></div>
          </div>
        </div>

        {workingOn && (
          <div className="surface-card working-card">
            <span className="eyebrow">Currently working on</span>
            <div className="rich-text" dangerouslySetInnerHTML={{ __html: linkify(workingOn) }} />
          </div>
        )}

        <div className="profile-stats">
          {stats.map((stat) => {
            const Icon = stat.icon
            return <div className="profile-stat-card" key={stat.label}><span><Icon size={17} /></span><div><strong>{statsLoading ? '…' : formatCount(stat.value)}</strong><small>{stat.label}</small></div></div>
          })}
        </div>
        <p className="stats-footnote">Totals are calculated across the user's shared projects.{statsError ? ' ' + statsError : ''}</p>

        <div className="section-heading profile-project-heading">
          <div><span className="eyebrow">Shared with the community</span><h2>Projects</h2><p>{projects.length.toLocaleString()} loaded</p></div>
          <Cloud size={21} />
        </div>

        {projects.length === 0 ? (
          <div className="empty-state compact"><Cloud size={26} /><h3>No shared projects</h3><p>{user.username || username} has not shared any projects yet.</p></div>
        ) : (
          <div className="project-grid">
            {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
        )}

        {moreError && <p className="inline-error">{moreError}</p>}
        {hasMore && projects.length > 0 && (
          <div className="load-more-wrap">
            <button className="button button-secondary" type="button" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? <><LoaderCircle className="spin" size={16} /> Loading…</> : 'Load more projects'}
            </button>
          </div>
        )}

        <div className="surface-card comments-card profile-comments-card">
          <div className="card-heading">
            <div><h2>Profile comments</h2><p>{comments.length.toLocaleString()} loaded from Scratch</p></div>
            <MessageCircle size={19} />
          </div>
          {commentsError && <p className="inline-error">{commentsError}</p>}
          {commentsLoading && comments.length === 0 ? (
            <div className="loading-message"><LoaderCircle className="spin" size={19} /> Loading profile comments…</div>
          ) : comments.length === 0 ? (
            <div className="empty-inline">No public profile comments to show.</div>
          ) : (
            <div className="comment-list">
              {comments.map((comment, index) => {
                const author = comment.author || 'unknown'
                return (
                  <article className="comment-item" key={comment.id || index}>
                    <img
                      className="avatar small"
                      src={'https://uploads.scratch.mit.edu/get_image/user/' + encodeURIComponent(author) + '_100x100.png'}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null
                        event.currentTarget.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
                      }}
                    />
                    <div className="comment-content">
                      <div className="comment-meta"><Link to={'/users/' + encodeURIComponent(author)}>{author}</Link><time>{formatDate(comment.date_created)}</time></div>
                      <div className="rich-text" dangerouslySetInnerHTML={{ __html: linkify(comment.content || '') }} />
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          {commentsHasMore && (
            <button className="load-more-button" type="button" onClick={loadMoreComments} disabled={commentsLoading}>
              {commentsLoading ? <><LoaderCircle className="spin" size={16} /> Loading comments…</> : 'Load more profile comments'}
            </button>
          )}
          <p className="stats-footnote">Public comments are read from Scratch. To post a comment, use the original Scratch profile.</p>
        </div>
      </div>
    </section>
  )
}
