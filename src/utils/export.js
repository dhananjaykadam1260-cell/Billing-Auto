/**
 * Export and print helpers.
 */

export function exportToCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    if (val === null || val === undefined) return ''
    const str = String(val)
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ]

  // UTF-8 BOM ensures Excel handles ₹ and Marathi Devanagari properly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function triggerPrint({ thermal = false, modal = false } = {}) {
  if (thermal) document.body.classList.add('print-thermal')
  if (modal) document.body.classList.add('printing-modal')

  const cleanup = () => {
    document.body.classList.remove('print-thermal')
    document.body.classList.remove('printing-modal')
    window.removeEventListener('afterprint', cleanup)
  }

  window.addEventListener('afterprint', cleanup)
  setTimeout(() => {
    window.print()
    setTimeout(cleanup, 1200)
  }, 80)
}
