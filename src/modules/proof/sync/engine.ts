import {
  ApiError,
  isSessionAuthenticated,
  logReceiptDeliveryRemote,
  syncReceiptsBatch,
  voidReceiptRemote,
} from '../../../api/client'
import {
  APP_EVENTS,
  DELIVERY_CHANNELS,
  SYNC_ACTION_TYPES,
  SYNC_STATES,
  type DeliveryChannel,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { db } from '../db/database'
import {
  getReadySyncQueue,
  getReceiptCountPending,
  markQueueItemNetworkFailed,
  markReceiptSyncRejected,
  removeSyncQueueItem,
  updateReceiptSyncById,
} from '../db/repository'
import type { Receipt, SyncQueueItem } from '../db/types'

let running: Promise<void> | null = null
let retryTimer: number | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isDeliveryChannel(value: unknown): value is DeliveryChannel {
  return (
    typeof value === 'string' &&
    (DELIVERY_CHANNELS as readonly string[]).includes(value)
  )
}

async function processReceiptCreateBatch(items: SyncQueueItem[]): Promise<void> {
  if (items.length === 0) return

  const resolvedPairs: Array<{ queueItem: SyncQueueItem; receipt: Receipt }> = []

  for (const queueItem of items) {
    const receipt = queueItem.receiptId
      ? await db.receipts.get(queueItem.receiptId)
      : await db.receipts.where('localRef').equals(queueItem.localRef).first()

    if (!receipt) {
      await removeSyncQueueItem(queueItem.id)
      continue
    }
    if (receipt.syncState === SYNC_STATES[1] && receipt.number && receipt.publicCode) {
      await removeSyncQueueItem(queueItem.id)
      continue
    }
    resolvedPairs.push({ queueItem, receipt })
  }

  if (resolvedPairs.length === 0) return

  const batchPairs = resolvedPairs.slice(0, env.syncBatchSize)
  const batchReceipts = batchPairs.map((pair) => pair.receipt)

  try {
    const results = await syncReceiptsBatch(batchReceipts)
    const resultById = new Map(
      results
        .filter((item): item is typeof item & { id: string } => typeof item.id === 'string')
        .map((item) => [item.id, item]),
    )

    for (const { queueItem, receipt } of batchPairs) {
      const result = resultById.get(receipt.id)
      if (!result) {
        await markQueueItemNetworkFailed(queueItem.id, t('errors.sync.rejectedDefault'))
        continue
      }

      if (
        (result.status === 'created' || result.status === 'existing') &&
        result.number &&
        result.publicCode
      ) {
        await updateReceiptSyncById(receipt.id, {
          number: result.number,
          publicCode: result.publicCode,
        })
      } else {
        await markReceiptSyncRejected(
          receipt.id,
          result.error || t('errors.sync.rejectedDefault'),
        )
      }
    }
  } catch (error) {
    if (error instanceof ApiError && !error.isNetworkError && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429) {
      for (const { receipt } of batchPairs) {
        await markReceiptSyncRejected(receipt.id, error.message)
      }
      return
    }
    const message = error instanceof Error ? error.message : t('errors.api.networkError')
    for (const { queueItem } of batchPairs) {
      await markQueueItemNetworkFailed(queueItem.id, message)
    }
  }
}

async function processQueuedActions(items: SyncQueueItem[]): Promise<void> {
  for (const item of items) {
    if (!item.receiptId) {
      await removeSyncQueueItem(item.id)
      continue
    }
    const receipt = await db.receipts.get(item.receiptId)
    if (!receipt) {
      await removeSyncQueueItem(item.id)
      continue
    }
    if (receipt.syncState !== SYNC_STATES[1]) {
      // Wait until the parent receipt has finished syncing
      continue
    }

    try {
      let parsedPayload: unknown = null
      if (item.payload) {
        try {
          parsedPayload = JSON.parse(item.payload)
        } catch {
          parsedPayload = null
        }
      }

      if (item.actionType === SYNC_ACTION_TYPES[1]) {
        const reason =
          isRecord(parsedPayload) && typeof parsedPayload.reason === 'string'
            ? parsedPayload.reason
            : receipt.voidReason
        if (reason) {
          await voidReceiptRemote(receipt.id, reason)
        }
        await removeSyncQueueItem(item.id)
      } else if (item.actionType === SYNC_ACTION_TYPES[2]) {
        const channel =
          isRecord(parsedPayload) && isDeliveryChannel(parsedPayload.channel)
            ? parsedPayload.channel
            : null
        if (channel) {
          await logReceiptDeliveryRemote(receipt.id, channel)
        }
        await removeSyncQueueItem(item.id)
      } else {
        await removeSyncQueueItem(item.id)
      }
    } catch (error) {
      if (error instanceof ApiError && error.isNetworkError) {
        await markQueueItemNetworkFailed(item.id, error.message)
      } else {
        await removeSyncQueueItem(item.id)
      }
    }
  }
}

async function runSync(): Promise<void> {
  if (!navigator.onLine) return
  if (!env.useMock && !isSessionAuthenticated()) return

  const queue = await getReadySyncQueue()
  if (queue.length === 0) return

  const createItems = queue.filter(
    (item) => !item.actionType || item.actionType === SYNC_ACTION_TYPES[0],
  )
  const secondaryItems = queue.filter(
    (item) => item.actionType && item.actionType !== SYNC_ACTION_TYPES[0],
  )

  await processReceiptCreateBatch(createItems)
  await processQueuedActions(secondaryItems)
}

export function syncPendingReceipts(): Promise<void> {
  if (!running) {
    running = runSync().finally(() => {
      running = null
      void scheduleRetry()
    })
  }
  return running
}

export function triggerSync(): void {
  void syncPendingReceipts()
}

async function scheduleRetry(): Promise<void> {
  if (retryTimer !== undefined) window.clearTimeout(retryTimer)
  const next = await db.syncQueue.orderBy('nextAttemptAt').first()
  if (!next) return
  const delay = Math.max(250, next.nextAttemptAt - Date.now())
  retryTimer = window.setTimeout(() => {
    if (navigator.onLine) void syncPendingReceipts()
  }, delay)
}

export function startSyncEngine(): () => void {
  const handleOnline = () => {
    void syncPendingReceipts()
  }
  const handleDataChange = () => {
    void syncPendingReceipts()
  }
  window.addEventListener('online', handleOnline)
  window.addEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
  void syncPendingReceipts()
  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    if (retryTimer !== undefined) window.clearTimeout(retryTimer)
  }
}

export async function pendingReceiptCount(): Promise<number> {
  return getReceiptCountPending()
}
