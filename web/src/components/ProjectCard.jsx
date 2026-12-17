import { Link } from 'react-router-dom'
import { Eye, Heart, Bookmark } from 'lucide-react'

const FALLBACK_THUMBNAIL = 'https://cdn.scratch.mit.edu/assets/default_project_thumbnail.png'

function formatCount(value) {
  const number = Number(value) || 0
  return new Intl.NumberFormat(undefined, { notation: number >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(number)
}

export function ProjectCard({ project }) {
  const author = typeof project.author === 'string'
    ? project.author
    : project.author?.username || project.author_username || project.username || 'unknown'
  const views = project.stats?.views ?? project.views ?? 0
  const loves = project.stats?.loves ?? project.loves ?? 0
  const favorites = project.stats?.favorites ?? project.stats?.favourites ?? project.favorites ?? project.favourites ?? 0
  const thumbnailUrl = 'https://uploads.scratch.mit.edu/projects/thumbnails/' + project.id + '.png'

  return (
    <article className="project-card">
      <Link to={'/projects/' + project.id} className="project-media" aria-label={'Open ' + (project.title || 'Scratch project')}>
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.onerror = null
            event.currentTarget.src = FALLBACK_THUMBNAIL
          }}
        />
        <span className="project-views"><Eye size={13} /> {formatCount(views)}</span>
        <span className="project-open">Open project <span aria-hidden="true">↗</span></span>
      </Link>
      <div className="project-card-body">
        <Link to={'/users/' + encodeURIComponent(author)} className="project-author">{author}</Link>
        <Link to={'/projects/' + project.id} className="project-title-link">
          <h3>{project.title || 'Untitled project'}</h3>
        </Link>
        <p className="project-description">{project.description || 'No description provided.'}</p>
        <div className="project-card-footer">
          <span><Heart size={14} /> {formatCount(loves)}</span>
          <span><Bookmark size={14} /> {formatCount(favorites)}</span>
          <span><Eye size={14} /> {formatCount(views)}</span>
        </div>
      </div>
    </article>
  )
}
