import axios from 'axios'

const API_BASE = '/api/proxy'

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add response logging in development
if (import.meta.env.DEV) {
  api.interceptors.response.use(
    (response) => response,
    (error) => {
      console.warn('API Error:', error.config?.method?.toUpperCase(), error.config?.url, error.message)
      return Promise.reject(error)
    },
  )
}

// --- Users ---
export const getUser = (username) => api.get(`/users/${encodeURIComponent(username)}`)
export const getUserProjects = (username, offset = 0) => api.get(`/users/${encodeURIComponent(username)}/projects?offset=${offset}&limit=40`)
export const getUserStudios = (username) => api.get(`/users/${encodeURIComponent(username)}/studios`)
export const getUserFavorites = (username) => api.get(`/users/${encodeURIComponent(username)}/favorites`)
export const getUserFollowing = (username) => api.get(`/users/${encodeURIComponent(username)}/following`)
export const getUserFollowers = (username) => api.get(`/users/${encodeURIComponent(username)}/followers`)

// --- Projects ---
export const getProject = (id) => api.get(`/projects/${id}`)
export const getProjectComments = (id, page = 1, limit = 20) => api.get(`/projects/${id}/comments?page=${page}&limit=${limit}`)
export const getProjectRemixes = (id, page = 1) => api.get(`/projects/${id}/remixes?page=${page}`)
export const getProjectStudios = (id) => api.get(`/projects/${id}/studios`)
export const exploreProjects = (mode = 'popular', limit = 40, offset = 0) =>
  api.get(`/explore/projects?mode=${mode}&limit=${limit}&offset=${offset}`)
export const searchProjects = (q, limit = 40, offset = 0) =>
  api.get(`/search/projects?q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}`)

// --- Studios ---
export const getStudio = (id) => api.get(`/studios/${id}`)
export const getStudioProjects = (id) => api.get(`/studios/${id}/projects`)

// --- Forums ---
export const getForums = () => api.get(`/forums/topics`)
export const getForumTopic = (id) => api.get(`/forums/topics/${id}`)

// --- Views (local backend) ---
export const incrementProjectView = (id) => fetch(`/api/views/${id}`, { method: 'POST' }).then((r) => r.json())

// Linkify: converts URLs and @username mentions to clickable links
export function linkify(text) {
  if (!text) return text

  const urlPattern = /(https?:\/\/[^\s<]+)/gi
  const mentionPattern = /@([a-zA-Z0-9_.-]+)/g

  let result = text.replace(urlPattern, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-scratch-orange underline hover:text-scratch-orange/80">${url}</a>`
  })

  result = result.replace(/(<a[^>]*>)([\s\S]*?)(<\/a>)|@([a-zA-Z0-9_.-]+)/g, (match, openTag, innerContent, closeTag, mention) => {
    if (openTag && innerContent && closeTag) {
      return match
    }
    if (mention) {
      return `<a href="/users/${mention}" class="text-scratch-orange underline hover:text-scratch-orange/80">@${mention}</a>`
    }
    return match
  })

  return result
}

export default api
