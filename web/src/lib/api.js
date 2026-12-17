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

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function safeURL(value) {
  const candidate = String(value || '').trim().replace(/^&amp;/i, '&')
  if (!candidate || /[\u0000-\u001f]/.test(candidate)) return ''
  try {
    const parsed = new URL(candidate, 'https://scratch.mit.edu')
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? escapeHTML(candidate) : ''
  } catch {
    return ''
  }
}

// Converts Scratch/DjangoBB-style BBCode to a deliberately small, safe HTML
// subset. Unknown tags remain visible as text instead of being interpreted.
export function renderBBCode(value) {
  if (value == null) return ''
  let html = escapeHTML(value).replace(/\r\n?/g, '\n')

  html = html.replace(/\[code\]([\s\S]*?)\[\/code\]/gi, (_, code) =>
    '<pre class="bbcode-code"><code>' + code + '</code></pre>',
  )
  html = html.replace(/\[quote(?:=([^\]]*))?\]([\s\S]*?)\[\/quote\]/gi, (_, author, quote) =>
    '<blockquote class="bbcode-quote">' + (author ? '<cite>' + author + '</cite>' : '') + quote + '</blockquote>',
  )

  const pairedTags = [
    ['b', 'strong'], ['i', 'em'], ['u', 'u'], ['s', 's'],
    ['strike', 's'], ['sub', 'sub'], ['sup', 'sup'],
    ['center', 'div class="bbcode-center"'], ['left', 'div class="bbcode-left"'],
    ['right', 'div class="bbcode-right"'],
  ]
  for (const [tag, output] of pairedTags) {
    const opening = output.startsWith('div ') ? '<' + output + '>' : '<' + output + '>'
    const closing = output.startsWith('div ') ? '</div>' : '</' + output + '>'
    const expression = new RegExp('\\[' + tag + '\\]([\\s\\S]*?)\\[\\/' + tag + '\\]', 'gi')
    html = html.replace(expression, (_, content) => opening + content + closing)
  }

  html = html.replace(/\[color=([^\]]+)\]([\s\S]*?)\[\/color\]/gi, (_, color, content) => {
    const safeColor = /^#[0-9a-f]{3,8}$/i.test(color) || /^[a-z]{3,20}$/i.test(color)
      ? color
      : ''
    return safeColor ? '<span style="color:' + safeColor + '">' + content + '</span>' : content
  })
  html = html.replace(/\[size=(\d{1,2})\]([\s\S]*?)\[\/size\]/gi, (_, size, content) => {
    const pixels = Math.max(8, Math.min(32, Number(size) * 2))
    return '<span style="font-size:' + pixels + 'px">' + content + '</span>'
  })

  html = html.replace(/\[url=([^\]]+)\]([\s\S]*?)\[\/url\]/gi, (_, href, label) => {
    const safe = safeURL(href)
    return safe ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : label
  })
  html = html.replace(/\[url\]([\s\S]*?)\[\/url\]/gi, (_, raw) => {
    const href = raw.replace(/<[^>]*>/g, '').trim()
    const safe = safeURL(href)
    return safe ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + raw + '</a>' : raw
  })
  html = html.replace(/\[img\]([\s\S]*?)\[\/img\]/gi, (_, raw) => {
    const safe = safeURL(raw.replace(/<[^>]*>/g, '').trim())
    return safe ? '<img class="bbcode-image" src="' + safe + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : ''
  })

  html = html.replace(/\[list\]([\s\S]*?)\[\/list\]/gi, (_, items) => {
    const listItems = items.split(/\[\*\]/i).map((item) => item.trim()).filter(Boolean)
    return '<ul>' + listItems.map((item) => '<li>' + item + '</li>').join('') + '</ul>'
  })
  html = html.replace(/\[list=1\]([\s\S]*?)\[\/list\]/gi, (_, items) => {
    const listItems = items.split(/\[\*\]/i).map((item) => item.trim()).filter(Boolean)
    return '<ol>' + listItems.map((item) => '<li>' + item + '</li>').join('') + '</ol>'
  })
  html = html.replace(/\[\*\]/g, '<br>• ')
  html = html.replace(/\[hr\]/gi, '<hr>')
  html = html.replace(/\n/g, '<br>')
  html = html.replace(/(https?:\/\/[^\s<]+)|@([a-zA-Z0-9_.-]+)/g, (match, url, mention) => {
    if (url) {
      const safe = safeURL(url)
      return safe ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + url + '</a>' : match
    }
    return '<a href="/users/' + encodeURIComponent(mention) + '">@' + mention + '</a>'
  })
  return html
}

// Escape upstream text before adding only generated links.
export function linkify(value) {
  if (value == null) return ''
  const escaped = escapeHTML(value)
  return escaped.replace(/(https?:\/\/[^\s<]+)|@([a-zA-Z0-9_.-]+)/g, (match, url, mention) => {
    if (url) {
      const safe = safeURL(url)
      return safe ? '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + url + '</a>' : match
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
