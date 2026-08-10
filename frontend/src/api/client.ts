const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

/** Validation errors keyed by field name, as DRF returns them. */
export type FieldErrors = Record<string, string[]>

/**
 * An error the API reported, with its field-level detail preserved.
 *
 * The API is the source of truth for what is valid, so its messages are shown
 * verbatim rather than being reworded client-side — they name the specific
 * conflict ("Casey Cook is a cook, but this shift needs a server"), which is
 * more useful than anything the UI could reconstruct.
 */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors

  constructor(status: number, fieldErrors: FieldErrors, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }

  /** Messages not tied to a specific input, for display as a banner. */
  get generalErrors(): string[] {
    return [...(this.fieldErrors.non_field_errors ?? []), ...(this.fieldErrors.detail ?? [])]
  }

  errorsFor(field: string): string[] {
    return this.fieldErrors[field] ?? []
  }
}

function toFieldErrors(body: unknown): FieldErrors {
  if (typeof body !== 'object' || body === null) return {}

  return Object.fromEntries(
    Object.entries(body as Record<string, unknown>).map(([field, value]) => [
      field,
      // DRF returns a list per field, except `detail`, which is a bare string.
      Array.isArray(value) ? value.map(String) : [String(value)],
    ]),
  )
}

async function parseError(response: Response): Promise<ApiError> {
  let body: unknown = null

  try {
    body = await response.json()
  } catch {
    // A non-JSON body (a proxy error page, say) leaves fieldErrors empty and
    // falls back to the status-based message below.
  }

  const fieldErrors = toFieldErrors(body)
  const [firstMessage] = Object.values(fieldErrors).flat()

  return new ApiError(
    response.status,
    fieldErrors,
    firstMessage ?? `Request failed (${response.status}).`,
  )
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    // fetch only rejects on network-level failures, which nearly always means
    // the backend is not running — worth saying so explicitly.
    throw new ApiError(0, {}, 'Could not reach the server. Is the backend running?')
  }

  if (!response.ok) throw await parseError(response)

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
