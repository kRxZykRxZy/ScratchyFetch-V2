import { useState, useEffect } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { MessageCircle, Clock, User, Flame, ArrowRight, ArrowLeft, MessageSquare, Star, AlertTriangle, Share2, Zap } from 'lucide-react'
import { linkify } from '../lib/api'

export function Forums() {
  const { category, topicId } = useParams()
  const navigate = useNavigate()
  const [view, setView] = useState('categories')
  const [categories, setCategories] = useState([])
  const [topics, setTopics] = useState([])
  const [posts, setPosts] = useState([])
  const [currentTopic, setCurrentTopic] = useState(null)
  const [loading, setLoading] = useState(false)
  const [topicLoading, setTopicLoading] = useState(false)
  const [hasMoreTopics, setHasMoreTopics] = useState(true)
  const [hasMorePosts, setHasMorePosts] = useState(true)
  const [currentCategory, setCurrentCategory] = useState(null)
  const [postPage, setPostPage] = useState(1)
  const [categoriesLoading, setCategoriesLoading] = useState(true)

  const isDark = document.documentElement.classList.contains('dark')

  // Icon mapping by category name keywords
  const getIconForCategory = (name) => {
    const lower = name.toLowerCase()
    if (lower.includes('help') || lower.includes('script')) return Flame
    if (lower.includes('block')) return Zap
    if (lower.includes('suggest')) return Star
    if (lower.includes('bug')) return AlertTriangle
    if (lower.includes('show') || lower.includes('tell')) return User
    if (lower.includes('collab')) return Share2
    return MessageCircle
  }

  const getColorForCategory = (name, index) => {
    const colors = [
      'bg-scratch-orange/10 text-scratch-orange border-scratch-orange/20',
      'bg-blue-500/10 text-blue-500 border-blue-500/20',
      'bg-purple-500/10 text-purple-500 border-purple-500/20',
      'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      'bg-red-500/10 text-red-500 border-red-500/20',
      'bg-green-500/10 text-green-500 border-green-500/20',
      'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
      'bg-pink-500/10 text-pink-500 border-pink-500/20',
    ]
    return colors[index % colors.length]
  }

  useEffect(() => {
    loadCategories()
  }, [])

  useEffect(() => {
    if (!category && !topicId) {
      setView('categories')
      setCurrentCategory(null)
      setCurrentTopic(null)
    } else if (category && !topicId) {
      setView('topics')
      setCurrentCategory(category)
      loadTopics()
    } else if (topicId) {
      setView('posts')
      loadTopic()
    }
  }, [category, topicId])

  const loadCategories = async () => {
    setCategoriesLoading(true)
    try {
      const res = await fetch('/api/proxy/forums/')
      const data = await res.json()
      const catArray = Array.isArray(data) ? data : []
      setCategories(catArray)
    } catch (e) {
      console.error(e)
    } finally {
      setCategoriesLoading(false)
    }
  }

  const loadTopics = async () => {
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch(`/api/proxy/forums/${currentCategory}?page=1&limit=20`)
      const data = await res.json()
      const newTopics = Array.isArray(data) ? data : data.topics || []
      setTopics(newTopics)
      setHasMoreTopics(newTopics.length >= 20)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const loadTopic = async () => {
    setTopicLoading(true)
    try {
      const res = await fetch(`/api/proxy/forums/${currentCategory}/${topicId}?page=1&limit=20`)
      const data = await res.json()
      if (data.title) {
        setCurrentTopic({ id: topicId, title: data.title, author: data.author || 'unknown', ...data })
        setPosts(data.posts || [])
        setHasMorePosts(data.has_more || false)
        setPostPage(2)
      }
    } catch (e) {
      console.error(e)
    } finally {
      setTopicLoading(false)
    }
  }

  const loadMoreTopics = () => {
    if (!loading && hasMoreTopics) {
      setLoading(true)
      fetch(`/api/proxy/forums/${currentCategory}?page=2&limit=20`)
        .then((res) => res.json())
        .then((data) => {
          const newTopics = Array.isArray(data) ? data : data.topics || []
          setTopics((prev) => [...prev, ...newTopics])
          setHasMoreTopics(newTopics.length >= 20)
        })
        .catch(console.error)
        .finally(() => setLoading(false))
    }
  }

  const loadMorePosts = () => {
    if (!topicLoading && hasMorePosts && postPage > 1) {
      setTopicLoading(true)
      fetch(`/api/proxy/forums/${currentCategory}/${topicId}?page=${postPage}&limit=20`)
        .then((res) => res.json())
        .then((data) => {
          setPosts((prev) => [...prev, ...(data.posts || [])])
          setHasMorePosts(data.has_more || false)
          setPostPage(postPage + 1)
        })
        .catch(console.error)
        .finally(() => setTopicLoading(false))
    }
  }

  const goBack = () => {
    if (view === 'posts') {
      navigate('/forums')
      setView('topics')
      setCurrentTopic(null)
      setPosts([])
      setPostPage(1)
    } else if (view === 'topics') {
      navigate('/forums')
      setView('categories')
      setCurrentCategory(null)
      setTopics([])
    }
  }

  const getCategoryIcon = (cat) => {
    const Icon = getIconForCategory(cat.name)
    return <Icon className="w-6 h-6" />
  }

  const getCategoryColor = (cat, index) => {
    return getColorForCategory(cat.name, index)
  }

  return (
    <div className={`min-h-screen ${isDark ? 'bg-slate-950 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <header className={`bg-white border-b ${isDark ? 'bg-slate-800 border-slate-700' : ''} sticky top-0 z-40`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button onClick={goBack} className={`flex items-center gap-2 text-scratch-orange hover:text-scratch-orange/80 ${isDark ? 'text-scratch-orange/90' : ''} hidden md:flex`}>
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="font-bold text-xl tracking-tight text-scratch-orange">S</span>
            <span className="font-bold text-xl tracking-tight text-gray-900 dark:text-white">ScratchyFetch</span>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <a href="https://scratch.mit.edu/discuss/" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-scratch-orange transition-colors">
              Official Scratch Forums →
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {view === 'categories' && (
          <section className="mb-12">
            <div className="mb-10">
              <h1 className="text-4xl font-bold mb-4">Discussion Forums</h1>
              <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl">
                Join the conversation with the Scratch community. Browse categories below to find topics that interest you.
              </p>
            </div>

            {categoriesLoading ? (
              <div className="flex justify-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange" />
              </div>
            ) : categories.length === 0 ? (
              <div className="text-center py-20">
                <p className="text-gray-500 dark:text-gray-400">No categories found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {categories.map((cat, index) => (
                  <div
                    key={cat.id}
                    onClick={() => {
                      navigate(`/forums/${cat.id}`)
                      setView('topics')
                      setCurrentCategory(cat.id)
                      setTopics([])
                    }}
                    className={`group cursor-pointer p-6 rounded-2xl border ${getCategoryColor(cat, index)} hover:border-scratch-orange/50 hover:shadow-xl transition-all ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}
                  >
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${getCategoryColor(cat, index).replace('/10', '/20')} group-hover:bg-scratch-orange group-hover:text-white transition-colors">
                      {getCategoryIcon(cat, index)}
                    </div>
                    <h3 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>{cat.name}</h3>
                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{cat.description || 'Forum category'}</p>
                    <div className="mt-6 flex items-center text-xs font-medium">
                      <ArrowRight className="w-3 h-3 mr-1 text-scratch-orange group-hover:text-scratch-red transition-colors" />
                      Browse topics
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {view === 'topics' && currentCategory && (
          <section>
            <div className="flex items-center justify-between mb-8">
              <div>
                <button onClick={goBack} className="flex items-center gap-2 text-sm font-medium text-scratch-orange hover:underline mb-4 hidden md:block">
                  <ArrowLeft className="w-3 h-3" />
                  Categories
                </button>
                <h1 className="text-3xl font-bold">
                  {categories.find((c) => c.id === currentCategory)?.name || currentCategory.charAt(0).toUpperCase() + currentCategory.slice(1)}
                </h1>
                <p className="text-gray-600 dark:text-gray-400">Forum topics</p>
              </div>
            </div>

            {loading && (
              <div className="flex justify-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange" />
              </div>
            )}

            {!loading && topics.length === 0 && (
              <div className="text-center py-20">
                <div className="w-16 h-16 bg-gray-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MessageCircle className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-xl font-bold mb-2">No topics found</h3>
                <p className="text-gray-500 dark:text-gray-400">No topics in this category yet.</p>
              </div>
            )}

            {!loading && topics.length > 0 && (
              <>
                <div className="divide-y divide-gray-100 dark:divide-slate-800">
                  {topics.map((topic) => (
                    <div
                      key={topic.id}
                      onClick={(e) => {
                        if (e.target.closest('a')) return
                        navigate(`/forums/${currentCategory}/${topic.id}`)
                        setView('posts')
                      }}
                      className="cursor-pointer p-6 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'} mb-1 group-hover:text-scratch-orange transition-colors`}>
                            {topic.title}
                          </h3>
                          <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 mb-2">
                            <span>
                              by{' '}
                              <span className="font-medium text-scratch-orange hover:underline cursor-pointer">{topic.author || 'unknown'}</span>
                            </span>
                            <span>•</span>
                            <span>{topic.postcount || 0} posts</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{topic.postcount || 0}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">posts</div>
                          <ArrowRight className="w-4 h-4 ml-2 text-scratch-orange group-hover:text-scratch-red transition-colors" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {hasMoreTopics && (
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={loadMoreTopics}
                      disabled={loading}
                      className={`px-8 py-3 border rounded-xl text-sm font-medium transition-all ${isDark ? 'border-slate-600 text-gray-300 hover:bg-slate-700 hover:text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-scratch-orange hover:border-scratch-orange'}`}
                    >
                      {loading ? <MessageSquare className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more topics
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {view === 'posts' && currentTopic && (
          <section>
            <div className="flex items-center justify-between mb-8">
              <div>
                <button
                  onClick={() => {
                    navigate(`/forums/${currentCategory}`)
                    setView('topics')
                  }}
                  className="flex items-center gap-2 text-sm font-medium text-scratch-orange hover:underline mb-4 hidden md:block"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Topics
                </button>
                <h1 className="text-3xl font-bold mb-2">{currentTopic.title}</h1>
                <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  <span>by</span>
                  <Link to={`/users/${currentTopic.author || 'unknown'}`} className="font-medium text-scratch-orange hover:underline">
                    {currentTopic.author || 'unknown'}
                  </Link>
                </div>
              </div>
            </div>

            {topicLoading && (
              <div className="flex justify-center py-20">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-scratch-orange" />
              </div>
            )}

            {!topicLoading && posts.length === 0 && (
              <div className="text-center py-20">
                <p className="text-gray-500 dark:text-gray-400">No posts in this topic.</p>
              </div>
            )}

            {!topicLoading && posts.length > 0 && (
              <div className="space-y-6">
                {posts.map((post) => (
                  <div key={post.id} className={`p-6 rounded-xl border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-start gap-4">
                      <img
                        src={`https://uploads.scratch.mit.edu/get_image/user/${post.author_id || post.author || ''}_100x100.png`}
                        alt={post.author || 'user'}
                        className="w-10 h-10 rounded-full object-cover"
                        onError={(e) => { e.target.src = 'https://scratch.mit.edu/settings/images/default-avatar.png' }}
                      />
                      <div className="flex-1">
                        <div className="flex items-baseline gap-2 mb-2">
                          <span className="font-medium text-scratch-orange">{post.author || 'Unknown'}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">{new Date(post.date_created || 0).toLocaleDateString()}</span>
                        </div>
                        <div className={`text-sm leading-relaxed whitespace-pre-line break-words overflow-wrap-anywhere ${isDark ? 'text-gray-300' : 'text-gray-700'}`} dangerouslySetInnerHTML={{ __html: linkify(post.content || '') }} />
                      </div>
                    </div>
                  </div>
                ))}
                {hasMorePosts && (
                  <div className="mt-8 flex justify-center">
                    <button
                      onClick={loadMorePosts}
                      disabled={topicLoading}
                      className={`px-8 py-3 border rounded-xl text-sm font-medium transition-all ${isDark ? 'border-slate-600 text-gray-300 hover:bg-slate-700 hover:text-white' : 'border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-scratch-orange hover:border-scratch-orange'}`}
                    >
                      {topicLoading ? <MessageSquare className="w-4 h-4 mr-2 animate-spin" /> : ''} Load more posts
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}
