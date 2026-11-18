import {
  API_PATHS,
  APP_EVENTS,
  DEFAULT_BUSINESS_ID,
  DEFAULT_CURRENCY,
  DEFAULT_RECEIPT_PREFIX,
  RECEIPT_STATUSES,
  SETTING_KEYS,
  type DeliveryChannel,
  type ReportPeriod,
  type SupportedLocale,
} from '../config/constants'
import { env } from '../config/env'
import { t } from '../content'
import { db } from '../modules/proof/db/database'
import type {
  AuthSessionPayload,
  BusinessProfile,
  Customer,
  Receipt,
  ReportSummaryData,
  SyncBatchResultItem,
  VerifyReceiptResponseData,
} from '../modules/proof/db/types'
import { receiptTotalKobo } from '../modules/proof/utils/money'

let inMemoryCsrfToken = ''
let inMemoryAuthenticated = false

export function setInMemoryAuth(csrfToken: string, authenticated: boolean): void {
  inMemoryCsrfToken = csrfToken
  inMemoryAuthenticated = authenticated
}

export function isSessionAuthenticated(): boolean {
  return inMemoryAuthenticated
}

export function clearInMemoryAuth(): void {
  inMemoryCsrfToken = ''
  inMemoryAuthenticated = false
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly isNetworkError: boolean
  readonly retryAfterSeconds?: number

  constructor(options: {
    status: number
    code: string
    message: string
    isNetworkError?: boolean
    retryAfterSeconds?: number
  }) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.isNetworkError = Boolean(options.isNetworkError)
    this.retryAfterSeconds = options.retryAfterSeconds
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function extractApiErrorMessage(status: number, body: unknown, retryAfterSeconds?: number): { code: string; message: string } {
  if (status === 429) {
    return {
      code: 'RATE_LIMIT_EXCEEDED',
      message: retryAfterSeconds
        ? t('errors.api.rateLimited', { seconds: retryAfterSeconds })
        : t('errors.api.rateLimitedGeneric'),
    }
  }
  if (isRecord(body)) {
    const errObj = body.error
    if (isRecord(errObj) && typeof errObj.message === 'string') {
      return {
        code: typeof errObj.code === 'string' ? errObj.code : `HTTP_${status}`,
        message: errObj.message,
      }
    }
    if (typeof body.detail === 'string') {
      return {
        code: `HTTP_${status}`,
        message: body.detail,
      }
    }
    if (Array.isArray(body.detail) && body.detail.length > 0 && isRecord(body.detail[0])) {
      const firstMsg = body.detail[0].msg
      if (typeof firstMsg === 'string') {
        return {
          code: 'VALIDATION_ERROR',
          message: firstMsg,
        }
      }
    }
  }
  if (status === 401) return { code: 'UNAUTHORIZED', message: t('errors.api.unauthorized') }
  if (status === 404) return { code: 'NOT_FOUND', message: t('errors.api.notFound') }
  if (status === 409) return { code: 'CONFLICT', message: t('errors.api.conflict') }
  return { code: `HTTP_${status}`, message: t('errors.api.serverError') }
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { skipSessionRedirect?: boolean },
): Promise<T> {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), env.requestTimeoutMs)
  const method = (init?.method ?? 'GET').toUpperCase()
  const headers = new Headers(init?.headers)

  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (inMemoryCsrfToken && method !== 'GET' && method !== 'HEAD') {
    headers.set('X-CSRF-Token', inMemoryCsrfToken)
  }

  try {
    const response = await fetch(path, {
      ...init,
      method,
      headers,
      credentials: init?.credentials ?? 'include',
      signal: controller.signal,
    })

    let parsedBody: unknown = null
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      try {
        parsedBody = await response.json()
      } catch {
        parsedBody = null
      }
    }

    if (!response.ok) {
      const retryHeader = response.headers.get('Retry-After')
      const retryAfterSeconds = retryHeader && Number.isFinite(Number(retryHeader))
        ? Math.max(1, Number(retryHeader))
        : undefined
      const { code, message } = extractApiErrorMessage(response.status, parsedBody, retryAfterSeconds)

      if (response.status === 401 && !init?.skipSessionRedirect) {
        clearInMemoryAuth()
        window.dispatchEvent(new Event(APP_EVENTS.SESSION_EXPIRED))
      }

      throw new ApiError({
        status: response.status,
        code,
        message,
        retryAfterSeconds,
      })
    }

    return parsedBody as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError({
        status: 0,
        code: 'TIMEOUT',
        message: t('errors.api.timeoutError'),
        isNetworkError: true,
      })
    }
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: t('errors.api.networkError'),
      isNetworkError: true,
    })
  } finally {
    window.clearTimeout(timeoutId)
  }
}

