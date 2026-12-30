/**
 * Date utilities — ISO YYYY-MM-DD stored internally, DD-MM-YYYY displayed in UI.
 */

export function getTodayISO() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getDaysAgoISO(daysAgo) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function getCurrentMonthISO() {
  return getTodayISO().slice(0, 7)
}

export function formatDateDDMMYYYY(isoDate) {
  if (!isoDate) return '-'
  const str = String(isoDate).slice(0, 10)
  const parts = str.split('-')
  if (parts.length !== 3) return str
  const [y, m, d] = parts
  return `${d}-${m}-${y}`
}

export function formatMonthYear(monthKey, language = 'en') {
  if (!monthKey) return '-'
  const [year, month] = String(monthKey).split('-')
  const enMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const mrMonths = ['जाने', 'फेब्रु', 'मार्च', 'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें']
  const idx = Number(month) - 1
  if (!year || idx < 0 || idx > 11) return monthKey
  return `${language === 'mr' ? mrMonths[idx] : enMonths[idx]} ${year}`
}

export function isDateInRange(isoDate, fromDate, toDate) {
  if (!isoDate) return false
  const target = String(isoDate).slice(0, 10)
  if (fromDate && target < fromDate) return false
  if (toDate && target > toDate) return false
  return true
}
