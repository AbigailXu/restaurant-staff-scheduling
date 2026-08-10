import { useState } from 'react'

import { ApiError } from '../api/client'

export function asApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError(0, {}, 'Something went wrong.')
}

export function asErrorMessage(error: unknown): string {
  return asApiError(error).message
}

export function useMutation<E>(normaliseError: (error: unknown) => E) {
  const [error, setError] = useState<E | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function run(action: () => Promise<void>): Promise<boolean> {
    setIsPending(true)
    setError(null)

    try {
      await action()
      return true
    } catch (caught) {
      setError(normaliseError(caught))
      return false
    } finally {
      setIsPending(false)
    }
  }

  return { error, isPending, run }
}
