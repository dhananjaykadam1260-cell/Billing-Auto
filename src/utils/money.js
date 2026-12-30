/**
 * Exact integer-paise money utilities to prevent floating-point precision issues.
 * All intermediate arithmetic runs in paise (1 INR = 100 paise).
 */

export function toPaise(amount) {
  if (amount === '' || amount === null || amount === undefined) return 0
  const num = Number(amount)
  if (!Number.isFinite(num)) return 0
  return Math.round(num * 100)
}

export function fromPaise(paise) {
  if (!Number.isFinite(paise)) return 0
  return Math.round(paise) / 100
}

export function roundMoney(amount) {
  return fromPaise(toPaise(amount))
}

export function addMoney(...amounts) {
  return fromPaise(amounts.reduce((sum, a) => sum + toPaise(a), 0))
}

export function subtractMoney(a, b) {
  return fromPaise(toPaise(a) - toPaise(b))
}

export function multiplyMoney(amount, quantity) {
  const qty = Number(quantity)
  if (!Number.isFinite(qty)) return 0
  return fromPaise(Math.round(toPaise(amount) * qty))
}

export function percentOfPaise(basePaise, percent) {
  const pct = Number(percent)
  if (!Number.isFinite(pct) || pct === 0 || basePaise === 0) return 0
  return Math.round((basePaise * pct) / 100)
}

export function formatINR(amount, { showDecimals = false, withSymbol = true } = {}) {
  const num = roundMoney(amount)
  const isNegative = num < 0
  const absVal = Math.abs(num)
  const hasFraction = Math.round(absVal * 100) % 100 !== 0
  const fractionDigits = showDecimals || hasFraction ? 2 : 0

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2,
  }).format(absVal)

  return `${isNegative ? '-' : ''}${withSymbol ? '₹' : ''}${formatted}`
}

export function formatINRExact(amount) {
  return formatINR(amount, { showDecimals: true, withSymbol: true })
}

export function derivePaymentStatus(total, paid) {
  const totalPaise = toPaise(total)
  const paidPaise = toPaise(paid)
  if (totalPaise <= 0 || paidPaise >= totalPaise) return 'Paid'
  if (paidPaise > 0) return 'Partial'
  return 'Unpaid'
}

