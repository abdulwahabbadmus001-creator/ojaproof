import {
  ApiError,
  createCustomerRemote,
  fetchBusinessRemote,
  fetchCustomersRemote,
  isSessionAuthenticated,
  logReceiptDeliveryRemote,
  updateBusinessRemote,
  updateCustomerRemote,
  voidReceiptRemote,
} from '../../../api/client'
import {
  APP_EVENTS,
  CACHE_NAMES,
  DEFAULT_BUSINESS_ID,
  DEFAULT_CURRENCY,
  DEFAULT_RECEIPT_PREFIX,
  EXPORT_CONFIG,
  PAYMENT_METHODS,
  RECEIPT_STATUSES,
  RECORD_TYPES,
  SETTING_KEYS,
  SYNC_ACTION_TYPES,
  SYNC_STATES,
  VERSIONS,
  type DeliveryChannel,
  type PaymentMethod,
  type ReceiptStatus,
  type RecordType,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { db } from './database'
import type {
  AppSetting,
  BusinessProfile,
  CleanExportBundle,
  CleanExportReceipt,
  Customer,
  Receipt,
  ReceiptDraft,
  ReceiptItem,
  SyncQueueItem,
} from './types'

const now = (): string => new Date().toISOString()

function notifyChange(): void {
  window.dispatchEvent(new Event(APP_EVENTS.DATA_CHANGE))
}

export async function createReceipt(draft: ReceiptDraft): Promise<Receipt> {
  const id = crypto.randomUUID()
  const localRef = crypto.randomUUID()
  const createdAt = now()
  const receipt: Receipt = {
    ...draft,
    id,
    localRef,
    number: '',
    publicCode: '',
    status: RECEIPT_STATUSES[0],
    voidReason: '',
    syncState: SYNC_STATES[0],
    syncError: '',
    createdAt,
  }
  const queueItem: SyncQueueItem = {
    id: crypto.randomUUID(),
    localRef,
    actionType: SYNC_ACTION_TYPES[0],
    receiptId: id,
    attempts: 0,
    nextAttemptAt: Date.now(),
    lastError: '',
    createdAt,
  }
  await db.transaction('rw', db.receipts, db.syncQueue, async () => {
    await db.receipts.add(receipt)
    await db.syncQueue.add(queueItem)
  })
  notifyChange()
  return receipt
}

export async function getReceipt(id: string): Promise<Receipt | undefined> {
  return db.receipts.get(id)
}

export async function getReceiptByCode(code: string): Promise<Receipt | undefined> {
  return db.receipts.where('publicCode').equals(code).first()
}

export async function listReceipts(offset = 0, limit = env.pageSize): Promise<Receipt[]> {
  return db.receipts.orderBy('createdAt').reverse().offset(offset).limit(limit).toArray()
}

export async function getAllReceipts(): Promise<Receipt[]> {
  return db.receipts.orderBy('createdAt').reverse().toArray()
}

export async function updateReceiptSyncById(
  receiptId: string,
  data: { number: string; publicCode: string },
): Promise<void> {
  await db.transaction('rw', db.receipts, db.syncQueue, async () => {
    const receipt = await db.receipts.get(receiptId)
    if (!receipt) return
    await db.receipts.update(receipt.id, {
      number: data.number,
      publicCode: data.publicCode,
      syncState: SYNC_STATES[1],
      syncError: '',
    })
    await db.syncQueue
      .where('localRef')
      .equals(receipt.localRef)
      .delete()
  })
  notifyChange()
}

export async function markReceiptSyncRejected(receiptId: string, error: string): Promise<void> {
  await db.transaction('rw', db.receipts, db.syncQueue, async () => {
    const receipt = await db.receipts.get(receiptId)
    if (!receipt) return
    await db.receipts.update(receipt.id, {
      syncState: SYNC_STATES[2],
      syncError: error,
    })
    await db.syncQueue.where('localRef').equals(receipt.localRef).delete()
  })
  notifyChange()
}

export async function retryReceiptSync(receiptId: string): Promise<void> {
  await db.transaction('rw', db.receipts, db.syncQueue, async () => {
    const receipt = await db.receipts.get(receiptId)
    if (!receipt) return
    await db.receipts.update(receipt.id, {
      syncState: SYNC_STATES[0],
      syncError: '',
    })
    const existingQueue = await db.syncQueue.where('localRef').equals(receipt.localRef).first()
    if (existingQueue) {
      await db.syncQueue.update(existingQueue.id, {
        attempts: 0,
        nextAttemptAt: Date.now(),
        lastError: '',
      })
    } else {
      await db.syncQueue.add({
        id: crypto.randomUUID(),
        localRef: receipt.localRef,
        actionType: SYNC_ACTION_TYPES[0],
        receiptId: receipt.id,
        attempts: 0,
        nextAttemptAt: Date.now(),
        lastError: '',
        createdAt: now(),
      })
    }
  })
  notifyChange()
}

export async function markQueueItemNetworkFailed(
  queueItemId: string,
  error: string,
): Promise<void> {
  await db.transaction('rw', db.receipts, db.syncQueue, async () => {
    const queueItem = await db.syncQueue.get(queueItemId)
    if (!queueItem) return
    const attempts = queueItem.attempts + 1
    const delay = Math.min(1000 * 2 ** attempts, 5 * 60 * 1000)
    await db.syncQueue.update(queueItem.id, {
      attempts,
      nextAttemptAt: Date.now() + delay,
      lastError: error,
    })
  })
  notifyChange()
}

export async function removeSyncQueueItem(queueItemId: string): Promise<void> {
  await db.syncQueue.delete(queueItemId)
  notifyChange()
}

export async function getReadySyncQueue(at = Date.now()): Promise<SyncQueueItem[]> {
  return db.syncQueue
    .where('nextAttemptAt')
    .belowOrEqual(at)
    .limit(env.syncBatchSize)
    .toArray()
}

export async function getReceiptCountPending(): Promise<number> {
  return db.receipts.where('syncState').notEqual(SYNC_STATES[1]).count()
}

export async function getUnsyncedReceiptCount(): Promise<number> {
  return db.receipts.where('syncState').notEqual(SYNC_STATES[1]).count()
}

export async function voidReceipt(id: string, reason: string): Promise<void> {
  const trimmedReason = reason.trim()
  if (trimmedReason.length < 3) {
    throw new Error(t('errors.validation.voidReasonRequired'))
  }
  const receipt = await db.receipts.get(id)
  if (!receipt) {
    throw new Error(t('errors.api.notFound'))
  }
  if (receipt.status === RECEIPT_STATUSES[1]) return

  await db.receipts.update(id, {
    status: RECEIPT_STATUSES[1],
    voidReason: trimmedReason,
  })

  const canSendNow =
    navigator.onLine &&
    (isSessionAuthenticated() || env.useMock) &&
    receipt.syncState === SYNC_STATES[1]

  if (canSendNow) {
    try {
      await voidReceiptRemote(id, trimmedReason)
      notifyChange()
      return
    } catch (error) {
      if (!(error instanceof ApiError && error.isNetworkError)) {
        notifyChange()
        return
      }
    }
  }

  await db.syncQueue.add({
    id: crypto.randomUUID(),
    localRef: `void-${id}`,
    actionType: SYNC_ACTION_TYPES[1],
    receiptId: id,
    payload: JSON.stringify({ reason: trimmedReason }),
    attempts: 0,
    nextAttemptAt: Date.now(),
    lastError: '',
    createdAt: now(),
  })
  notifyChange()
}

export async function logReceiptDelivery(
  receiptId: string,
  channel: DeliveryChannel,
): Promise<void> {
  const receipt = await db.receipts.get(receiptId)
  if (!receipt) return

  const canSendNow =
    navigator.onLine &&
    (isSessionAuthenticated() || env.useMock) &&
    receipt.syncState === SYNC_STATES[1]

  if (canSendNow) {
    try {
      await logReceiptDeliveryRemote(receiptId, channel)
      return
    } catch {
      // Queue for offline retry below
    }
  }

  await db.syncQueue.add({
    id: crypto.randomUUID(),
    localRef: `delivery-${receiptId}-${Date.now()}`,
    actionType: SYNC_ACTION_TYPES[2],
    receiptId,
    payload: JSON.stringify({ channel }),
    attempts: 0,
    nextAttemptAt: Date.now(),
    lastError: '',
    createdAt: now(),
  })
}

export async function listCustomers(searchQuery?: string): Promise<Customer[]> {
  if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
    try {
      const remoteList = await fetchCustomersRemote(searchQuery)
      if (!searchQuery?.trim() && remoteList.length > 0) {
        await db.customers.bulkPut(remoteList)
      }
      return remoteList
    } catch {
      // Fall back to local Dexie table when offline or unreachable
    }
  }
  const all = await db.customers.orderBy('name').toArray()
  const q = searchQuery?.trim().toLowerCase()
  if (!q) return all
  return all.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q),
  )
}

