import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, Bookmark, Braces, BarChart3, CalendarDays, Settings2,
  Clock3, Code2, Compass, GitCompareArrows, Network, Plus, RefreshCw, Search,
  Sparkles, TrendingUp, Users, X, Database, Heart, Star, Eye, MessageSquare,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCount, formatDate } from '../lib/api'
import './Intelligence.css'

const tabs = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'trending', label: 'Trending', icon: TrendingUp },
  { id: 'discoveries', label: 'Daily discoveries', icon: CalendarDays },
  { id: 'history', label: 'Time machine', icon: Clock3 },
  { id: 'compare', label: 'Compare', icon: GitCompareArrows },
  { id: 'graph', label: 'Community graph', icon: Network },
  { id: 'forums', label: 'Forum archive', icon: BookOpen },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { id: 'developers', label: 'Developers', icon: Code2 },
]

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'The request failed. Please try again.')
  return data
}

function Stat({ icon: Icon, label, value }) {
  return <div className="intel-stat"><span><Icon size={16} /></span><div><strong>{formatCount(value)}</strong><small>{label}</small></div></div>
}

function ProjectLink({ project, children }) {
  const id = project.id || project.project?.id
  return <Link to={'/projects/' + id}>{children || project.title || project.project?.title || ('Project ' + id)}</Link>
}

function creatorName(project) {
  if (typeof project?.author === 'string') return project.author
  return project?.author?.username || project?.author_username || project?.username || 'Unknown'
}

function ErrorMessage({ children }) {
  return children ? <div className="intel-error" role="alert">{children}</div> : null
}

function EmptyMessage({ title, detail }) {
  return <div className="intel-empty"><Sparkles size={20} /><strong>{title}</strong><span>{detail}</span></div>
}

