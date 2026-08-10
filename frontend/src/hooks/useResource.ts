import { useCallback, useEffect, useRef, useState } from 'react'

import { ApiError } from '../api/client'

interface Resource<T> {
  data: T
  isLoading: boolean
  /** Set when a load failed; mutation errors are surfaced by the caller. */
  loadError: string | null
  reload: () => Promise<void>
}

/**
 * Loads a collection once and exposes a way to reload it.
 *
 * Mutations reload rather than patching local state: the server applies rules
 * the client does not model (whether an assignment is allowed depends on the
 * whole schedule), so re-reading is the honest way to stay in sync. At one
 * restaurant's data volume the extra request costs nothing.
 */
export function useResource<T>(fetcher: () => Promise<T>, initial: T): Resource<T> {
  const [data, setData] = useState<T>(initial)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Reloads are triggered from several mutation handlers at once. Tracking the
  // most recent one keeps a slow earlier response from overwriting a newer one.
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latestRequest.current

    try {
      const result = await fetcher()
      if (request !== latestRequest.current) return

      setData(result)
      setLoadError(null)
    } catch (error) {
      if (request !== latestRequest.current) return

      setLoadError(error instanceof ApiError ? error.message : 'Something went wrong.')
    } finally {
      if (request === latestRequest.current) setIsLoading(false)
    }
  }, [fetcher])

  useEffect(() => {
    // Fetching on mount is what this effect is for, and reload() only sets
    // state once its await resolves — nothing is set during the render pass.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload()
  }, [reload])

  return { data, isLoading, loadError, reload }
}
