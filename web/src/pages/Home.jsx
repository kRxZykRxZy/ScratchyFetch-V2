import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Compass, Flame, MessageCircle, Play, Search, Sparkles, Zap } from 'lucide-react'
import { exploreProjects } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'

export function Home() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  async function loadProjects(append = false) {
    if (append) {
      setLoadingMore(true)
      setMoreError('')
    } else {
      setLoading(true)
      setError('')
    }

    const nextOffset = append ? offset : 0
    try {
      const response = await exploreProjects('popular', 12, nextOffset)
      const nextProjects = Array.isArray(response.data) ? response.data : []
      setProjects((current) => append ? current.concat(nextProjects) : nextProjects)
      setOffset(nextOffset + nextProjects.length)
      setHasMore(nextProjects.length === 12)
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Could not load projects from Scratch.'
      if (append) setMoreError(message)
      else setError(message)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  useEffect(() => {
    loadProjects(false)
  }, [])

  const creators = useMemo(() => {
    const seen = new Set()
    return projects.reduce((result, project) => {
      const username = project.author?.username
      if (username && !seen.has(username)) {
        seen.add(username)
        result.push({ username, id: project.author?.id })
      }
      return result
    }, []).slice(0, 5)
  }, [projects])

  const featured = projects[0]

  return (
    <>
      <section className="hero-section">
        <div className="hero-glow hero-glow-one" />
        <div className="hero-glow hero-glow-two" />
        <div className="container hero-grid hero-grid-redesign">
          <div className="hero-copy hero-copy-redesign">
            <span className="hero-badge"><Sparkles size={17} /> Explore beyond the Scratch homepage</span>
            <h1 className="hero-title">A better way to<br className="hero-title-break" /> explore <span>Scratch.</span></h1>
            <p className="hero-description">
              Find projects, discover creators, browse community discussions and play projects right here with the TurboWarp player.
            </p>
            <div className="hero-actions">
              <Link to="/explore" className="button button-primary hero-cta"><Compass size={20} /> Explore projects <ArrowRight size={20} /></Link>
            </div>
            <div className="hero-note"><Zap size={19} /> Built for discovery. Powered by Scratch data.</div>
          </div>

          <div className="hero-showcase hero-showcase-redesign">
            {featured ? (
              <Link to={'/projects/' + featured.id} className="showcase-card">
                <div className="showcase-image-wrap">
                  <img
                    src={'https://uploads.scratch.mit.edu/projects/thumbnails/' + featured.id + '.png'}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.onerror = null
                      event.currentTarget.src = 'https://cdn.scratch.mit.edu/assets/default_project_thumbnail.png'
                    }}
                  />
                  <span className="showcase-play"><Play size={20} fill="currentColor" /></span>
                </div>
                <div className="showcase-content">
                  <span className="showcase-label"><Flame size={14} /> Popular on Scratch</span>
                  <h2>{featured.title || 'Featured project'}</h2>
                  <p>by {featured.author?.username || 'unknown'}</p>
                  <span className="showcase-link">Play project <ArrowRight size={15} /></span>
                </div>
              </Link>
            ) : (
              <div className="showcase-empty">
                <div className="showcase-orbit"><span className="brand-mark large">S</span></div>
                <strong>Discover something new</strong>
                <span>Popular Scratch projects appear here.</span>
              </div>
            )}
            <div className="showcase-caption"><span className="status-dot" /> Connected to the Scratch community</div>
          </div>
        </div>
      </section>

      <section className="feature-strip">
        <div className="container feature-strip-grid">
          <div className="feature-point"><span className="feature-icon orange"><Compass size={19} /></span><div><strong>Discover projects</strong><span>Popular, recent and trending picks</span></div></div>
          <div className="feature-point"><span className="feature-icon purple"><Play size={19} /></span><div><strong>Play in-browser</strong><span>TurboWarp player built in</span></div></div>
          <div className="feature-point"><span className="feature-icon blue"><MessageCircle size={19} /></span><div><strong>Read the forums</strong><span>Explore community conversations</span></div></div>
        </div>
      </section>

      <section className="page section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Picked from Scratch</span>
              <h2>Popular projects</h2>
              <p>See what the community is creating.</p>
            </div>
            <Link to="/explore" className="text-link">Explore all <ArrowRight size={16} /></Link>
          </div>

          {loading ? (
            <div className="project-grid">
              {Array.from({ length: 6 }).map((_, index) => <div className="project-skeleton" key={index}><div /><span /><span /></div>)}
            </div>
          ) : error ? (
            <div className="error-state">
              <strong>Projects could not be loaded</strong>
              <p>{error}</p>
              <button className="button button-primary" type="button" onClick={() => loadProjects(false)}>Try again</button>
            </div>
          ) : projects.length === 0 ? (
            <div className="empty-state compact"><Search size={25} /><h3>No projects found</h3><p>Scratch did not return any popular projects right now.</p></div>
          ) : (
            <div className="project-grid">
              {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
            </div>
          )}

          {moreError && <p className="inline-error">{moreError}</p>}
          {!loading && !error && hasMore && projects.length > 0 && (
            <div className="load-more-wrap">
              <button className="button button-secondary" type="button" onClick={() => loadProjects(true)} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Load more projects'} <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>
      </section>

      {creators.length > 0 && (
        <section className="section section-soft">
          <div className="container">
            <div className="section-heading">
              <div><span className="eyebrow">People behind the projects</span><h2>Creators to discover</h2><p>Meet Scratchers sharing work with the community.</p></div>
              <Link to="/explore" className="text-link">More projects <ArrowRight size={16} /></Link>
            </div>
            <div className="creator-row">
              {creators.map((creator) => (
                <Link to={'/users/' + encodeURIComponent(creator.username)} className="creator-chip" key={creator.username}>
                  <img
                    src={'https://uploads.scratch.mit.edu/get_image/user/' + (creator.id || creator.username) + '_100x100.png'}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.onerror = null
                      event.currentTarget.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
                    }}
                  />
                  <span>{creator.username}</span>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
