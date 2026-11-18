export const RECORD_TYPES = ['sale', 'purchase', 'service', 'transfer'] as const
export type RecordType = (typeof RECORD_TYPES)[number]

export const PAYMENT_METHODS = ['cash', 'transfer', 'pos', 'credit'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const RECEIPT_STATUSES = ['valid', 'voided'] as const
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number]

export const SYNC_STATES = ['pending', 'synced', 'failed'] as const
export type SyncState = (typeof SYNC_STATES)[number]

export const DELIVERY_CHANNELS = ['whatsapp', 'gmail', 'call', 'copy'] as const
export type DeliveryChannel = (typeof DELIVERY_CHANNELS)[number]

export const REPORT_PERIODS = ['day', 'week', 'month'] as const
export type ReportPeriod = (typeof REPORT_PERIODS)[number]

export const THEMES = ['system', 'light', 'dark'] as const
export type ThemeMode = (typeof THEMES)[number]

export const SUPPORTED_LOCALES = ['en', 'pcm', 'yo', 'ha', 'ig'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const STATUS_FILTERS = ['all', 'valid', 'pending', 'voided'] as const
export type StatusFilter = (typeof STATUS_FILTERS)[number]

export const SYNC_ACTION_TYPES = ['receipt_create', 'receipt_void', 'receipt_delivery'] as const
export type SyncActionType = (typeof SYNC_ACTION_TYPES)[number]

export const DEXIE_DB_NAME = 'ojaproof'
export const DEXIE_SCHEMA_VERSION = 2

export const DEXIE_TABLES = {
  RECEIPTS: 'receipts',
  CUSTOMERS: 'customers',
  BUSINESS: 'business',
  SETTINGS: 'settings',
  SYNC_QUEUE: 'syncQueue',
} as const

export const SETTING_KEYS = {
  THEME: 'theme',
  LOCALE: 'locale',
  WAS_LOGGED_IN: 'wasLoggedIn',
  LAST_BUSINESS_NAME: 'lastBusinessName',
  LAST_USER_IDENTIFIER: 'lastUserIdentifier',
  PRIVACY_NOTICE_VERSION: 'privacyNoticeVersion',
  PRIVACY_NOTICE_ACCEPTED_AT: 'privacyNoticeAcceptedAt',
  MOCK_RECEIPT_COUNTER: 'mockReceiptCounter',
  APP_OPEN_COUNT: 'appOpenCount',
  INSTALL_DISMISSED_UNTIL: 'installDismissedUntil',
} as const

export const DEFAULT_BUSINESS_ID = 'default'
export const DEFAULT_RECEIPT_PREFIX = 'OP'
export const DEFAULT_CURRENCY = 'NGN'
export const PIN_LENGTH = 4

export const AUTH_INPUT_LIMITS = {
  PHONE_MAX_LENGTH: 16,
  IDENTIFIER_MAX_LENGTH: 24,
  NAME_MAX_LENGTH: 60,
  SECURITY_ANSWER_MAX_LENGTH: 120,
} as const

export const PWA_CONFIG = {
  INSTALL_DISMISS_DAYS: 7,
  INSTALL_MIN_OPENS: 3,
} as const

export const VERSIONS = {
  EXPORT_SCHEMA_VERSION: 1,
  PRIVACY_NOTICE_VERSION: '2026-11-01',
} as const

export const CACHE_NAMES = {
  PREFIX: 'ojaproof-',
  APP_SHELL: 'ojaproof-shell-v1',
  FONTS: 'ojaproof-fonts-v1',
  ICONS: 'ojaproof-icons-v1',
} as const

export const APP_EVENTS = {
  DATA_CHANGE: 'ojaproof-data-change',
  SESSION_EXPIRED: 'ojaproof-session-expired',
  SW_UPDATE_READY: 'ojaproof-sw-update-ready',
} as const

export const ROUTES = {
  HOME: '/',
  ABOUT: '/about',
  WELCOME: '/welcome',
  LOGIN: '/login',
  REGISTER: '/register',
  NEW_RECEIPT: '/new',
  RECEIPT_DETAIL: '/receipt/:id',
  receiptDetail: (id: string): string => `/receipt/${id}`,
  HISTORY: '/history',
  CUSTOMERS: '/customers',
  CUSTOMER_DETAIL: '/customers/:id',
  customerDetail: (id: string): string => `/customers/${id}`,
  MORE: '/more',
  BUSINESS: '/more/business',
  REPORTS: '/more/reports',
  SETTINGS: '/more/settings',
  FAQ: '/more/faq',
  faqEntry: (entryId: string): string => `/more/faq?entry=${encodeURIComponent(entryId)}`,
  PRIVACY: '/more/privacy',
  TERMS: '/more/terms',
  VERIFY: '/v/:code',
  verifyCode: (code: string): string => `/v/${encodeURIComponent(code)}`,
} as const

export const LANDING_ANCHORS = {
  PROBLEM: '#problem',
  MAIN: '#landing-main',
  FEATURES: '#features',
  HOW_IT_WORKS: '#how-it-works',
  FAQ: '#faq',
} as const

export const JSON_LD_CONTEXT = 'https://schema.org'

export const API_PATHS = {
  HEALTH: '/api/health',
  AUTH_REGISTER: '/api/auth/register',
  AUTH_LOGIN: '/api/auth/login',
  AUTH_LOGOUT: '/api/auth/logout',
  AUTH_SESSION: '/api/auth/session',
  AUTH_RECOVERY_QUESTIONS: '/api/auth/recovery/questions',
  AUTH_RECOVERY_QUESTION: '/api/auth/recovery/question',
  AUTH_RECOVERY_VERIFY: '/api/auth/recovery/verify-answer',
  AUTH_RECOVERY_RESET: '/api/auth/recovery/reset-pin',
  PROOF_RECEIPTS: '/api/proof/receipts',
  PROOF_RECEIPTS_SYNC: '/api/proof/receipts/sync',
  proofReceiptById: (id: string): string => `/api/proof/receipts/${encodeURIComponent(id)}`,
  proofReceiptVoid: (id: string): string => `/api/proof/receipts/${encodeURIComponent(id)}/void`,
  proofReceiptDeliveries: (id: string): string => `/api/proof/receipts/${encodeURIComponent(id)}/deliveries`,
  PROOF_CUSTOMERS: '/api/proof/customers',
  proofCustomerById: (id: string): string => `/api/proof/customers/${encodeURIComponent(id)}`,
  PROOF_BUSINESS: '/api/proof/business',
  PROOF_REPORTS_SUMMARY: '/api/proof/reports/summary',
  proofVerifyByCode: (code: string): string => `/api/proof/verify/${encodeURIComponent(code)}`,
} as const

export const EXTERNAL_URLS = {
  whatsappShare: (phone: string, text: string): string =>
    `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
  gmailCompose: (to: string, subject: string, body: string): string =>
    `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  telHref: (phone: string): string => `tel:${phone}`,
  mailtoSupport: (email: string): string => `mailto:${email}`,
} as const

export const FAQ_IDS = {
  GETTING_STARTED: 'getting-started-overview',
  CREATING_RECEIPTS: 'creating-receipts',
  SHARING_RECEIPTS: 'sharing-whatsapp-email',
  OFFLINE_SYNC: 'offline-and-sync',
  HOW_VERIFICATION_WORKS: 'how-verification-works',
  DOES_OJAPROOF_VERIFY_BUSINESSES: 'does-ojaproof-verify-businesses',
  VOIDING_RECEIPTS: 'voiding-a-receipt',
  PRIVACY_STORAGE: 'privacy-and-local-storage',
  TROUBLESHOOTING_SYNC: 'troubleshooting-sync-rejected',
} as const

export const EXPORT_CONFIG = {
  MAX_IMPORT_BYTES: 5 * 1024 * 1024,
  FORMULA_PREFIXES: ['=', '+', '-', '@'] as const,
  UTF8_BOM: '\uFEFF',
  KEYS: {
    APP_NAME: 'appName',
    SCHEMA_VERSION: 'schemaVersion',
    EXPORTED_AT: 'exportedAt',
    RECEIPTS: 'receipts',
    CUSTOMERS: 'customers',
    BUSINESS: 'business',
  } as const,
} as const

export type StorageDisclosureItem = {
  id: string
  name: string
  purposeKey: string
  typeKey: string
  durationKey: string
}

export const STORAGE_DISCLOSURE_ITEMS: ReadonlyArray<StorageDisclosureItem> = [
  {
    id: 'session-cookie',
    name: 'ojaflow_session',
    purposeKey: 'disclosure.sessionCookie.purpose',
    typeKey: 'disclosure.sessionCookie.type',
    durationKey: 'disclosure.sessionCookie.duration',
  },
  {
    id: 'dexie-receipts',
    name: `${DEXIE_DB_NAME}.${DEXIE_TABLES.RECEIPTS}`,
    purposeKey: 'disclosure.receiptsTable.purpose',
    typeKey: 'disclosure.receiptsTable.type',
    durationKey: 'disclosure.receiptsTable.duration',
  },
  {
    id: 'dexie-customers',
    name: `${DEXIE_DB_NAME}.${DEXIE_TABLES.CUSTOMERS}`,
    purposeKey: 'disclosure.customersTable.purpose',
    typeKey: 'disclosure.customersTable.type',
    durationKey: 'disclosure.customersTable.duration',
  },
  {
    id: 'dexie-business',
    name: `${DEXIE_DB_NAME}.${DEXIE_TABLES.BUSINESS}`,
    purposeKey: 'disclosure.businessTable.purpose',
    typeKey: 'disclosure.businessTable.type',
    durationKey: 'disclosure.businessTable.duration',
  },
  {
    id: 'dexie-settings',
    name: `${DEXIE_DB_NAME}.${DEXIE_TABLES.SETTINGS}`,
    purposeKey: 'disclosure.settingsTable.purpose',
    typeKey: 'disclosure.settingsTable.type',
    durationKey: 'disclosure.settingsTable.duration',
  },
  {
    id: 'dexie-sync-queue',
    name: `${DEXIE_DB_NAME}.${DEXIE_TABLES.SYNC_QUEUE}`,
    purposeKey: 'disclosure.syncQueueTable.purpose',
    typeKey: 'disclosure.syncQueueTable.type',
    durationKey: 'disclosure.syncQueueTable.duration',
  },
  {
    id: 'sw-cache',
    name: CACHE_NAMES.APP_SHELL,
    purposeKey: 'disclosure.appShellCache.purpose',
    typeKey: 'disclosure.appShellCache.type',
    durationKey: 'disclosure.appShellCache.duration',
  },
] as const