export async function pingHealth(): Promise<boolean> {
  if (env.useMock) return true
  try {
    const result = await apiRequest<{ ok?: boolean }>(API_PATHS.HEALTH, {
      method: 'GET',
      skipSessionRedirect: true,
    })
    return Boolean(result?.ok)
  } catch {
    return false
  }
}

export type RegisterPayload = {
  phone: string
  firstName: string
  lastName: string
  otherName?: string
  preferredLanguage: SupportedLocale
  pin: string
  securityQuestion: string
  securityAnswer: string
}

export async function registerUser(payload: RegisterPayload): Promise<AuthSessionPayload> {
  if (env.useMock) {
    const mockSession: AuthSessionPayload = {
      profile: {
        uid: crypto.randomUUID(),
        ojaTag: 'OJA-MOCK1',
        phoneNumber: payload.phone,
        firstName: payload.firstName,
        lastName: payload.lastName,
        preferredLanguage: payload.preferredLanguage,
        onboardingCompleted: true,
        businessProfileCompleted: true,
        securityQuestion: payload.securityQuestion,
      },
      business: null,
      csrfToken: 'mock-csrf',
    }
    setInMemoryAuth(mockSession.csrfToken, true)
    return mockSession
  }
  const session = await apiRequest<AuthSessionPayload>(API_PATHS.AUTH_REGISTER, {
    method: 'POST',
    body: JSON.stringify(payload),
    skipSessionRedirect: true,
  })
  setInMemoryAuth(session.csrfToken, true)
  return session
}

export async function loginUser(identifier: string, pin: string): Promise<AuthSessionPayload> {
  if (env.useMock) {
    const mockSession: AuthSessionPayload = {
      profile: {
        uid: 'mock-uid',
        ojaTag: 'OJA-MOCK1',
        phoneNumber: identifier,
        firstName: 'Trader',
        lastName: 'Account',
        preferredLanguage: env.defaultLocale,
        onboardingCompleted: true,
        businessProfileCompleted: true,
      },
      business: null,
      csrfToken: 'mock-csrf',
    }
    setInMemoryAuth(mockSession.csrfToken, true)
    return mockSession
  }
  const session = await apiRequest<AuthSessionPayload>(API_PATHS.AUTH_LOGIN, {
    method: 'POST',
    body: JSON.stringify({ identifier, pin }),
    skipSessionRedirect: true,
  })
  setInMemoryAuth(session.csrfToken, true)
  return session
}

export async function fetchSession(): Promise<AuthSessionPayload | null> {
  if (env.useMock) {
    const wasLogged = (await db.settings.get(SETTING_KEYS.WAS_LOGGED_IN))?.value === 'true'
    if (!wasLogged) return null
    const mockSession: AuthSessionPayload = {
      profile: {
        uid: 'mock-uid',
        ojaTag: 'OJA-MOCK1',
        phoneNumber: '',
        firstName: 'Trader',
        lastName: '',
        preferredLanguage: env.defaultLocale,
        onboardingCompleted: true,
        businessProfileCompleted: true,
      },
      business: null,
      csrfToken: 'mock-csrf',
    }
    setInMemoryAuth(mockSession.csrfToken, true)
    return mockSession
  }
  try {
    const session = await apiRequest<AuthSessionPayload>(API_PATHS.AUTH_SESSION, {
      method: 'GET',
      skipSessionRedirect: true,
    })
    setInMemoryAuth(session.csrfToken, true)
    return session
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearInMemoryAuth()
      return null
    }
    throw error
  }
}

export async function logoutUser(): Promise<void> {
  try {
    if (!env.useMock) {
      await apiRequest<{ ok: boolean }>(API_PATHS.AUTH_LOGOUT, {
        method: 'POST',
        skipSessionRedirect: true,
      })
    }
  } finally {
    clearInMemoryAuth()
  }
}

