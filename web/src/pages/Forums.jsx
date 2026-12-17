import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, Bug, Code2, Lightbulb, MessageCircle, MessageSquare, Palette, Users, LoaderCircle, ExternalLink } from 'lucide-react'
import { formatDate, getForumCategories, getForumTopic, getForumTopics, linkify } from '../lib/api'

function categoryIcon(name) {
  const value = (name || '').toLowerCase()
  if (value.includes('help') || value.includes('script') || value.includes('block')) return Code2
  if (value.includes('bug')) return Bug
  if (value.includes('suggest')) return Lightbulb
  if (value.includes('show') || value.includes('tell')) return Palette
  if (value.includes('collab')) return Users
  return MessageCircle
}

export function Forums() {
  const { category, topicId } = useParams()
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState('')
  const [topics, setTopics] = useState([])
  const [topicsPage, setTopicsPage] = useState(1)
  const [topicsLoading, setTopicsLoading] = useState(false)
  const [hasMoreTopics, setHasMoreTopics] = useState(false)
  const [topic, setTopic] = useState(null)
  const [posts, setPosts] = useState([])
  const [postsPage, setPostsPage] = useState(1)
  const [postsLoading, setPostsLoading] = useState(false)
  const [hasMorePosts, setHasMorePosts] = useState(false)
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
      setPostsPage(1)
      setTopicsLoading(false)
      setPostsLoading(false)
      return () => { active = false }
    }

    if (!topicId) {
      setTopicsLoading(true)
      setTopic(null)
      setPosts([])
      setTopicsPage(1)
      setPostsPage(1)

      getForumTopics(category, 1, 20).then((response) => {
        if (!active) return
        const data = response.data
        const nextTopics = Array.isArray(data) ? data : data?.topics || []
        setTopics(nextTopics)
        setHasMoreTopics(nextTopics.length === 20)
        setTopicsPage(2)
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

      getForumTopic(category, topicId, 1, 20).then((response) => {
        if (!active) return
        const data = response.data || {}
        setTopic({ ...data, id: topicId })
        const nextPosts = Array.isArray(data.posts) ? data.posts : []
        setPosts(nextPosts)
        setHasMorePosts(Boolean(data.has_more))
        setPostsPage(2)
      }).catch((err) => {
        if (active) setPageError(err.response?.data?.error || err.message || 'Could not load this topic.')
      }).finally(() => {
        if (active) setPostsLoading(false)
      })
    }

    return () => { active = false }
  }, [category, topicId])

  async function loadMoreTopics() {
    if (topicsLoading || !hasMoreTopics) return
    setTopicsLoading(true)
    setPageError('')
    try {
      const response = await getForumTopics(category, topicsPage, 20)
      const data = response.data
      const nextTopics = Array.isArray(data) ? data : data?.topics || []
      setTopics((current) => current.concat(nextTopics))
      setHasMoreTopics(nextTopics.length === 20)
      setTopicsPage((current) => current + 1)
    } catch (err) {
      setPageError(err.response?.data?.error || err.message || 'Could not load more topics.')
    } finally {
      setTopicsLoading(false)
    }
  }

  async function loadMorePosts() {
    if (postsLoading || !hasMorePosts) return
    setPostsLoading(true)
    setPageError('')
    try {
      const response = await getForumTopic(category, topicId, postsPage, 20)
      const data = response.data || {}
      const nextPosts = Array.isArray(data.posts) ? data.posts : []
      setPosts((current) => current.concat(nextPosts))
      setHasMorePosts(Boolean(data.has_more))
      setPostsPage((current) => current + 1)
    } catch (err) {
      setPageError(err.response?.data?.error || err.message || 'Could not load more posts.')
    } finally {
      setPostsLoading(false)
    }
  }

  const currentCategory = categories.find((item) => String(item.id) === String(category))

  return (
    <section className="page">
      <div className="container">
        <div className="page-header forum-header">
          <div>
            <span className="eyebrow"><MessageCircle size={14} /> Scratch community</span>
            <h1 className="page-title">{topicId ? (topic?.title || 'Discussion') : category ? (currentCategory?.name || 'Forum topics') : 'Discussion forums'}</h1>
            <p className="page-description">{topicId ? 'Read the conversation and explore replies.' : category ? (currentCategory?.description || 'Browse conversations in this category.') : 'Browse community categories and discover conversations from Scratch.'}</p>
          </div>
          <a className="button button-secondary" href="https://scratch.mit.edu/discuss/" target="_blank" rel="noopener noreferrer">Official forums <ExternalLink size={15} /></a>
        </div>

        {category && (
          <div className="breadcrumbs">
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
            <div className="forum-grid">
              {categories.map((item, index) => {
                const Icon = categoryIcon(item.name)
                return (
                  <Link to={'/forums/' + item.id} className="forum-category-card" key={item.id || index}>
                    <span className={'forum-category-icon tone-' + (index % 5)}><Icon size={21} /></span>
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
              <div className="empty-state"><MessageSquare size={27} /><h2>No topics found</h2><p>There are no visible topics in this category right now.</p><Link to="/forums" className="button button-secondary"><ArrowLeft size={15} /> All categories</Link></div>
            ) : (
              <div className="topic-list">
                {topics.map((item, index) => (
                  <Link to={'/forums/' + category + '/' + item.id} className="topic-row" key={item.id || index}>
                    <span className="topic-icon"><MessageSquare size={18} /></span>
                    <div className="topic-copy"><h2>{item.title || 'Untitled topic'}</h2><p>Started by {item.author || 'unknown'} · {formatDate(item.date_created)}</p></div>
                    <span className="topic-count">{Number(item.post_count ?? item.postcount ?? 0).toLocaleString()}<small>posts</small></span>
                    <ArrowRight className="topic-arrow" size={17} />
                  </Link>
                ))}
              </div>
            )}
            {hasMoreTopics && topics.length > 0 && (
              <div className="load-more-wrap"><button className="button button-secondary" type="button" onClick={loadMoreTopics} disabled={topicsLoading}>{topicsLoading ? 'Loading…' : 'Load more topics'} <ArrowRight size={16} /></button></div>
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
              <div className="empty-state"><MessageSquare size={27} /><h2>No visible posts</h2><p>This topic has no posts available to display.</p></div>
            ) : (
              <div className="post-list">
                {posts.map((post, index) => {
                  const author = post.author || 'unknown'
                  return (
                    <article className="post-card" key={post.id || index}>
                      <div className="post-header">
                        <img
                          className="avatar"
                          src={'https://uploads.scratch.mit.edu/get_image/user/' + (post.author_id || author) + '_100x100.png'}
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
                      <div className="rich-text post-content" dangerouslySetInnerHTML={{ __html: linkify(post.content || '') }} />
                    </article>
                  )
                })}
              </div>
            )}
            {hasMorePosts && posts.length > 0 && (
              <div className="load-more-wrap"><button className="button button-secondary" type="button" onClick={loadMorePosts} disabled={postsLoading}>{postsLoading ? 'Loading…' : 'Load more replies'} <ArrowRight size={16} /></button></div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