export async function getCustomer(id: string): Promise<Customer | undefined> {
  return db.customers.get(id)
}

export async function saveCustomer(
  details: Omit<Customer, 'id' | 'createdAt'>,
): Promise<Customer> {
  const cleanDetails = {
    name: details.name.trim(),
    phone: details.phone.trim(),
    email: details.email.trim(),
  }

  if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
    try {
      const remoteCustomer = await createCustomerRemote(cleanDetails)
      await db.customers.put(remoteCustomer)
      notifyChange()
      return remoteCustomer
    } catch {
      // Fall back to local Dexie storage when offline
    }
  }

  const existing = cleanDetails.phone
    ? await db.customers.where('phone').equals(cleanDetails.phone).first()
    : undefined
  const customer: Customer = {
    ...cleanDetails,
    id: existing?.id ?? crypto.randomUUID(),
    createdAt: existing?.createdAt ?? now(),
  }
  await db.customers.put(customer)
  notifyChange()
  return customer
}

export async function updateCustomer(
  id: string,
  details: Omit<Customer, 'id' | 'createdAt'>,
): Promise<Customer> {
  const cleanDetails = {
    name: details.name.trim(),
    phone: details.phone.trim(),
    email: details.email.trim(),
  }

  if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
    try {
      const updatedRemote = await updateCustomerRemote(id, cleanDetails)
      await db.customers.put(updatedRemote)
      notifyChange()
      return updatedRemote
    } catch {
      // Fall back to local update below
    }
  }

  const existing = await db.customers.get(id)
  const customer: Customer = {
    ...cleanDetails,
    id,
    createdAt: existing?.createdAt ?? now(),
  }
  await db.customers.put(customer)
  notifyChange()
  return customer
}