export function Intelligence() {
  const [tab, setTab] = useState('overview')
  const [trending, setTrending] = useState([])
  const [activity, setActivity] = useState([])
  const [health, setHealth] = useState(null)
  const [discoveries, setDiscoveries] = useState([])
  const [discoveryDate, setDiscoveryDate] = useState('')
  const [dashboardModules, setDashboardModules] = useState(() => readStorage('sf-dashboard-modules', ['shortcuts', 'trending', 'activity']))
  const [customizeDashboard, setCustomizeDashboard] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [searchAuthor, setSearchAuthor] = useState('')
  const [minLoves, setMinLoves] = useState('')
  const [minViews, setMinViews] = useState('')
  const [sharedAfter, setSharedAfter] = useState('')
  const [sharedBefore, setSharedBefore] = useState('')
  const [projectSort, setProjectSort] = useState('views')
  const [searchResults, setSearchResults] = useState([])
  const [searchSaved, setSearchSaved] = useState(() => readStorage('sf-saved-searches', []))
  const [projectID, setProjectID] = useState('')
  const [historyMode, setHistoryMode] = useState('project')
  const [history, setHistory] = useState([])
  const [historyProject, setHistoryProject] = useState(null)
  const [compareIDs, setCompareIDs] = useState('')
  const [compareMode, setCompareMode] = useState('projects')
  const [comparison, setComparison] = useState([])
  const [graphUser, setGraphUser] = useState('')
  const [graph, setGraph] = useState(null)
  const [forumQuery, setForumQuery] = useState('')
  const [forumAuthor, setForumAuthor] = useState('')
  const [forumSearchCategory, setForumSearchCategory] = useState('')
  const [forumTopicPage, setForumTopicPage] = useState('1')
  const [forumResults, setForumResults] = useState([])
  const [forumCoverage, setForumCoverage] = useState(0)
  const [forumCategory, setForumCategory] = useState('1')
  const [forumPage, setForumPage] = useState('1')
  const [indexResult, setIndexResult] = useState(null)
  const [watchlist, setWatchlist] = useState(() => readStorage('sf-watchlist', []))
  const [watchSnapshots, setWatchSnapshots] = useState([])
  const [savedProjectID, setSavedProjectID] = useState('')
  const [catalog, setCatalog] = useState([])
  const [playgroundResult, setPlaygroundResult] = useState(null)

  useEffect(() => {
    request('/api/intelligence/health').then(setHealth).catch(() => {})
  }, [])

  useEffect(() => {
    if (tab === 'overview') {
      loadOverview()
      const timer = window.setInterval(() => loadOverview(), 60000)
      return () => window.clearInterval(timer)
    }
    if (tab === 'trending') loadTrending()
    if (tab === 'discoveries') loadDiscoveries()
    if (tab === 'developers') request('/api/intelligence/catalog').then((data) => setCatalog(data.endpoints || [])).catch((err) => setError(err.message))
    if (tab === 'watchlist' && watchlist.length) refreshWatchlist()
  }, [tab])

  useEffect(() => {
    window.localStorage.setItem('sf-watchlist', JSON.stringify(watchlist))
  }, [watchlist])

  useEffect(() => {
    window.localStorage.setItem('sf-saved-searches', JSON.stringify(searchSaved))
  }, [searchSaved])

  useEffect(() => {
    window.localStorage.setItem('sf-dashboard-modules', JSON.stringify(dashboardModules))
  }, [dashboardModules])

  function clearError() { setError('') }

  async function loadOverview() {
    setLoading(true)
    setError('')
    try {
      const [trendData, activityData, healthData] = await Promise.all([
        request('/api/intelligence/trending'),
        request('/api/intelligence/activity'),
        request('/api/intelligence/health'),
      ])
      setTrending(trendData.projects || [])
      setActivity(activityData.items || [])
      setHealth(healthData)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function loadTrending() {
    setLoading(true)
    setError('')
    try {
      const data = await request('/api/intelligence/trending')
      setTrending(data.projects || [])
      request('/api/intelligence/health').then(setHealth).catch(() => {})
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function loadDiscoveries() {
    setLoading(true)
    setError('')
    try {
      const data = await request('/api/intelligence/discoveries')
      setDiscoveries(data.discoveries || [])
      setDiscoveryDate(data.date || '')
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  function toggleDashboardModule(module) {
    setDashboardModules((current) => current.includes(module)
      ? current.filter((item) => item !== module)
      : [...current, module])
  }

  async function runProjectSearch(event) {
    event?.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    try {
      const response = await request('/api/proxy/search/projects?q=' + encodeURIComponent(query.trim()) + '&limit=40&offset=0')
      const list = Array.isArray(response) ? response : (response.projects || response)
      const filtered = (Array.isArray(list) ? list : []).filter((item) => {
        const owner = String(creatorName(item)).toLowerCase()
        const likes = Number(item.stats?.loves || item.loves || 0)
        const views = Number(item.stats?.views || item.views || 0)
        const shared = Date.parse(item.history?.shared || item.shared || '')
        const after = sharedAfter ? Date.parse(sharedAfter + 'T00:00:00Z') : -Infinity
        const before = sharedBefore ? Date.parse(sharedBefore + 'T23:59:59Z') : Infinity
        const dateMatches = (!sharedAfter && !sharedBefore) || (Number.isFinite(shared) && shared >= after && shared <= before)
        return (!searchAuthor.trim() || owner.includes(searchAuthor.trim().toLowerCase()))
          && (!minLoves || likes >= Number(minLoves))
          && (!minViews || views >= Number(minViews))
          && dateMatches
      })
      filtered.sort((a, b) => {
        if (projectSort === 'loves') return Number(b.stats?.loves || b.loves || 0) - Number(a.stats?.loves || a.loves || 0)
        if (projectSort === 'recent') return Date.parse(b.history?.shared || b.shared || '') - Date.parse(a.history?.shared || a.shared || '')
        return Number(b.stats?.views || b.views || 0) - Number(a.stats?.views || a.views || 0)
      })
      setSearchResults(filtered)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  function saveSearch() {
    const value = query.trim()
    if (!value) return
    setSearchSaved((items) => [value, ...items.filter((item) => item !== value)].slice(0, 12))
  }

  async function loadHistory(event) {
    event?.preventDefault()
    if (!projectID.trim()) return
    setLoading(true)
    setError('')
    try {
      const endpoint = historyMode === 'user' ? '/api/intelligence/history-user?username=' : '/api/intelligence/history?id='
      const data = await request(endpoint + encodeURIComponent(projectID.trim()))
      setHistory(data.snapshots || [])
      setHistoryProject(data)
      request('/api/intelligence/health').then(setHealth).catch(() => {})
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function runCompare(event) {
    event?.preventDefault()
    setLoading(true)
    setError('')
    try {
      const ids = compareIDs.split(/[\s,]+/).map((item) => item.trim()).filter(Boolean).slice(0, 5)
      if (compareMode === 'users') {
        const data = await request('/api/intelligence/compare-users?usernames=' + encodeURIComponent(ids.join(',')))
        setComparison(data.users || [])
      } else {
        const data = await request('/api/intelligence/compare?ids=' + encodeURIComponent(ids.join(',')))
        setComparison(data.projects || [])
      }
    } catch (err) { setError(err.message); setComparison([]) } finally { setLoading(false) }
  }

  async function loadGraph(event) {
    event?.preventDefault()
    if (!graphUser.trim()) return
    setLoading(true)
    setError('')
    try {
      setGraph(await request('/api/intelligence/graph?username=' + encodeURIComponent(graphUser.trim())))
    } catch (err) { setError(err.message); setGraph(null) } finally { setLoading(false) }
  }

  async function searchForums(event) {
    event?.preventDefault()
    if (!forumQuery.trim() && !forumAuthor.trim() && !forumSearchCategory.trim()) return
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (forumQuery.trim()) params.set('q', forumQuery.trim())
      if (forumAuthor.trim()) params.set('author', forumAuthor.trim())
      if (forumSearchCategory.trim()) params.set('category', forumSearchCategory.trim())
      const data = await request('/api/intelligence/forum-search?' + params.toString())
      setForumResults(data.results || [])
      setForumCoverage(data.indexed_posts || 0)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  async function indexForumPage(event) {
    event?.preventDefault()
    setLoading(true)
    setError('')
    setIndexResult(null)
    try {
      const data = await request('/api/intelligence/forum-index?category=' + encodeURIComponent(forumCategory) + '&page=' + encodeURIComponent(forumPage) + '&topic_page=' + encodeURIComponent(forumTopicPage), { method: 'POST' })
      setIndexResult(data)
      setForumCoverage(data.total_indexed_posts || 0)
      if (forumQuery.trim() || forumAuthor.trim() || forumSearchCategory.trim()) await searchForums()
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  function addToWatchlist(event) {
    event?.preventDefault()
    const id = savedProjectID.trim()
    if (!/^\d+$/.test(id)) return
    setWatchlist((items) => [id, ...items.filter((item) => item !== id)].slice(0, 20))
    setSavedProjectID('')
  }

  async function refreshWatchlist() {
    if (!watchlist.length) { setWatchSnapshots([]); return }
    setLoading(true)
    setError('')
    try {
      const results = await Promise.all(watchlist.map(async (id) => {
        const data = await request('/api/intelligence/snapshot?id=' + encodeURIComponent(id))
        return { id, project: data.project, insight: data.insight }
      }))
      setWatchSnapshots(results)
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  function removeWatch(id) { setWatchlist((items) => items.filter((item) => item !== id)) }

  async function runPlayground(path, methodName = 'GET') {
    setLoading(true)
    setError('')
    setPlaygroundResult(null)
    try {
      const data = await request(path, { method: methodName })
      setPlaygroundResult({ path, data })
    } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  const historyMetric = historyMode === 'user' ? 'followers_sampled' : 'views'
  const maxHistory = useMemo(() => Math.max(1, ...history.map((item) => Number(item.metrics?.[historyMetric] || 0))), [history, historyMetric])
  const graphPositions = useMemo(() => {
    if (!graph?.nodes?.length) return []
    const others = graph.nodes.slice(1)
    const center = { x: 50, y: 50 }
    return [
      { ...graph.nodes[0], ...center },
      ...others.map((node, index) => {
        const angle = (Math.PI * 2 * index) / Math.max(1, others.length) - Math.PI / 2
        return { ...node, x: 50 + Math.cos(angle) * 38, y: 50 + Math.sin(angle) * 38 }
      }),
    ]
  }, [graph])

  return (
    <section className="page intelligence-page">
      <div className="container">
        <div className="intel-heading">
          <div>
            <span className="eyebrow"><Sparkles size={13} /> SCRATCH COMMUNITY INTELLIGENCE</span>
            <h1 className="page-title">Look beyond the numbers.</h1>
            <p className="page-description">Explore Scratch projects, community connections, forum discussions and changes over time.</p>
          </div>
          <div className="intel-health">
            <span className="intel-live-dot" />
            <div><strong>{formatCount(health?.snapshots || 0)} snapshots</strong><small>{formatCount(health?.indexed_forum_posts || 0)} forum posts indexed</small></div>
          </div>
        </div>

        <nav className="intel-tabs" aria-label="Intelligence tools">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => { setTab(id); clearError() }}>
              <Icon size={15} />{label}
            </button>
          ))}
        </nav>

        <ErrorMessage>{error}</ErrorMessage>
        {loading && <div className="intel-loading"><RefreshCw size={15} className="spin" /> Updating Scratch data…</div>}

        {tab === 'overview' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">COMMUNITY PULSE</span><h2>What is happening on Scratch?</h2></div><div className="intel-heading-actions"><button className="button button-secondary compact-button" onClick={() => setCustomizeDashboard((open) => !open)}><Settings2 size={14} /> {customizeDashboard ? 'Done' : 'Customize'}</button><button className="button button-secondary compact-button" onClick={loadOverview}><RefreshCw size={14} /> Refresh</button></div></div>
            {customizeDashboard && <div className="intel-customize-panel"><strong>Choose what appears on your overview</strong><span>These preferences are saved in this browser.</span><label><input type="checkbox" checked={dashboardModules.includes('shortcuts')} onChange={() => toggleDashboardModule('shortcuts')} /> Quick tools</label><label><input type="checkbox" checked={dashboardModules.includes('trending')} onChange={() => toggleDashboardModule('trending')} /> Trending radar</label><label><input type="checkbox" checked={dashboardModules.includes('activity')} onChange={() => toggleDashboardModule('activity')} /> Community timeline</label></div>}
            {dashboardModules.includes('shortcuts') && <div className="intel-overview-grid">
              <button className="intel-feature-card" onClick={() => setTab('trending')}><span className="intel-feature-icon"><TrendingUp /></span><strong>Trending radar</strong><p>Compare popular project statistics with earlier captures.</p><span>Explore trends ↗</span></button>
              <button className="intel-feature-card" onClick={() => setTab('history')}><span className="intel-feature-icon"><Clock3 /></span><strong>Time machine</strong><p>Build a timeline of public project statistics.</p><span>View history ↗</span></button>
              <button className="intel-feature-card" onClick={() => setTab('forums')}><span className="intel-feature-icon"><MessageSquare /></span><strong>Forum archive</strong><p>Index public topic pages and search their posts.</p><span>Search discussions ↗</span></button>
              <button className="intel-feature-card" onClick={() => setTab('graph')}><span className="intel-feature-icon"><Network /></span><strong>Community graph</strong><p>Map public follower and following relationships.</p><span>Explore connections ↗</span></button>
              <button className="intel-feature-card" onClick={() => setTab('discoveries')}><span className="intel-feature-icon"><CalendarDays /></span><strong>Daily discoveries</strong><p>A rotating selection of recently shared and popular projects.</p><span>Find something new ↗</span></button>
            </div>}
            {(dashboardModules.includes('trending') || dashboardModules.includes('activity')) && <div className="intel-two-column">
              {dashboardModules.includes('trending') && <div className="intel-panel">
                <div className="intel-panel-title"><div><span className="eyebrow">POPULAR PROJECTS</span><h2>Trending radar</h2></div><button className="text-action" onClick={() => setTab('trending')}>See all ↗</button></div>
                {trending.slice(0, 5).map((item) => <div className="intel-list-row" key={item.project.id}><div className="intel-list-copy"><ProjectLink project={item.project} /><small>by <Link to={'/users/' + creatorName(item.project)}>{creatorName(item.project)}</Link></small></div><strong>{formatCount(item.project.stats?.views)}</strong></div>)}
                {!trending.length && <EmptyMessage title="Collecting the first baseline" detail="Refresh trending to capture the first project statistics." />}
              </div>}
              {dashboardModules.includes('activity') && <div className="intel-panel">
                <div className="intel-panel-title"><div><span className="eyebrow">RECENT PUBLIC ACTIVITY</span><h2>Community timeline</h2></div><button className="text-action" onClick={loadOverview}>Refresh ↗</button></div>
                {activity.slice(0, 6).map((item, index) => <div className="intel-list-row" key={item.type + item.id + index}><div className="intel-activity-icon">{item.type === 'project' ? <Sparkles size={15} /> : <MessageSquare size={15} />}</div><div className="intel-list-copy"><a href={item.url} target="_blank" rel="noreferrer">{item.title || 'Untitled activity'}</a><small>{item.type === 'project' ? 'Project' : 'Forum post'} · {item.author || 'Unknown'}</small></div></div>)}
                {!activity.length && <EmptyMessage title="No recent items yet" detail="Refresh to load the latest public projects." />}
              </div>}
            </div>}
            <div className="intel-footnote">Growth history starts when ScratchyFetch captures a project. For history to survive redeploys, set SCRATCHYFETCH_DATA_DIR to a persistent disk mount.</div>
          </div>
        )}

        {tab === 'search' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">ADVANCED DISCOVERY</span><h2>Search projects with filters</h2><p>Search Scratch projects, then narrow the returned public results.</p></div></div>
            <form className="intel-form intel-search-form" onSubmit={runProjectSearch}>
              <label className="intel-field intel-search-field"><span>Project keywords</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. platformer, raycasting, art" /></label>
              <label className="intel-field"><span>Creator contains</span><input value={searchAuthor} onChange={(e) => setSearchAuthor(e.target.value)} placeholder="Username" /></label>
              <label className="intel-field"><span>Minimum loves</span><input type="number" min="0" value={minLoves} onChange={(e) => setMinLoves(e.target.value)} placeholder="Any" /></label>
              <label className="intel-field"><span>Minimum views</span><input type="number" min="0" value={minViews} onChange={(e) => setMinViews(e.target.value)} placeholder="Any" /></label>
              <label className="intel-field"><span>Shared after</span><input type="date" value={sharedAfter} onChange={(e) => setSharedAfter(e.target.value)} /></label>
              <label className="intel-field"><span>Shared before</span><input type="date" value={sharedBefore} onChange={(e) => setSharedBefore(e.target.value)} /></label>
              <label className="intel-field"><span>Sort results by</span><select value={projectSort} onChange={(e) => setProjectSort(e.target.value)}><option value="views">Most views</option><option value="loves">Most loves</option><option value="recent">Recently shared</option></select></label>
              <button className="button button-primary" type="submit"><Search size={15} /> Search</button>
              <button className="button button-secondary" type="button" onClick={saveSearch}><Bookmark size={15} /> Save</button>
            </form>
            {searchSaved.length > 0 && <div className="intel-saved-searches"><span>Saved searches</span>{searchSaved.map((item) => <button key={item} onClick={() => { setQuery(item); }} type="button">{item}</button>)}</div>}
            <div className="intel-project-results">
              {searchResults.map((project) => <Link to={'/projects/' + project.id} className="intel-project-row" key={project.id}>
                <img src={'https://uploads.scratch.mit.edu/get_image/project/' + project.id + '_144x108.png'} alt="" loading="lazy" />
                <div><strong>{project.title || 'Untitled project'}</strong><small>by {creatorName(project)}</small><p>{String(project.description || '').slice(0, 130)}</p></div>
                <span><Heart size={13} /> {formatCount(project.stats?.loves)}</span>
              </Link>)}
              {!searchResults.length && <EmptyMessage title="Search Scratch projects" detail="Use keywords and optional creator or loves filters to narrow public search results." />}
            </div>
          </div>
        )}

        {tab === 'discoveries' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">DAILY DISCOVERIES</span><h2>Find something new</h2><p>A daily rotation from Scratch's live recent and popular project feeds. This is discovery, not a popularity ranking.</p></div><button className="button button-secondary compact-button" onClick={loadDiscoveries}><RefreshCw size={14} /> Refresh picks</button></div>
            {discoveryDate && <div className="intel-footnote">Daily selection · {discoveryDate} UTC · refreshed from Scratch's public feeds</div>}
            <div className="intel-discovery-grid">{discoveries.map((item) => <article className="intel-discovery-card" key={item.project.id}><Link to={'/projects/' + item.project.id}><img src={'https://uploads.scratch.mit.edu/get_image/project/' + item.project.id + '_282x218.png'} alt="" loading="lazy" /></Link><div className="intel-discovery-copy"><span className="intel-discovery-source">{item.reason}</span><ProjectLink project={item.project} /><small>by <Link to={'/users/' + creatorName(item.project)}>{creatorName(item.project)}</Link></small><p>{String(item.project.description || '').slice(0, 105)}</p><div><span><Eye size={12} /> {formatCount(item.project.stats?.views)}</span><span><Heart size={12} /> {formatCount(item.project.stats?.loves)}</span></div></div></article>)}</div>
            {!discoveries.length && !loading && <EmptyMessage title="No discoveries loaded" detail="Refresh to load today's recent and popular Scratch projects." />}
          </div>
        )}

        {tab === 'trending' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">TRENDING RADAR</span><h2>Projects gaining traction</h2><p>Scores are calculated from changes between saved snapshots, not guessed from popularity.</p></div><button className="button button-secondary compact-button" onClick={loadTrending}><RefreshCw size={14} /> Capture latest</button></div>
            <div className="intel-trend-list">
              {trending.map((item, index) => <div className="intel-trend-row" key={item.project.id}><span className="intel-rank">{index + 1}</span><img src={'https://uploads.scratch.mit.edu/get_image/project/' + item.project.id + '_144x108.png'} alt="" loading="lazy" /><div className="intel-trend-copy"><ProjectLink project={item.project} /><small>by <Link to={'/users/' + creatorName(item.project)}>{creatorName(item.project)}</Link></small><div className="intel-deltas"><span><Eye size={12} /> {formatCount(item.project.stats?.views)} views</span><span><Heart size={12} /> {formatCount(item.project.stats?.loves)} loves</span><span><Star size={12} /> {formatCount(item.project.stats?.favorites)} favs</span></div></div><div className="intel-growth">{item.has_baseline ? <><strong>+{formatCount(item.delta_views)}</strong><small>views since capture</small></> : <><strong>Baseline</strong><small>collecting history</small></>}</div></div>)}
              {!trending.length && <EmptyMessage title="No trend data" detail="Refresh to fetch current popular projects." />}
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">TIME MACHINE</span><h2>Project and user history</h2><p>Capture project engagement or sampled public follower metrics over time.</p></div></div>
            <form className="intel-form" onSubmit={loadHistory}><label className="intel-field"><span>History type</span><select value={historyMode} onChange={(e) => { setHistoryMode(e.target.value); setHistory([]); setHistoryProject(null) }}><option value="project">Project statistics</option><option value="user">User growth samples</option></select></label><label className="intel-field"><span>{historyMode === 'user' ? 'Scratch username' : 'Scratch project ID'}</span><input value={projectID} onChange={(e) => setProjectID(e.target.value)} placeholder={historyMode === 'user' ? 'griffpatch' : 'e.g. 104'} /></label><button className="button button-primary" type="submit"><Clock3 size={15} /> Capture & view history</button></form>
            {historyProject && <div className="intel-history-card"><div className="intel-panel-title"><div><span className="eyebrow">{historyMode === 'user' ? 'USER' : 'PROJECT'} {historyProject.id || historyProject.username}</span><h2>{historyMode === 'user' ? 'Public profile growth samples' : (historyProject.snapshots?.at(-1)?.name || 'Project snapshot history')}</h2></div><span className="intel-count-pill">{history.length} captures</span></div>
              {history.length > 0 ? <><div className="intel-chart" role="img" aria-label="Project views across saved snapshots">{history.map((item, index) => <div className="intel-chart-column" key={item.captured_at + index}><div className="intel-chart-value">{formatCount(item.metrics?.[historyMetric])}</div><div className="intel-chart-bar" style={{ height: Math.max(5, (Number(item.metrics?.[historyMetric] || 0) / maxHistory) * 150) + 'px' }} /><small>{formatDate(item.captured_at)}</small></div>)}</div><div className="intel-history-table">{history.map((item, index) => <div key={item.captured_at + index}><span>{formatDate(item.captured_at)}</span>{historyMode === 'user' ? <><strong>{formatCount(item.metrics?.followers_sampled)} followers sampled</strong><span>{formatCount(item.metrics?.following_sampled)} following sampled</span><span>{formatCount(item.metrics?.projects_sampled)} projects sampled</span></> : <><strong>{formatCount(item.metrics?.views)} views</strong><span>{formatCount(item.metrics?.loves)} loves</span><span>{formatCount(item.metrics?.favorites)} favourites</span></>}</div>)}</div></> : <EmptyMessage title="First capture saved" detail="A second capture after a meaningful change or six hours will create a comparison point." />}</div>}
          </div>
        )}

        {tab === 'compare' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">SIDE BY SIDE</span><h2>Compare projects or users</h2><p>Compare two to five project IDs or Scratch usernames. User figures are explicitly labelled as samples.</p></div></div>
            <form className="intel-form" onSubmit={runCompare}><label className="intel-field"><span>Comparison type</span><select value={compareMode} onChange={(e) => { setCompareMode(e.target.value); setComparison([]) }}><option value="projects">Projects</option><option value="users">Users</option></select></label><label className="intel-field intel-grow"><span>{compareMode === 'users' ? 'Usernames' : 'Project IDs'}</span><input value={compareIDs} onChange={(e) => setCompareIDs(e.target.value)} placeholder={compareMode === 'users' ? 'griffpatch, griffpatch2' : '104, 123456, 987654'} /></label><button className="button button-primary" type="submit"><GitCompareArrows size={15} /> Compare</button></form>
            {comparison.length > 0 && compareMode === 'projects' && <div className="intel-compare-grid">{comparison.map((item) => <div className="intel-compare-card" key={item.project.id}><img src={'https://uploads.scratch.mit.edu/get_image/project/' + item.project.id + '_144x108.png'} alt="" /><ProjectLink project={item.project} /><small>by {creatorName(item.project)}</small><Stat icon={Eye} label="Views" value={item.project.stats?.views} /><Stat icon={Heart} label="Loves" value={item.project.stats?.loves} /><Stat icon={Star} label="Favourites" value={item.project.stats?.favorites} /><Stat icon={RefreshCw} label="Remixes" value={item.project.stats?.remixes} /></div>)}</div>}
            {comparison.length > 0 && compareMode === 'users' && <div className="intel-compare-grid">{comparison.map((item) => <div className="intel-compare-card" key={item.user.username}><div className="intel-user-compare-avatar">{item.user.username.slice(0, 1).toUpperCase()}</div><Link to={'/users/' + item.user.username}>@{item.user.username}</Link><Stat icon={Users} label="Followers sampled (max 25)" value={item.followers_sampled} /><Stat icon={Users} label="Following sampled (max 25)" value={item.following_sampled} /><Stat icon={Sparkles} label="Public projects sampled (max 40)" value={item.public_projects_sampled} /></div>)}</div>}
          </div>
        )}

        {tab === 'graph' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">COMMUNITY GRAPH</span><h2>Explore public connections</h2><p>Build a small network from publicly available follower and following lists.</p></div></div>
            <form className="intel-form" onSubmit={loadGraph}><label className="intel-field"><span>Scratch username</span><input value={graphUser} onChange={(e) => setGraphUser(e.target.value)} placeholder="griffpatch" /></label><button className="button button-primary" type="submit"><Network size={15} /> Build graph</button></form>
            {graph && <div className="intel-graph-panel"><div className="intel-panel-title"><div><span className="eyebrow">NETWORK MAP</span><h2>{graph.username}</h2></div><span className="intel-count-pill">{graph.nodes.length} users · {graph.edges.length} links</span></div><svg className="intel-network" viewBox="0 0 100 100" role="img" aria-label={'Public follower graph for ' + graph.username}>{graph.edges.map((edge, index) => { const a = graphPositions.find((node) => node.id === edge.source); const b = graphPositions.find((node) => node.id === edge.target); return a && b ? <line key={index} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={edge.kind === 'follower' ? 'follower-edge' : 'following-edge'} /> : null })}{graphPositions.map((node, index) => <g key={node.id}><circle cx={node.x} cy={node.y} r={node.kind === 'profile' ? 5 : 2.8} className={node.kind === 'profile' ? 'graph-center' : 'graph-node'} /><text x={node.x} y={node.y + (node.kind === 'profile' ? 9 : 6)} textAnchor="middle">{node.username.length > 13 ? node.username.slice(0, 12) + '…' : node.username}</text></g>)}</svg><div className="intel-graph-stats"><Stat icon={Users} label="Following sampled" value={graph.following_count} /><Stat icon={Users} label="Followers sampled" value={graph.followers_count} /></div><p className="intel-footnote">{graph.note}</p><div className="intel-node-list">{graph.nodes.slice(1).map((node) => <Link key={node.id} to={'/users/' + node.username}>@{node.username}</Link>)}</div></div>}
          </div>
        )}

        {tab === 'forums' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">SEARCHABLE DISCUSSIONS</span><h2>Forum archive</h2><p>Index public forum pages in bounded batches, then search indexed post text.</p></div><span className="intel-count-pill">{formatCount(health?.indexed_forum_posts || forumCoverage)} indexed posts</span></div>
            <div className="intel-index-panel"><div><strong>Expand the archive</strong><p>Each batch indexes up to three topics from a category listing and the selected page within each topic. Increase either page number to expand coverage.</p></div><form className="intel-form" onSubmit={indexForumPage}><label className="intel-field"><span>Category ID</span><input value={forumCategory} onChange={(e) => setForumCategory(e.target.value)} inputMode="numeric" /></label><label className="intel-field"><span>Category page</span><input value={forumPage} onChange={(e) => setForumPage(e.target.value)} inputMode="numeric" /></label><label className="intel-field"><span>Topic post page</span><input value={forumTopicPage} onChange={(e) => setForumTopicPage(e.target.value)} inputMode="numeric" /></label><button className="button button-secondary" type="submit"><Database size={15} /> Index page</button></form>{indexResult && <div className="intel-success">Indexed {indexResult.posts_indexed} posts from {indexResult.topics_indexed} topics. Total indexed: {indexResult.total_indexed_posts}.</div>}</div>
            <form className="intel-form intel-search-form" onSubmit={searchForums}><label className="intel-field intel-grow"><span>Keywords</span><input value={forumQuery} onChange={(e) => setForumQuery(e.target.value)} placeholder="Search post text or titles" /></label><label className="intel-field"><span>Author contains</span><input value={forumAuthor} onChange={(e) => setForumAuthor(e.target.value)} placeholder="Username" /></label><label className="intel-field"><span>Category ID</span><input value={forumSearchCategory} onChange={(e) => setForumSearchCategory(e.target.value)} inputMode="numeric" placeholder="Any category" /></label><button className="button button-primary" type="submit"><Search size={15} /> Search archive</button></form>
            <div className="intel-forum-results">{forumResults.map((item, index) => <article className="intel-forum-result" key={item.topic_id + item.post_id + index}><div className="intel-result-meta">Topic {item.topic_id} · {item.category ? 'Category ' + item.category : 'Forum'} · {item.author || 'Unknown author'}</div><h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3><p>{item.content}</p><small>{item.created_at ? formatDate(item.created_at) : 'Date unavailable'}</small></article>)}{!forumResults.length && <EmptyMessage title="Your forum archive starts here" detail="Index a few category pages, then search across the posts ScratchyFetch has collected." />}</div>
            <div className="intel-footnote">This is a growing, locally indexed archive, not a claim that every Scratch forum post has already been downloaded. Only public pages accessible to the service can be indexed.</div>
          </div>
        )}

        {tab === 'watchlist' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">PERSONAL DASHBOARD</span><h2>Watch projects and save searches</h2><p>Watchlists and saved searches are stored in this browser. Refresh captures the latest statistics.</p></div><button className="button button-secondary compact-button" onClick={refreshWatchlist}><RefreshCw size={14} /> Refresh all</button></div>
            <form className="intel-form" onSubmit={addToWatchlist}><label className="intel-field"><span>Project ID</span><input value={savedProjectID} onChange={(e) => setSavedProjectID(e.target.value)} inputMode="numeric" placeholder="Enter a project ID" /></label><button className="button button-primary" type="submit"><Plus size={15} /> Add to watchlist</button></form>
            <div className="intel-watch-grid">{watchSnapshots.map((item) => <div className="intel-watch-card" key={item.id}><button className="intel-remove" onClick={() => removeWatch(item.id)} aria-label="Remove from watchlist"><X size={15} /></button><img src={'https://uploads.scratch.mit.edu/get_image/project/' + item.id + '_144x108.png'} alt="" /><ProjectLink project={item.project} /><small>by {creatorName(item.project)}</small><div className="intel-watch-metrics"><span><Eye size={12} /> {formatCount(item.project.stats?.views)}</span><span><Heart size={12} /> {formatCount(item.project.stats?.loves)}</span></div><small>{item.insight?.has_baseline ? (item.insight.delta_views > 0 ? 'Growth alert: +' + formatCount(item.insight.delta_views) + ' views since last capture' : 'No new views since last capture') : 'Collecting first baseline'}</small></div>)}</div>
            {watchlist.length === 0 && <EmptyMessage title="Nothing watched yet" detail="Add a project ID to start tracking its public statistics." />}
            <div className="intel-panel intel-saved-list"><div className="intel-panel-title"><div><span className="eyebrow">SAVED SEARCHES</span><h2>Your shortcuts</h2></div></div>{searchSaved.map((item) => <div className="intel-list-row" key={item}><button className="intel-saved-query" onClick={() => { setQuery(item); setTab('search') }}>{item}</button><button className="intel-remove" onClick={() => setSearchSaved((items) => items.filter((value) => value !== item))} aria-label="Remove saved search"><X size={14} /></button></div>)}{!searchSaved.length && <p className="intel-footnote">Save a search from the Search tab to keep it here.</p>}</div>
          </div>
        )}

        {tab === 'developers' && (
          <div className="intel-content">
            <div className="intel-section-heading"><div><span className="eyebrow">DEVELOPER TOOLKIT</span><h2>Use the ScratchyFetch API</h2><p>Public JSON endpoints for project history, discovery, graph data and indexed discussions.</p></div><span className="intel-count-pill">JSON API</span></div>
            <div className="intel-api-list">{catalog.map((item) => <div className="intel-api-row" key={item.path}><div><span className="intel-method">{item.method}</span><code>{item.path}</code><p>{item.description}</p></div><button className="button button-secondary compact-button" onClick={() => runPlayground(item.path, item.method)}><Braces size={14} /> Try</button></div>)}</div>
            {playgroundResult && <div className="intel-playground"><div className="intel-panel-title"><div><span className="eyebrow">PLAYGROUND RESPONSE</span><h2>{playgroundResult.path}</h2></div><button className="text-action" onClick={() => setPlaygroundResult(null)}>Clear</button></div><pre>{JSON.stringify(playgroundResult.data, null, 2)}</pre></div>}
            <div className="intel-panel"><div className="intel-panel-title"><div><span className="eyebrow">STORE HEALTH</span><h2>Index and snapshot status</h2></div></div><div className="intel-stat-grid"><Stat icon={BarChart3} label="Snapshots" value={health?.snapshots || 0} /><Stat icon={MessageSquare} label="Indexed posts" value={health?.indexed_forum_posts || 0} /></div><p className="intel-footnote">{health?.history_note || 'Use a persistent data volume to keep snapshots across redeploys.'}</p></div>
          </div>
        )}
      </div>
    </section>
  )
}

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}
