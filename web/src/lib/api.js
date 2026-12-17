import axios from 'axios'

const API_BASE = '/api/proxy'

const api = axios.create({
  baseURL: API_BASE,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

if (import.meta.env.DEV) {
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      console.warn('ScratchyFetch API error:', error.config?.method?.toUpperCase(), error.config?.url, error.message)
      return Promise.reject(error)
    },
  )
}

// Users
export const getUser = (username) => api.get('/users/' + encodeURIComponent(username))
export const getUserProjects = (username, offset = 0) => api.get('/users/' + encodeURIComponent(username) + '/projects?offset=' + offset + '&limit=40')
export const getUserComments = (username, page = 1) => api.get('/users/' + encodeURIComponent(username) + '/comments?page=' + page)
export const getUserStudios = (username) => api.get('/users/' + encodeURIComponent(username) + '/studios')
export const getUserFavorites = (username) => api.get('/users/' + encodeURIComponent(username) + '/favorites')
export const getUserFollowing = (username) => api.get('/users/' + encodeURIComponent(username) + '/following')
export const getUserFollowers = (username) => api.get('/users/' + encodeURIComponent(username) + '/followers')

// Projects
export const getProject = (id) => api.get('/projects/' + encodeURIComponent(id))
// Scratch requires the project owner's username in this endpoint. The old
// /projects/:id/comments route returns 404.
export const getProjectComments = (id, username, offset = 0, limit = 40) => api.get(
  '/users/' + encodeURIComponent(username) + '/projects/' + encodeURIComponent(id) + '/comments?offset=' + offset + '&limit=' + limit,
)
export const getProjectRemixes = (id, page = 1) => api.get('/projects/' + encodeURIComponent(id) + '/remixes?page=' + page)
export const getProjectStudios = (id) => api.get('/projects/' + encodeURIComponent(id) + '/studios')
export const exploreProjects = (mode = 'popular', limit = 40, offset = 0) => api.get('/explore/projects?mode=' + encodeURIComponent(mode) + '&limit=' + limit + '&offset=' + offset)
export const searchProjects = (query, limit = 40, offset = 0) => api.get('/search/projects?q=' + encodeURIComponent(query) + '&limit=' + limit + '&offset=' + offset)

// Studios
export const getStudio = (id) => api.get('/studios/' + encodeURIComponent(id))
export const getStudioProjects = (id) => api.get('/studios/' + encodeURIComponent(id) + '/projects')

// Forums use the Go proxy's HTML scraper.
export const getForumCategories = () => api.get('/forums/')
export const getForumTopics = (category, page = 1) => api.get('/forums/' + encodeURIComponent(category) + '?page=' + page)
export const getForumTopic = (category, topicId, page = 1) => api.get('/forums/' + encodeURIComponent(category) + '/' + encodeURIComponent(topicId) + '?page=' + page)

// Local view counter.
export const incrementProjectView = (id) => fetch('/api/views/' + encodeURIComponent(id), { method: 'POST' }).then(async (response) => {
  if (!response.ok) throw new Error('View counter request failed')
  return response.json()
})

// Escape all upstream text before adding only the links generated here.
export function linkify(value) {
  if (value == null) return ''

  const escaped = String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])

  return escaped.replace(/(https?:\/\/[^\s<]+)|@([a-zA-Z0-9_.-]+)/g, (match, url, mention) => {
    if (url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + '</a>'
    }
    return '<a href="/users/' + encodeURIComponent(mention) + '">@' + mention + '</a>'
  })
}

export function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

export function formatCount(value) {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value) || 0)
}

export default api