export async function getBusiness(): Promise<BusinessProfile> {
  const local = (await db.business.get(DEFAULT_BUSINESS_ID)) ?? {
    id: DEFAULT_BUSINESS_ID,
    name: '',
    phone: '',
    email: '',
    address: '',
    receiptPrefix: DEFAULT_RECEIPT_PREFIX,
    logoBase64: '',
  }

  if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
    try {
      const remote = await fetchBusinessRemote()
      const merged: BusinessProfile = {
        id: DEFAULT_BUSINESS_ID,
        name: remote.name || local.name,
        phone: remote.phone || local.phone,
        email: remote.email || local.email,
        address: remote.address || local.address,
        receiptPrefix: remote.receiptPrefix || local.receiptPrefix || DEFAULT_RECEIPT_PREFIX,
        logoBase64: remote.logoBase64 || local.logoBase64,
      }
      await db.business.put(merged)
      if (merged.name) {
        await db.settings.put({
          key: SETTING_KEYS.LAST_BUSINESS_NAME,
          value: merged.name,
        })
      }
      return merged
    } catch {
      return local
    }
  }

  return local
}

export async function saveBusiness(profile: Omit<BusinessProfile, 'id'>): Promise<void> {
  const normalized: BusinessProfile = {
    ...profile,
    id: DEFAULT_BUSINESS_ID,
    receiptPrefix:
      profile.receiptPrefix.trim().toUpperCase().slice(0, 4) || DEFAULT_RECEIPT_PREFIX,
  }
  await db.business.put(normalized)
  if (normalized.name.trim()) {
    await db.settings.put({
      key: SETTING_KEYS.LAST_BUSINESS_NAME,
      value: normalized.name.trim(),
    })
  }

  if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
    try {
      const savedRemote = await updateBusinessRemote(normalized)
      await db.business.put(savedRemote)
    } catch {
      // Cached locally; will sync on next profile save when online
    }
  }
  notifyChange()
}

export async function getSetting(key: string): Promise<string | undefined> {
  return (await db.settings.get(key))?.value
}

export async function saveSetting(key: string, value: string): Promise<void> {
  const setting: AppSetting = { key, value }
  await db.settings.put(setting)
  notifyChange()
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  return db.syncQueue.toArray()
}

