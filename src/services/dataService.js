/**
 * Utility ID generator for client-side temporary form row keys.
 * All persisted business records use backend API services via apiClient.js.
 */
export function createId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}
