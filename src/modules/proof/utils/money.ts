const nairaFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  currencyDisplay: 'symbol',
  minimumFractionDigits: 2,
})

export function formatNaira(kobo: number): string {
  return nairaFormatter.format(kobo / 100).replace('NGN', '₦')
}

export function nairaToKobo(value: string): number {
  const parsed = Number(value.replace(/[₦,\s]/g, ''))
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0
}

export function receiptTotalKobo(
  items: ReadonlyArray<{ quantity: number; unitPriceKobo: number }>,
  discountKobo: number,
): number {
  const subtotal = items.reduce((total, item) => total + item.quantity * item.unitPriceKobo, 0)
  return Math.max(0, subtotal - discountKobo)
}