export async function exportCleanDatabase(): Promise<CleanExportBundle> {
  const [receipts, customers, business] = await Promise.all([
    db.receipts.orderBy('createdAt').reverse().toArray(),
    db.customers.orderBy('name').toArray(),
    db.business.toArray(),
  ])

  const cleanReceipts: CleanExportReceipt[] = receipts.map((r) => ({
    id: r.id,
    number: r.number,
    publicCode: r.publicCode,
    recordType: r.recordType,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    customerEmail: r.customerEmail,
    currency: DEFAULT_CURRENCY,
    items: r.items.map((item) => ({
      description: item.description,
      serialNumber: item.serialNumber,
      quantity: item.quantity,
      unitPriceKobo: item.unitPriceKobo,
    })),
    discountKobo: r.discountKobo,
    amountPaidKobo: r.amountPaidKobo,
    paymentMethod: r.paymentMethod,
    notes: r.notes,
    issuedAt: r.issuedAt,
    status: r.status,
    voidReason: r.voidReason,
    createdAt: r.createdAt,
  }))

  return {
    appName: env.appName,
    schemaVersion: VERSIONS.EXPORT_SCHEMA_VERSION,
    exportedAt: now(),
    receipts: cleanReceipts,
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      createdAt: c.createdAt,
    })),
    business: business.map((b) => ({
      name: b.name,
      phone: b.phone,
      email: b.email,
      address: b.address,
      receiptPrefix: b.receiptPrefix,
      logoBase64: b.logoBase64,
    })),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidReceiptItem(value: unknown): value is ReceiptItem {
  if (!isRecord(value)) return false
  return (
    typeof value.description === 'string' &&
    value.description.trim().length > 0 &&
    typeof value.serialNumber === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    value.quantity >= 1 &&
    typeof value.unitPriceKobo === 'number' &&
    Number.isInteger(value.unitPriceKobo) &&
    value.unitPriceKobo >= 0
  )
}

function isValidCleanReceipt(value: unknown): value is CleanExportReceipt {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.customerName === 'string' &&
    value.customerName.trim().length > 0 &&
    typeof value.recordType === 'string' &&
    (RECORD_TYPES as readonly string[]).includes(value.recordType) &&
    typeof value.paymentMethod === 'string' &&
    (PAYMENT_METHODS as readonly string[]).includes(value.paymentMethod) &&
    typeof value.status === 'string' &&
    (RECEIPT_STATUSES as readonly string[]).includes(value.status) &&
    Array.isArray(value.items) &&
    value.items.length >= 1 &&
    value.items.every(isValidReceiptItem) &&
    typeof value.discountKobo === 'number' &&
    typeof value.amountPaidKobo === 'number' &&
    typeof value.issuedAt === 'string'
  )
}

export type CleanImportPreview = {
  bundle: CleanExportBundle
  newReceiptsCount: number
  duplicateReceiptsCount: number
  customersCount: number
}

export async function parseAndValidateCleanImport(
  rawJsonText: string,
  byteLength: number,
): Promise<CleanImportPreview> {
  if (byteLength > EXPORT_CONFIG.MAX_IMPORT_BYTES) {
    throw new Error(t('errors.export.fileTooLarge'))
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawJsonText)
  } catch {
    throw new Error(t('errors.export.invalidJson'))
  }

  if (!isRecord(parsed)) {
    throw new Error(t('errors.export.invalidRecord'))
  }

  if (parsed.schemaVersion !== VERSIONS.EXPORT_SCHEMA_VERSION) {
    throw new Error(t('errors.export.unsupportedSchema'))
  }

  if (!Array.isArray(parsed.receipts) || !parsed.receipts.every(isValidCleanReceipt)) {
    throw new Error(t('errors.export.invalidRecord'))
  }

  const customersRaw = Array.isArray(parsed.customers) ? parsed.customers : []
  const businessRaw = Array.isArray(parsed.business) ? parsed.business : []

  const bundle: CleanExportBundle = {
    appName: typeof parsed.appName === 'string' ? parsed.appName : env.appName,
    schemaVersion: VERSIONS.EXPORT_SCHEMA_VERSION,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : now(),
    receipts: parsed.receipts.map((r) => ({
      id: r.id,
      number: typeof r.number === 'string' ? r.number : '',
      publicCode: typeof r.publicCode === 'string' ? r.publicCode : '',
      recordType: r.recordType as RecordType,
      customerName: r.customerName,
      customerPhone: typeof r.customerPhone === 'string' ? r.customerPhone : '',
      customerEmail: typeof r.customerEmail === 'string' ? r.customerEmail : '',
      currency: typeof r.currency === 'string' ? r.currency : DEFAULT_CURRENCY,
      items: r.items,
      discountKobo: r.discountKobo,
      amountPaidKobo: r.amountPaidKobo,
      paymentMethod: r.paymentMethod as PaymentMethod,
      notes: typeof r.notes === 'string' ? r.notes : '',
      issuedAt: r.issuedAt,
      status: r.status as ReceiptStatus,
      voidReason: typeof r.voidReason === 'string' ? r.voidReason : '',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : r.issuedAt,
    })),
    customers: customersRaw
      .filter(isRecord)
      .filter((c) => typeof c.id === 'string' && typeof c.name === 'string')
      .map((c) => ({
        id: String(c.id),
        name: String(c.name),
        phone: typeof c.phone === 'string' ? c.phone : '',
        email: typeof c.email === 'string' ? c.email : '',
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : now(),
      })),
    business: businessRaw.filter(isRecord).map((b) => ({
      name: typeof b.name === 'string' ? b.name : '',
      phone: typeof b.phone === 'string' ? b.phone : '',
      email: typeof b.email === 'string' ? b.email : '',
      address: typeof b.address === 'string' ? b.address : '',
      receiptPrefix:
        typeof b.receiptPrefix === 'string' && b.receiptPrefix
          ? b.receiptPrefix
          : DEFAULT_RECEIPT_PREFIX,
      logoBase64: typeof b.logoBase64 === 'string' ? b.logoBase64 : '',
    })),
  }

  const existingIds = new Set((await db.receipts.toCollection().primaryKeys()) as string[])
  let newReceiptsCount = 0
  let duplicateReceiptsCount = 0

  for (const r of bundle.receipts) {
    if (existingIds.has(r.id)) {
      duplicateReceiptsCount += 1
    } else {
      newReceiptsCount += 1
    }
  }

  return {
    bundle,
    newReceiptsCount,
    duplicateReceiptsCount,
    customersCount: bundle.customers.length,
  }
}

