import { useState, useEffect } from 'react'
import { getProject } from '../lib/api'

export function useProject(id) {
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!id) return

    let cancelled = false

    const load = async () => {
      setLoading(true)
      try {
        const response = await getProject(id)
        if (!cancelled) {
          setProject(response.data)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err)
          setProject(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [id])

  const refetch = () => {
    setLoading(true)
    getProject(id)
      .then((response) => {
        setProject(response.data)
        setLoading(false)
      })
      .catch((err) => {
        setError(err)
        setLoading(false)
      })
  }

  return { project, loading, error, refetch }
}