export function calculateInvoiceTotals({
  items = [],
  discountType = 'amount',
  discountValue = 0,
  isGst = true,
  taxMode = 'cgst_sgst',
  paidAmount = 0,
}) {
  let productsSubtotalPaise = 0
  let labourSubtotalPaise = 0

  const computedItems = items.map((item) => {
    const qty = Number(item.quantity) || 0
    const ratePaise = toPaise(item.rate)
    const lineAmountPaise = Math.round(ratePaise * qty)
    const gstRate = isGst ? Number(item.gstRate) || 0 : 0

    if (item.type === 'service') {
      labourSubtotalPaise += lineAmountPaise
    } else {
      productsSubtotalPaise += lineAmountPaise
    }

    return {
      ...item,
      quantity: qty,
      rate: fromPaise(ratePaise),
      gstRate,
      amountPaise: lineAmountPaise,
      amount: fromPaise(lineAmountPaise),
    }
  })

  const subtotalPaise = productsSubtotalPaise + labourSubtotalPaise

  let discountPaise = 0
  if (discountType === 'percent') {
    const clampedPct = Math.max(0, Math.min(100, Number(discountValue) || 0))
    discountPaise = percentOfPaise(subtotalPaise, clampedPct)
  } else {
    discountPaise = Math.max(0, Math.min(subtotalPaise, toPaise(discountValue)))
  }

  const taxableSubtotalPaise = Math.max(0, subtotalPaise - discountPaise)

  let totalTaxPaise = 0
  let cgstPaise = 0
  let sgstPaise = 0
  let igstPaise = 0

  const itemsWithTax = computedItems.map((item) => {
    const itemDiscountPaise =
      subtotalPaise > 0
        ? Math.round((discountPaise * item.amountPaise) / subtotalPaise)
        : 0
    const itemTaxablePaise = Math.max(0, item.amountPaise - itemDiscountPaise)
    const itemTaxPaise = isGst ? percentOfPaise(itemTaxablePaise, item.gstRate) : 0

    let itemCgstPaise = 0
    let itemSgstPaise = 0
    let itemIgstPaise = 0

    if (isGst && itemTaxPaise > 0) {
      if (taxMode === 'igst') {
        itemIgstPaise = itemTaxPaise
      } else {
        itemCgstPaise = Math.floor(itemTaxPaise / 2)
        itemSgstPaise = itemTaxPaise - itemCgstPaise
      }
    }

    totalTaxPaise += itemTaxPaise
    cgstPaise += itemCgstPaise
    sgstPaise += itemSgstPaise
    igstPaise += itemIgstPaise

    return {
      ...item,
      taxableAmount: fromPaise(itemTaxablePaise),
      taxAmount: fromPaise(itemTaxPaise),
      cgstAmount: fromPaise(itemCgstPaise),
      sgstAmount: fromPaise(itemSgstPaise),
      igstAmount: fromPaise(itemIgstPaise),
      totalWithTax: fromPaise(itemTaxablePaise + itemTaxPaise),
    }
  })

  const grandTotalPaise = taxableSubtotalPaise + totalTaxPaise
  const paidPaise = Math.max(0, Math.min(grandTotalPaise, toPaise(paidAmount)))
  const duePaise = Math.max(0, grandTotalPaise - paidPaise)

  return {
    items: itemsWithTax,
    productsSubtotal: fromPaise(productsSubtotalPaise),
    labourSubtotal: fromPaise(labourSubtotalPaise),
    subtotal: fromPaise(subtotalPaise),
    discountAmount: fromPaise(discountPaise),
    taxableAmount: fromPaise(taxableSubtotalPaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    totalTax: fromPaise(totalTaxPaise),
    grandTotal: fromPaise(grandTotalPaise),
    paidAmount: fromPaise(paidPaise),
    dueAmount: fromPaise(duePaise),
    paymentStatus: derivePaymentStatus(fromPaise(grandTotalPaise), fromPaise(paidPaise)),
  }
}

export function calculatePurchaseTotals({
  items = [],
  isGst = true,
  taxMode = 'cgst_sgst',
  paidAmount = 0,
}) {
  let subtotalPaise = 0
  let totalTaxPaise = 0
  let cgstPaise = 0
  let sgstPaise = 0
  let igstPaise = 0

  const computedItems = items.map((item) => {
    const qty = Number(item.quantity) || 0
    const ratePaise = toPaise(item.rate)
    const taxablePaise = Math.round(ratePaise * qty)
    const gstRate = isGst ? Number(item.gstRate) || 0 : 0
    const taxPaise = isGst ? percentOfPaise(taxablePaise, gstRate) : 0

    let itemCgst = 0
    let itemSgst = 0
    let itemIgst = 0
    if (isGst && taxPaise > 0) {
      if (taxMode === 'igst') {
        itemIgst = taxPaise
      } else {
        itemCgst = Math.floor(taxPaise / 2)
        itemSgst = taxPaise - itemCgst
      }
    }

    subtotalPaise += taxablePaise
    totalTaxPaise += taxPaise
    cgstPaise += itemCgst
    sgstPaise += itemSgst
    igstPaise += itemIgst

    return {
      ...item,
      quantity: qty,
      rate: fromPaise(ratePaise),
      gstRate,
      taxableAmount: fromPaise(taxablePaise),
      taxAmount: fromPaise(taxPaise),
      cgstAmount: fromPaise(itemCgst),
      sgstAmount: fromPaise(itemSgst),
      igstAmount: fromPaise(itemIgst),
      totalAmount: fromPaise(taxablePaise + taxPaise),
    }
  })

  const grandTotalPaise = subtotalPaise + totalTaxPaise
  const paidPaise = Math.max(0, Math.min(grandTotalPaise, toPaise(paidAmount)))
  const duePaise = Math.max(0, grandTotalPaise - paidPaise)

  return {
    items: computedItems,
    subtotal: fromPaise(subtotalPaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    totalTax: fromPaise(totalTaxPaise),
    grandTotal: fromPaise(grandTotalPaise),
    paidAmount: fromPaise(paidPaise),
    dueAmount: fromPaise(duePaise),
    paymentStatus: derivePaymentStatus(fromPaise(grandTotalPaise), fromPaise(paidPaise)),
  }
}
