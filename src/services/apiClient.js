
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'

export const TOKEN_KEY = 'billing_auto_token'
export const USE_REMOTE_API = true

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const token = sessionStorage.getItem(TOKEN_KEY)

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    let message = `Request failed (${response.status})`

    try {
      const errorData = await response.json()
      message = errorData.message || errorData.error || message
    } catch {
      // Response did not contain JSON.
    }

    throw new Error(message)
  }

  if (response.status === 204) return null

  return response.json()
}

export const apiClient = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
}
