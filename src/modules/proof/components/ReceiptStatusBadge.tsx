import { RECEIPT_STATUSES, SYNC_STATES } from '../../../config/constants'
import { t } from '../../../content'
import type { ReceiptStatus, SyncState } from '../db/types'

type ReceiptStatusBadgeProps = { status: ReceiptStatus; syncState: SyncState }

export function ReceiptStatusBadge({ status, syncState }: ReceiptStatusBadgeProps) {
  const isVoided = status === RECEIPT_STATUSES[1]
  const label = isVoided
    ? t('common.status.voided')
    : syncState === SYNC_STATES[1]
      ? t('common.status.synced')
      : syncState === SYNC_STATES[2]
        ? t('common.status.syncFailed')
        : t('common.status.pendingSync')
  const statusClass = isVoided ? RECEIPT_STATUSES[1] : syncState
  return <span className={`receipt-status status-${statusClass}`}>{label}</span>
}
