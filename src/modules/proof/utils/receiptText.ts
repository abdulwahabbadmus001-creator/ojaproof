import { ROUTES } from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import type { BusinessProfile, Receipt } from '../db/types'
import { formatNaira, receiptTotalKobo } from './money'

export function buildReceiptText(receipt: Receipt, business: BusinessProfile): string {
  const total = receiptTotalKobo(receipt.items, receipt.discountKobo)
  const dateStr = new Date(receipt.issuedAt).toLocaleString('en-NG')
  const typeLabel = t(`receipt.recordTypes.${receipt.recordType}`)
  const lines = [
    business.name || t('receipt.textShare.defaultHeader'),
    receipt.number
      ? t('receipt.textShare.receiptLine', { number: receipt.number })
      : t('receipt.textShare.receiptPending'),
    t('receipt.textShare.dateLine', { date: dateStr }),
    t('receipt.textShare.typeLine', { type: typeLabel }),
    t('receipt.textShare.customerLine', { customer: receipt.customerName }),
    '',
    ...receipt.items.map((item) => {
      const serial = item.serialNumber
        ? t('receipt.textShare.serialPart', { serial: item.serialNumber })
        : ''
      return `${item.description}${serial} × ${item.quantity} — ${formatNaira(item.quantity * item.unitPriceKobo)}`
    }),
    '',
    t('receipt.textShare.totalLine', { amount: formatNaira(total) }),
    t('receipt.textShare.paidLine', { amount: formatNaira(receipt.amountPaidKobo) }),
    t('receipt.textShare.balanceLine', {
      amount: formatNaira(Math.max(0, total - receipt.amountPaidKobo)),
    }),
  ]
  if (receipt.publicCode) {
    const baseUrl = env.publicBaseUrl || window.location.origin
    lines.push(
      '',
      t('receipt.textShare.verifyLine', {
        url: `${baseUrl}${ROUTES.verifyCode(receipt.publicCode)}`,
      }),
    )
  }
  if (receipt.notes) {
    lines.push('', t('receipt.textShare.notesLine', { notes: receipt.notes }))
  }
  return lines.join('\n')
}