export async function fetchRecoveryQuestions(lang: SupportedLocale): Promise<string[]> {
  if (env.useMock) return []
  const res = await apiRequest<{ questions: string[] }>(
    `${API_PATHS.AUTH_RECOVERY_QUESTIONS}?lang=${encodeURIComponent(lang)}`,
    { method: 'GET', skipSessionRedirect: true },
  )
  return Array.isArray(res.questions) ? res.questions : []
}

export async function lookupRecoveryQuestion(
  identifier: string,
  preferredLanguage: SupportedLocale,
): Promise<{ securityQuestion: string; preferredLanguage: SupportedLocale }> {
  return apiRequest<{ securityQuestion: string; preferredLanguage: SupportedLocale }>(
    API_PATHS.AUTH_RECOVERY_QUESTION,
    {
      method: 'POST',
      body: JSON.stringify({ identifier, preferredLanguage }),
      skipSessionRedirect: true,
    },
  )
}

export async function resetPinWithSecurityAnswer(payload: {
  identifier: string
  securityAnswer: string
  newPin: string
}): Promise<AuthSessionPayload> {
  const session = await apiRequest<AuthSessionPayload>(API_PATHS.AUTH_RECOVERY_RESET, {
    method: 'POST',
    body: JSON.stringify(payload),
    skipSessionRedirect: true,
  })
  setInMemoryAuth(session.csrfToken, true)
  return session
}

