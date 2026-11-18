import type {
  DeliveryChannel,
  PaymentMethod,
  ReceiptStatus,
  RecordType,
  ReportPeriod,
  SupportedLocale,
  SyncActionType,
  SyncState,
} from '../../../config/constants'

export type {
  DeliveryChannel,
  PaymentMethod,
  ReceiptStatus,
  RecordType,
  ReportPeriod,
  SupportedLocale,
  SyncActionType,
  SyncState,
}

export type ReceiptItem = {
  description: string
  serialNumber: string
  quantity: number
  unitPriceKobo: number
}

export type Receipt = {
  id: string
  localRef: string
  number: string
  publicCode: string
  recordType: RecordType
  customerName: string
  customerPhone: string
  customerEmail: string
  items: ReceiptItem[]
  discountKobo: number
  amountPaidKobo: number
  paymentMethod: PaymentMethod
  notes: string
  issuedAt: string
  status: ReceiptStatus
  voidReason: string
  syncState: SyncState
  syncError?: string
  createdAt: string
}

export type ReceiptDraft = Omit<
  Receipt,
  'id' | 'localRef' | 'number' | 'publicCode' | 'status' | 'voidReason' | 'syncState' | 'syncError' | 'createdAt'
>

export type Customer = {
  id: string
  name: string
  phone: string
  email: string
  createdAt: string
}

export type BusinessProfile = {
  id: string
  name: string
  phone: string
  email: string
  address: string
  receiptPrefix: string
  logoBase64: string
}

export type AppSetting = {
  key: string
  value: string
}

export type SyncQueueItem = {
  id: string
  localRef: string
  actionType?: SyncActionType
  receiptId?: string
  payload?: string
  attempts: number
  nextAttemptAt: number
  lastError: string
  createdAt: string
}

export type SyncBatchResultItem = {
  id: string | null
  status: 'created' | 'existing' | 'rejected'
  number: string | null
  publicCode: string | null
  error: string | null
}

export type VerifyReceiptResponseData = {
  found: boolean
  status?: ReceiptStatus | null
  businessName?: string | null
  businessLogoData?: string | null
  customerName?: string | null
  recordType?: RecordType | null
  issuedAt?: string | null
  items?: ReceiptItem[]
  totalKobo?: number | null
  amountPaidKobo?: number | null
  voidReason?: string | null
  hashValid?: boolean | null
}

export type ReportDayPoint = {
  date: string
  totalSalesKobo: number
  totalPurchasesKobo: number
  receiptCount: number
  voidedCount: number
  amountPaidKobo: number
  outstandingBalanceKobo: number
}

export type ReportSummaryData = {
  period: ReportPeriod
  referenceDate: string
  startDate: string
  endDate: string
  totalSalesKobo: number
  totalPurchasesKobo: number
  receiptCount: number
  voidedCount: number
  amountPaidKobo: number
  outstandingBalanceKobo: number
  series: ReportDayPoint[]
}

export type CleanExportReceipt = {
  id: string
  number: string
  publicCode: string
  recordType: RecordType
  customerName: string
  customerPhone: string
  customerEmail: string
  currency: string
  items: ReceiptItem[]
  discountKobo: number
  amountPaidKobo: number
  paymentMethod: PaymentMethod
  notes: string
  issuedAt: string
  status: ReceiptStatus
  voidReason: string
  createdAt: string
}

export type CleanExportCustomer = {
  id: string
  name: string
  phone: string
  email: string
  createdAt: string
}

export type CleanExportBusiness = {
  name: string
  phone: string
  email: string
  address: string
  receiptPrefix: string
  logoBase64: string
}

export type CleanExportBundle = {
  appName: string
  schemaVersion: number
  exportedAt: string
  receipts: CleanExportReceipt[]
  customers: CleanExportCustomer[]
  business: CleanExportBusiness[]
}

export type AuthUserProfile = {
  uid: string
  ojaTag: string
  phoneNumber: string
  firstName: string
  lastName: string
  otherName?: string
  preferredLanguage: SupportedLocale
  onboardingCompleted: boolean
  businessProfileCompleted: boolean
  securityQuestion?: string
}

export type AuthSessionPayload = {
  profile: AuthUserProfile
  business: {
    businessName: string
    category: string
    phone: string
    address: string
    currency: string
  } | null
  csrfToken: string
}
