import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Heart, Eye, Bookmark, CalendarDays, Cloud, LoaderCircle, UserRound } from 'lucide-react'
import { getUser, getUserProjects, formatCount, formatDate, linkify } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'

export function UserPage() {
  const { username } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  useEffect(() => {
    let active = true

    async function loadProfile() {
      setLoading(true)
      setError('')
      setUser(null)
      setProjects([])
      setOffset(0)
      setHasMore(true)

      try {
        const [userResponse, projectsResponse] = await Promise.all([
          getUser(username),
          getUserProjects(username, 0),
        ])

        if (!active) return
        setUser(userResponse.data)
        const fetched = Array.isArray(projectsResponse.data) ? projectsResponse.data : []
        setProjects(fetched.map((project) => ({
          ...project,
          author: project.author || { username },
        })))
        setOffset(fetched.length)
        setHasMore(fetched.length === 40)
      } catch (err) {
        if (active) setError(err.response?.data?.error || err.message || 'Could not load this Scratch profile.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfile()
    return () => { active = false }
  }, [username])

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    setMoreError('')
    try {
      const response = await getUserProjects(username, offset)
      const fetched = Array.isArray(response.data) ? response.data : []
      setProjects((current) => current.concat(fetched.map((project) => ({
        ...project,
        author: project.author || { username },
      }))))
      setOffset((current) => current + fetched.length)
      setHasMore(fetched.length === 40)
    } catch (err) {
      setMoreError(err.response?.data?.error || err.message || 'Could not load more projects.')
    } finally {
      setLoadingMore(false)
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
    { label: 'Loves received', value: profile.loves_received ?? profile.lovesReceived ?? 0, icon: Heart },
    { label: 'Favorites received', value: profile.favorites_received ?? profile.favoritesReceived ?? 0, icon: Bookmark },
    { label: 'Total views', value: profile.total_views ?? profile.totalViews ?? 0, icon: Eye },
  ]

  return (
    <section className="page">
      <div className="container">
        <button className="back-link" type="button" onClick={() => navigate(-1)}><ArrowLeft size={16} /> Back</button>
        <div className="profile-hero">
          <img
            className="profile-avatar"
            src={'https://uploads.scratch.mit.edu/get_image/user/' + (user.id || username) + '_100x100.png'}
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
            return <div className="profile-stat-card" key={stat.label}><span><Icon size={17} /></span><div><strong>{formatCount(stat.value)}</strong><small>{stat.label}</small></div></div>
          })}
        </div>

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
      </div>
    </section>
  )
}
