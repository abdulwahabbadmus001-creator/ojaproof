import Dexie, { type Table } from 'dexie'
import { DEXIE_DB_NAME, DEXIE_SCHEMA_VERSION, DEXIE_TABLES } from '../../../config/constants'
import type { AppSetting, BusinessProfile, Customer, Receipt, SyncQueueItem } from './types'

export class OjaProofDatabase extends Dexie {
  receipts!: Table<Receipt, string>
  customers!: Table<Customer, string>
  business!: Table<BusinessProfile, string>
  settings!: Table<AppSetting, string>
  syncQueue!: Table<SyncQueueItem, string>

  constructor() {
    super(DEXIE_DB_NAME)
    this.version(1).stores({
      [DEXIE_TABLES.RECEIPTS]: '&id, &localRef, number, publicCode, issuedAt, status, syncState, createdAt, customerName',
      [DEXIE_TABLES.CUSTOMERS]: '&id, name, phone, email, createdAt',
      [DEXIE_TABLES.BUSINESS]: '&id',
      [DEXIE_TABLES.SETTINGS]: '&key',
      [DEXIE_TABLES.SYNC_QUEUE]: '&id, &localRef, nextAttemptAt',
    })
    this.version(DEXIE_SCHEMA_VERSION).stores({
      [DEXIE_TABLES.RECEIPTS]: '&id, &localRef, number, publicCode, issuedAt, status, syncState, createdAt, customerName',
      [DEXIE_TABLES.CUSTOMERS]: '&id, name, phone, email, createdAt',
      [DEXIE_TABLES.BUSINESS]: '&id',
      [DEXIE_TABLES.SETTINGS]: '&key',
      [DEXIE_TABLES.SYNC_QUEUE]: '&id, &localRef, actionType, receiptId, nextAttemptAt',
    })
  }
}

export const db = new OjaProofDatabase()
