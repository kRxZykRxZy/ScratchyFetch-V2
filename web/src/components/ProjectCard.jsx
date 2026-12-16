import { Link } from 'react-router-dom'
import { Eye, Heart, User } from 'lucide-react'

export function ProjectCard({ project }) {
  const thumbnailUrl = `https://uploads.scratch.mit.edu/projects/thumbnails/${project.id}.png`
  const author = project.author?.username || 'unknown'
  const views = project.stats?.views || project.views || 0
  const loves = project.stats?.loves || project.loves || 0
  const favorites = project.stats?.favorites || project.favorites || 0

  const handleClick = (e) => {
    if (e.target.closest('.username-link')) return
    window.location.href = `/projects/${project.id}`
  }

  return (
    <article
      onClick={handleClick}
      className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow group cursor-pointer"
    >
      <div className="relative h-64 overflow-hidden">
        <img
          src={thumbnailUrl}
          alt={project.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
          onError={(e) => {
            e.target.src = 'https://cdn.scratch.mit.edu/assets/default_project_thumbnail.png'
          }}
        />
        <div className="absolute top-2 right-2 bg-black/60 backdrop-blur px-2 py-1 rounded text-white text-xs font-medium">
          <Eye className="w-3 h-3 mr-1 inline" /> {views}
        </div>
      </div>
      <div className="p-4">
        <div className="mb-2">
          <Link
            to={`/users/${author}`}
            className="username-link text-sm font-medium text-scratch-orange hover:underline"
          >
            {author}
          </Link>
        </div>
        <Link to={`/projects/${project.id}`} className="block">
          <h3 className="font-semibold text-gray-900 line-clamp-2 mb-2 group-hover:text-scratch-orange transition-colors">
            {project.title}
          </h3>
          <p className="text-sm text-gray-500 line-clamp-2 mb-3">
            {project.description || 'No description provided'}
          </p>
        </Link>
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-1">
            <Heart className="w-3 h-3 text-red-400" />
            <span>{loves}</span>
          </div>
          <div className="flex items-center gap-1">
            <Heart className="w-3 h-3 text-gray-400" />
            <span>{favorites}</span>
          </div>
          <div className="flex items-center gap-1">
            <Eye className="w-3 h-3" />
            <span>{views}</span>
          </div>
        </div>
      </div>
    </article>
  )
}
