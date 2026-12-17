import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, Bug, Code2, Lightbulb, MessageCircle, MessageSquare, Palette, Users, LoaderCircle, ExternalLink } from 'lucide-react'
import { formatDate, getForumCategories, getForumTopic, getForumTopics, renderBBCode } from '../lib/api'

function categoryIcon(name) {
  const value = (name || '').toLowerCase()
  if (value.includes('help') || value.includes('script') || value.includes('block')) return Code2
  if (value.includes('bug')) return Bug
  if (value.includes('suggest')) return Lightbulb
  if (value.includes('show') || value.includes('tell')) return Palette
  if (value.includes('collab')) return Users
  return MessageCircle
}

function responseItems(data, key) {
  if (Array.isArray(data)) return data
  return Array.isArray(data?.[key]) ? data[key] : []
}

export function Forums() {
  const { category, topicId } = useParams()
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState('')
  const [topics, setTopics] = useState([])
  const [topicsPage, setTopicsPage] = useState(1)
  const [topicsTotalPages, setTopicsTotalPages] = useState(1)
  const [topicsLoading, setTopicsLoading] = useState(false)
  const [topic, setTopic] = useState(null)
  const [posts, setPosts] = useState([])
  const [postsPage, setPostsPage] = useState(1)
  const [postsTotalPages, setPostsTotalPages] = useState(1)
  const [postsLoading, setPostsLoading] = useState(false)
  const [pageError, setPageError] = useState('')

  useEffect(() => {
    let active = true
    async function loadCategories() {
      setCategoriesLoading(true)
      setCategoriesError('')
      try {
        const response = await getForumCategories()
        if (active) setCategories(Array.isArray(response.data) ? response.data : [])
      } catch (err) {
        if (active) setCategoriesError(err.response?.data?.error || err.message || 'Could not load forum categories.')
      } finally {
        if (active) setCategoriesLoading(false)
      }
    }
    loadCategories()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setPageError('')

    if (!category) {
      setTopics([])
      setTopic(null)
      setPosts([])
      setTopicsPage(1)
      setTopicsTotalPages(1)
      setPostsPage(1)
      setPostsTotalPages(1)
      setTopicsLoading(false)
      setPostsLoading(false)
      return () => { active = false }
    }

    if (!topicId) {
      setTopicsLoading(true)
      setTopic(null)
      setPosts([])
      setTopics([])
      setTopicsPage(1)
      setTopicsTotalPages(1)

      getForumTopics(category, 1).then((response) => {
        if (!active) return
        const data = response.data || {}
        setTopics(responseItems(data, 'topics'))
        setTopicsPage(Number(data.page) || 1)
        setTopicsTotalPages(Math.max(1, Number(data.total_pages) || 1))
      }).catch((err) => {
        if (active) setPageError(err.response?.data?.error || err.message || 'Could not load topics.')
      }).finally(() => {
        if (active) setTopicsLoading(false)
      })
    } else {
      setPostsLoading(true)
      setTopic(null)
      setPosts([])
      setPostsPage(1)
      setPostsTotalPages(1)

      getForumTopic(category, topicId, 1).then((response) => {
        if (!active) return
        const data = response.data || {}
        setTopic({ ...data, id: topicId })
        setPosts(responseItems(data, 'posts'))
        setPostsPage(Number(data.page) || 1)
        setPostsTotalPages(Math.max(1, Number(data.total_pages) || 1))
      }).catch((err) => {
        if (active) setPageError(err.response?.data?.error || err.message || 'Could not load this topic.')
      }).finally(() => {
        if (active) setPostsLoading(false)
      })
    }

    return () => { active = false }
  }, [category, topicId])

  async function changeTopicsPage(nextPage) {
    if (topicsLoading || nextPage < 1 || nextPage > topicsTotalPages || nextPage === topicsPage) return
    setTopicsLoading(true)
    setPageError('')
    try {
      const response = await getForumTopics(category, nextPage)
      const data = response.data || {}
      setTopics(responseItems(data, 'topics'))
      setTopicsPage(Number(data.page) || nextPage)
      setTopicsTotalPages(Math.max(1, Number(data.total_pages) || topicsTotalPages))
    } catch (err) {
      setPageError(err.response?.data?.error || err.message || 'Could not load this topic page.')
    } finally {
      setTopicsLoading(false)
    }
  }

  async function changePostsPage(nextPage) {
    if (postsLoading || nextPage < 1 || nextPage > postsTotalPages || nextPage === postsPage) return
    setPostsLoading(true)
    setPageError('')
    try {
      const response = await getForumTopic(category, topicId, nextPage)
      const data = response.data || {}
      setTopic({ ...data, id: topicId })
      setPosts(responseItems(data, 'posts'))
      setPostsPage(Number(data.page) || nextPage)
      setPostsTotalPages(Math.max(1, Number(data.total_pages) || postsTotalPages))
    } catch (err) {
      setPageError(err.response?.data?.error || err.message || 'Could not load this discussion page.')
    } finally {
      setPostsLoading(false)
    }
  }

  const currentCategory = categories.find((item) => String(item.id) === String(category))

  return (
    <section className="page forum-page"><div className="forum-ambient forum-ambient-orange" /><div className="forum-ambient forum-ambient-purple" />
      <div className="container forum-container">
        <div className="forum-hero"><div className="forum-hero-copy">
          <div>
            <span className="forum-kicker"><MessageCircle size={19} /> Scratch community</span>
            <h1 className="forum-title">{topicId ? (topic?.title || 'Discussion') : category ? (currentCategory?.name || 'Forum topics') : <>Discussion <span>forums</span></>}</h1>
            <p className="forum-description">{topicId ? 'Read the conversation and explore replies.' : category ? (currentCategory?.description || 'Browse conversations in this category.') : 'Browse community categories and discover conversations from Scratch.'}</p>
          </div>
          <a className="forum-official-link" href="https://scratch.mit.edu/discuss/" target="_blank" rel="noopener noreferrer">Official forums <ExternalLink size={15} /></a>
        </div></div>

        {category && (
          <div className="breadcrumbs forum-breadcrumbs">
            <Link to="/forums">Forums</Link><span>/</span>
            {topicId ? <><Link to={'/forums/' + category}>{currentCategory?.name || 'Category'}</Link><span>/</span><span>{topic?.title || 'Topic'}</span></> : <span>{currentCategory?.name || 'Category'}</span>}
          </div>
        )}

        {categoriesError && !category && <div className="inline-error"><AlertCircle size={16} /> {categoriesError}</div>}
        {pageError && <div className="inline-error"><AlertCircle size={16} /> {pageError}</div>}

        {!category && (
          categoriesLoading ? (
            <div className="loading-message"><LoaderCircle size={22} className="spin" /> Loading forum categories…</div>
          ) : categories.length === 0 ? (
            <div className="empty-state"><MessageCircle size={27} /><h2>No categories available</h2><p>The Scratch forum index did not return any categories.</p></div>
          ) : (
            <div className="forum-grid forum-category-list">
              {categories.map((item, index) => {
                const Icon = categoryIcon(item.name)
                const categoryName = (item.name || '').toLowerCase()
                const tone = categoryName.includes('new scratch') || categoryName.includes('suggest') ? 'purple' : categoryName.includes('script') || categoryName.includes('help') ? 'blue' : index % 3 === 1 ? 'purple' : index % 3 === 2 ? 'blue' : 'orange'
                return (
                  <Link to={'/forums/' + item.id} className={"forum-category-card forum-category-card-" + tone} key={item.id || index}>
                    <span className={'forum-category-icon forum-category-icon-' + tone}><Icon size={37} strokeWidth={1.8} /></span>
                    <div className="forum-category-copy"><h2>{item.name}</h2><p>{item.description || 'Explore discussions in this category.'}</p><span>{Number(item.topic_count || 0).toLocaleString()} topics <ArrowRight size={14} /></span></div>
                  </Link>
                )
              })}
            </div>
          )
        )}

        {category && !topicId && (
          <>
            {topicsLoading && topics.length === 0 ? (
              <div className="loading-message"><LoaderCircle size={22} className="spin" /> Loading topics…</div>
            ) : topics.length === 0 ? (
              <div className="empty-state"><MessageSquare size={27} /><h2>No topics found</h2><p>Scratch did not return any topics for this category page.</p><Link to="/forums" className="button button-secondary"><ArrowLeft size={15} /> All categories</Link></div>
            ) : (
              <div className="topic-list forum-topic-list">
                {topics.map((item, index) => (
                  <Link to={'/forums/' + category + '/' + item.id} className="topic-row" key={item.id || index}>
                    <span className="topic-icon"><MessageSquare size={18} /></span>
                    <div className="topic-copy"><h2>{item.title || 'Untitled topic'}</h2><p>Started by {item.author || 'Author unavailable'} · {formatDate(item.date_created)}</p></div>
                    <span className="topic-count">{Number(item.post_count ?? item.postcount ?? 0).toLocaleString()}<small>posts</small></span>
                    <ArrowRight className="topic-arrow" size={17} />
                  </Link>
                ))}
              </div>
            )}
            {topicsTotalPages > 1 && (
              <div className="load-more-wrap forum-pagination">
                <button className="button button-secondary" type="button" onClick={() => changeTopicsPage(topicsPage - 1)} disabled={topicsLoading || topicsPage <= 1}><ArrowLeft size={15} /> Previous</button>
                <span className="forum-page-label">Page {topicsPage} of {topicsTotalPages}</span>
                <button className="button button-secondary" type="button" onClick={() => changeTopicsPage(topicsPage + 1)} disabled={topicsLoading || topicsPage >= topicsTotalPages}>Next <ArrowRight size={15} /></button>
              </div>
            )}
          </>
        )}

        {category && topicId && (
          <>
            {postsLoading && posts.length === 0 ? (
              <div className="loading-message"><LoaderCircle size={22} className="spin" /> Loading discussion…</div>
            ) : !topic ? (
              <div className="empty-state"><MessageSquare size={27} /><h2>Topic unavailable</h2><p>This discussion could not be loaded from Scratch.</p><Link to={'/forums/' + category} className="button button-secondary"><ArrowLeft size={15} /> Back to topics</Link></div>
            ) : posts.length === 0 ? (
              <div className="empty-state"><MessageSquare size={27} /><h2>No visible posts</h2><p>This topic page did not contain any posts available to display.</p></div>
            ) : (
              <div className="post-list forum-post-list">
                {posts.map((post, index) => {
                  const author = typeof post.author === 'string' ? post.author : post.author?.username || 'Author unavailable'
                  const avatarId = author
                  return (
                    <article className="post-card" key={post.id || index}>
                      <div className="post-header">
                        <img
                          className="avatar"
                          src={'https://uploads.scratch.mit.edu/get_image/user/' + encodeURIComponent(avatarId) + '_100x100.png'}
                          alt=""
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.onerror = null
                            event.currentTarget.src = 'https://scratch.mit.edu/settings/images/default-avatar.png'
                          }}
                        />
                        <div><Link to={'/users/' + encodeURIComponent(author)}>{author}</Link><span>Post #{post.post_number || index + 1}</span></div>
                        <time>{formatDate(post.date_created)}</time>
                      </div>
                      <div className="rich-text post-content" dangerouslySetInnerHTML={{ __html: renderBBCode(post.content || '') }} />
                    </article>
                  )
                })}
              </div>
            )}
            {postsTotalPages > 1 && (
              <div className="load-more-wrap forum-pagination">
                <button className="button button-secondary" type="button" onClick={() => changePostsPage(postsPage - 1)} disabled={postsLoading || postsPage <= 1}><ArrowLeft size={15} /> Previous</button>
                <span className="forum-page-label">Page {postsPage} of {postsTotalPages}</span>
                <button className="button button-secondary" type="button" onClick={() => changePostsPage(postsPage + 1)} disabled={postsLoading || postsPage >= postsTotalPages}>Next <ArrowRight size={15} /></button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