export async function importCleanDatabase(
  bundle: CleanExportBundle,
): Promise<{ added: number; skipped: number }> {
  let added = 0
  let skipped = 0

  await db.transaction(
    'rw',
    db.receipts,
    db.customers,
    db.business,
    db.syncQueue,
    async () => {
      const existingIds = new Set((await db.receipts.toCollection().primaryKeys()) as string[])

      for (const item of bundle.receipts) {
        if (existingIds.has(item.id)) {
          skipped += 1
          continue
        }
        const alreadyHasPublicCode = Boolean(item.number && item.publicCode)
        const localRef = crypto.randomUUID()
        const receipt: Receipt = {
          id: item.id,
          localRef,
          number: item.number,
          publicCode: item.publicCode,
          recordType: item.recordType,
          customerName: item.customerName,
          customerPhone: item.customerPhone,
          customerEmail: item.customerEmail,
          items: item.items,
          discountKobo: item.discountKobo,
          amountPaidKobo: item.amountPaidKobo,
          paymentMethod: item.paymentMethod,
          notes: item.notes,
          issuedAt: item.issuedAt,
          status: item.status,
          voidReason: item.voidReason,
          syncState: alreadyHasPublicCode ? SYNC_STATES[1] : SYNC_STATES[0],
          syncError: '',
          createdAt: item.createdAt,
        }
        await db.receipts.add(receipt)
        if (!alreadyHasPublicCode) {
          await db.syncQueue.add({
            id: crypto.randomUUID(),
            localRef,
            actionType: SYNC_ACTION_TYPES[0],
            receiptId: receipt.id,
            attempts: 0,
            nextAttemptAt: Date.now(),
            lastError: '',
            createdAt: now(),
          })
        }
        added += 1
      }

      for (const customer of bundle.customers) {
        const existingCustomer = await db.customers.get(customer.id)
        if (!existingCustomer) {
          await db.customers.put(customer)
        }
      }

      if (bundle.business.length > 0) {
        const currentBiz = await db.business.get(DEFAULT_BUSINESS_ID)
        if (!currentBiz || !currentBiz.name) {
          const importedBiz = bundle.business[0]
          await db.business.put({
            id: DEFAULT_BUSINESS_ID,
            ...importedBiz,
          })
        }
      }
    },
  )

  notifyChange()
  return { added, skipped }
}

export async function clearAppShellCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  const keys = await window.caches.keys()
  await Promise.all(
    keys
      .filter((key) => key.startsWith(CACHE_NAMES.PREFIX) || key.includes('workbox'))
      .map((key) => window.caches.delete(key)),
  )
}

export async function clearSyncedReceipts(): Promise<number> {
  const syncedIds = await db.receipts
    .where('syncState')
    .equals(SYNC_STATES[1])
    .primaryKeys()
  await db.receipts.bulkDelete(syncedIds)
  notifyChange()
  return syncedIds.length
}

export async function clearAllLocalData(): Promise<void> {
  await db.transaction(
    'rw',
    db.receipts,
    db.customers,
    db.business,
    db.settings,
    db.syncQueue,
    async () => {
      await db.receipts.clear()
      await db.customers.clear()
      await db.business.clear()
      await db.settings.clear()
      await db.syncQueue.clear()
    },
  )
  await clearAppShellCaches()
  notifyChange()
}
