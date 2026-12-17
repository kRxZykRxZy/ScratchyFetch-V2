import { useCallback, useEffect, useState } from 'react'
import { getProject } from '../lib/api'

export function useProject(id) {
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    if (!id) {
      setProject(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await getProject(id)
      setProject(response.data)
      return response.data
    } catch (err) {
      setError(err)
      setProject(null)
      throw err
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true

    async function load() {
      if (!id) {
        setProject(null)
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const response = await getProject(id)
        if (active) setProject(response.data)
      } catch (err) {
        if (active) {
          setError(err)
          setProject(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    return () => { active = false }
  }, [id])

  return { project, loading, error, refetch }
}