function randomPublicCode(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

async function mockSyncReceipts(receipts: Receipt[]): Promise<SyncBatchResultItem[]> {
  const savedCounter = Number((await db.settings.get(SETTING_KEYS.MOCK_RECEIPT_COUNTER))?.value ?? '0')
  let nextNumber = Number.isSafeInteger(savedCounter) && savedCounter >= 0 ? savedCounter : 0
  const results: SyncBatchResultItem[] = receipts.map((receipt) => {
    nextNumber += 1
    return {
      id: receipt.id,
      status: 'created',
      number: `${DEFAULT_RECEIPT_PREFIX}-${new Date(receipt.issuedAt).getFullYear()}-${String(nextNumber).padStart(6, '0')}`,
      publicCode: randomPublicCode(),
      error: null,
    }
  })
  await db.settings.put({ key: SETTING_KEYS.MOCK_RECEIPT_COUNTER, value: String(nextNumber) })
  return results
}

export async function syncReceiptsBatch(receipts: Receipt[]): Promise<SyncBatchResultItem[]> {
  if (env.useMock) return mockSyncReceipts(receipts)
  const payload = {
    receipts: receipts.map((r) => ({
      id: r.id,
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
    })),
  }
  const response = await apiRequest<{ results: SyncBatchResultItem[] }>(
    API_PATHS.PROOF_RECEIPTS_SYNC,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  )
  return response.results
}

export async function voidReceiptRemote(id: string, reason: string): Promise<void> {
  if (env.useMock) return
  await apiRequest<unknown>(API_PATHS.proofReceiptVoid(id), {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export async function logReceiptDeliveryRemote(id: string, channel: DeliveryChannel): Promise<void> {
  if (env.useMock) return
  await apiRequest<unknown>(API_PATHS.proofReceiptDeliveries(id), {
    method: 'POST',
    body: JSON.stringify({ channel }),
  })
}

type BackendBusinessResponse = {
  id: string
  name: string
  phone: string
  email: string
  address: string
  logoData: string
  receiptPrefix: string
}

export async function fetchBusinessRemote(): Promise<BusinessProfile> {
  if (env.useMock) {
    return (
      (await db.business.get(DEFAULT_BUSINESS_ID)) ?? {
        id: DEFAULT_BUSINESS_ID,
        name: '',
        phone: '',
        email: '',
        address: '',
        receiptPrefix: DEFAULT_RECEIPT_PREFIX,
        logoBase64: '',
      }
    )
  }
  const data = await apiRequest<BackendBusinessResponse>(API_PATHS.PROOF_BUSINESS)
  return {
    id: DEFAULT_BUSINESS_ID,
    name: data.name ?? '',
    phone: data.phone ?? '',
    email: data.email ?? '',
    address: data.address ?? '',
    receiptPrefix: data.receiptPrefix || DEFAULT_RECEIPT_PREFIX,
    logoBase64: data.logoData ?? '',
  }
}

export async function updateBusinessRemote(
  profile: Omit<BusinessProfile, 'id'>,
): Promise<BusinessProfile> {
  if (env.useMock) {
    return { ...profile, id: DEFAULT_BUSINESS_ID }
  }
  const data = await apiRequest<BackendBusinessResponse>(API_PATHS.PROOF_BUSINESS, {
    method: 'PUT',
    body: JSON.stringify({
      name: profile.name,
      phone: profile.phone,
      email: profile.email,
      address: profile.address,
      logoData: profile.logoBase64,
      receiptPrefix: profile.receiptPrefix,
    }),
  })
  return {
    id: DEFAULT_BUSINESS_ID,
    name: data.name ?? '',
    phone: data.phone ?? '',
    email: data.email ?? '',
    address: data.address ?? '',
    receiptPrefix: data.receiptPrefix || DEFAULT_RECEIPT_PREFIX,
    logoBase64: data.logoData ?? '',
  }
}

export async function fetchCustomersRemote(q?: string): Promise<Customer[]> {
  if (env.useMock) {
    return db.customers.orderBy('name').toArray()
  }
  const params = new URLSearchParams({ page: '1', pageSize: String(env.pageSize) })
  if (q && q.trim()) params.set('q', q.trim())
  const res = await apiRequest<{ items: Customer[] }>(
    `${API_PATHS.PROOF_CUSTOMERS}?${params.toString()}`,
  )
  return Array.isArray(res.items) ? res.items : []
}

export async function createCustomerRemote(details: {
  name: string
  phone: string
  email: string
}): Promise<Customer> {
  return apiRequest<Customer>(API_PATHS.PROOF_CUSTOMERS, {
    method: 'POST',
    body: JSON.stringify(details),
  })
}

export async function updateCustomerRemote(
  id: string,
  details: { name: string; phone: string; email: string },
): Promise<Customer> {
  return apiRequest<Customer>(API_PATHS.proofCustomerById(id), {
    method: 'PUT',
    body: JSON.stringify(details),
  })
}

export async function fetchReportSummaryRemote(
  period: ReportPeriod,
  date?: string,
): Promise<ReportSummaryData> {
  const params = new URLSearchParams({ period })
  if (date) params.set('date', date)
  return apiRequest<ReportSummaryData>(
    `${API_PATHS.PROOF_REPORTS_SUMMARY}?${params.toString()}`,
  )
}

export async function verifyReceiptByCode(code: string): Promise<VerifyReceiptResponseData> {
  const cleanCode = code.trim().toUpperCase()
  if (!/^[A-Z0-9]{8}$/.test(cleanCode)) {
    return { found: false }
  }
  if (env.useMock) {
    const receipt = await db.receipts.where('publicCode').equals(cleanCode).first()
    if (!receipt) return { found: false }
    const business = await db.business.get(DEFAULT_BUSINESS_ID)
    return {
      found: true,
      status: receipt.status,
      businessName: business?.name ?? '',
      businessLogoData: business?.logoBase64 ?? '',
      customerName: receipt.customerName,
      recordType: receipt.recordType,
      issuedAt: receipt.issuedAt,
      items: receipt.items,
      totalKobo: receiptTotalKobo(receipt.items, receipt.discountKobo),
      amountPaidKobo: receipt.amountPaidKobo,
      voidReason: receipt.status === RECEIPT_STATUSES[1] ? receipt.voidReason : null,
      hashValid: true,
    }
  }

  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), env.requestTimeoutMs)
  try {
    const response = await fetch(API_PATHS.proofVerifyByCode(cleanCode), {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      headers: {
        'Cache-Control': 'no-store',
      },
      signal: controller.signal,
    })
    if (response.status === 404) {
      return { found: false }
    }
    if (!response.ok) {
      throw new ApiError({
        status: response.status,
        code: `HTTP_${response.status}`,
        message: t('errors.api.serverError'),
      })
    }
    return (await response.json()) as VerifyReceiptResponseData
  } finally {
    window.clearTimeout(timeoutId)
  }
}
