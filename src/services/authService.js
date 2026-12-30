
import { apiClient, TOKEN_KEY } from './apiClient'

const SESSION_KEY = 'billing_auto_session'

export const authService = {
  getSession() {
    try {
      const token = sessionStorage.getItem(TOKEN_KEY)
      const raw = sessionStorage.getItem(SESSION_KEY)

      if (!token || !raw) return null

      return JSON.parse(raw)
    } catch {
      sessionStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(SESSION_KEY)
      return null
    }
  },

  async login(username, password) {
    const response = await apiClient.post('/api/auth/login', {
      username: String(username || '').trim(),
      password: String(password || ''),
    })

    if (!response?.token || !response?.username) {
      throw new Error('Invalid login response from server.')
    }

    const session = {
      user: {
        username: response.username,
        name: 'Admin',
        role: 'Administrator',
      },
      loggedInAt: new Date().toISOString(),
      mode: 'backend',
    }

    sessionStorage.setItem(TOKEN_KEY, response.token)
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))

    return session
  },

  logout() {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(SESSION_KEY)
  },
}
