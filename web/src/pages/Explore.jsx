import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Search, Flame, Clock3, TrendingUp, ArrowRight, SlidersHorizontal } from 'lucide-react'
import { exploreProjects, searchProjects } from '../lib/api'
import { ProjectCard } from '../components/ProjectCard'

const modes = [
  { key: 'popular', label: 'Popular', icon: Flame },
  { key: 'recent', label: 'Recent', icon: Clock3 },
  { key: 'trending', label: 'Trending', icon: TrendingUp },
]

export function Explore() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get('q') || ''
  const mode = modes.some((item) => item.key === searchParams.get('mode')) ? searchParams.get('mode') : 'popular'
  const [searchText, setSearchText] = useState(query)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  useEffect(() => {
    setSearchText(query)
  }, [query])

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError('')
      setMoreError('')
      setProjects([])
      setOffset(0)
      setHasMore(true)

      try {
        const response = query
          ? await searchProjects(query, 40, 0)
          : await exploreProjects(mode, 40, 0)

        if (!active) return
        const nextProjects = Array.isArray(response.data) ? response.data : []
        setProjects(nextProjects)
        setOffset(nextProjects.length)
        setHasMore(nextProjects.length === 40)
      } catch (err) {
        if (active) setError(err.response?.data?.error || err.message || 'Could not load projects.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => { active = false }
  }, [query, mode])

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    setMoreError('')
    try {
      const response = query
        ? await searchProjects(query, 40, offset)
        : await exploreProjects(mode, 40, offset)
      const nextProjects = Array.isArray(response.data) ? response.data : []
      setProjects((current) => current.concat(nextProjects))
      setOffset((current) => current + nextProjects.length)
      setHasMore(nextProjects.length === 40)
    } catch (err) {
      setMoreError(err.response?.data?.error || err.message || 'Could not load more projects.')
    } finally {
      setLoadingMore(false)
    }
  }

  function submitSearch(event) {
    event.preventDefault()
    const next = {}
    const value = searchText.trim()
    if (value) next.q = value
    else next.mode = mode
    setSearchParams(next)
  }

  function selectMode(nextMode) {
    setSearchParams({ mode: nextMode })
  }

  return (
    <section className="page">
      <div className="container">
        <div className="page-header explore-header">
          <div>
            <span className="eyebrow"><SlidersHorizontal size={14} /> Project discovery</span>
            <h1 className="page-title">Explore Scratch</h1>
            <p className="page-description">Search the community or browse projects by what is popular right now.</p>
          </div>
          <form className="explore-search" onSubmit={submitSearch} role="search">
            <Search size={18} />
            <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search projects…" aria-label="Search projects" />
            <button type="submit" className="button button-primary">Search</button>
          </form>
        </div>

        <div className="explore-toolbar">
          <div className="filter-tabs" role="group" aria-label="Project sort">
            {modes.map((item) => {
              const Icon = item.icon
              return (
                <button key={item.key} type="button" className={'filter-tab' + (!query && mode === item.key ? ' active' : '')} onClick={() => selectMode(item.key)}>
                  <Icon size={16} /> {item.label}
                </button>
              )
            })}
          </div>
          <span className="results-count">{loading ? 'Loading projects…' : projects.length.toLocaleString() + ' shown'}</span>
        </div>

        {query && (
          <div className="search-context">
            <span>Results for <strong>“{query}”</strong></span>
            <button type="button" onClick={() => { setSearchText(''); setSearchParams({ mode: 'popular' }) }}>Clear search</button>
          </div>
        )}

        {loading ? (
          <div className="project-grid">
            {Array.from({ length: 8 }).map((_, index) => <div className="project-skeleton" key={index}><div /><span /><span /></div>)}
          </div>
        ) : error ? (
          <div className="error-state"><strong>Something went wrong</strong><p>{error}</p><button type="button" className="button button-primary" onClick={() => setSearchParams(query ? { q: query } : { mode })}>Retry</button></div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Search size={26} /></div>
            <h2>No projects found</h2>
            <p>Try another search term, or switch to a different collection.</p>
            <Link to="/explore" className="button button-secondary">Browse popular projects <ArrowRight size={16} /></Link>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
        )}

        {moreError && <p className="inline-error">{moreError}</p>}
        {!loading && !error && hasMore && projects.length > 0 && (
          <div className="load-more-wrap">
            <button className="button button-secondary" type="button" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? 'Loading…' : 'Load more projects'} <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
