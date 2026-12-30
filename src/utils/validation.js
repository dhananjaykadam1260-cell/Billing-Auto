/**
 * Reusable validation helpers.
 */

export function isValidMobile(value) {
  if (!value) return false
  return /^[6-9]\d{9}$/.test(String(value).trim())
}

export function isValidEmail(value) {
  if (!value) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())
}

export function isValidGSTIN(value) {
  if (!value) return true
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
    String(value).trim().toUpperCase()
  )
}

export function isPositiveNumber(value) {
  const num = Number(value)
  return Number.isFinite(num) && num > 0
}

export function isNonNegativeNumber(value) {
  if (value === '' || value === null || value === undefined) return false
  const num = Number(value)
  return Number.isFinite(num) && num >= 0
}
