import { SUPPORTED_LOCALES, type SupportedLocale } from './constants'

export type AppEnvConfig = {
  appName: string
  publicBaseUrl: string
  supportEmail: string
  ojaflowUrl: string
  useMock: boolean
  requestTimeoutMs: number
  syncBatchSize: number
  pageSize: number
  maxLogoKb: number
  exportFilenamePrefix: string
  defaultLocale: SupportedLocale
  isDev: boolean
  enablePwaDev: boolean
}

export type EnvValidationResult = {
  valid: boolean
  missingKeys: string[]
  config: AppEnvConfig
}

const REQUIRED_ENV_KEYS = [
  'VITE_APP_NAME',
  'VITE_PUBLIC_BASE_URL',
  'VITE_SUPPORT_EMAIL',
  'VITE_USE_MOCK',
  'VITE_REQUEST_TIMEOUT_MS',
  'VITE_SYNC_BATCH_SIZE',
  'VITE_PAGE_SIZE',
  'VITE_MAX_LOGO_KB',
  'VITE_EXPORT_FILENAME_PREFIX',
  'VITE_DEFAULT_LOCALE',
] as const

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): { value: number; ok: boolean } {
  if (!raw || !raw.trim()) return { value: fallback, ok: false }
  const parsed = Number(raw.trim())
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    return { value: fallback, ok: false }
  }
  return { value: parsed, ok: true }
}

function parseLocale(raw: string | undefined): { value: SupportedLocale; ok: boolean } {
  const cleaned = (raw ?? '').trim().toLowerCase()
  const found = SUPPORTED_LOCALES.find((item) => item === cleaned)
  if (!found) return { value: 'en', ok: false }
  return { value: found, ok: true }
}

function readAndValidateEnv(): EnvValidationResult {
  const rawEnv = import.meta.env as Record<string, string | boolean | undefined>
  const missingKeys: string[] = []

  for (const key of REQUIRED_ENV_KEYS) {
    const val = rawEnv[key]
    if (typeof val !== 'string' || !val.trim()) {
      missingKeys.push(key)
    }
  }

  const appName = (String(rawEnv.VITE_APP_NAME ?? '')).trim() || 'OjaProof'
  const publicBaseUrl = ((String(rawEnv.VITE_PUBLIC_BASE_URL ?? '')).trim() || window.location.origin).replace(/\/$/, '')
  const supportEmail = (String(rawEnv.VITE_SUPPORT_EMAIL ?? '')).trim()
  const ojaflowUrl = (String(rawEnv.VITE_OJAFLOW_URL ?? '')).trim()
  const rawUseMock = (String(rawEnv.VITE_USE_MOCK ?? '')).trim().toLowerCase()
  if (rawUseMock !== 'true' && rawUseMock !== 'false' && !missingKeys.includes('VITE_USE_MOCK')) {
    missingKeys.push('VITE_USE_MOCK')
  }
  const useMock = rawUseMock === 'true'

  const timeoutCheck = parsePositiveInt(
    typeof rawEnv.VITE_REQUEST_TIMEOUT_MS === 'string' ? rawEnv.VITE_REQUEST_TIMEOUT_MS : undefined,
    15000,
    1000,
    120000,
  )
  if (!timeoutCheck.ok && !missingKeys.includes('VITE_REQUEST_TIMEOUT_MS')) {
    missingKeys.push('VITE_REQUEST_TIMEOUT_MS')
  }

  const batchCheck = parsePositiveInt(
    typeof rawEnv.VITE_SYNC_BATCH_SIZE === 'string' ? rawEnv.VITE_SYNC_BATCH_SIZE : undefined,
    25,
    1,
    50,
  )
  if (!batchCheck.ok && !missingKeys.includes('VITE_SYNC_BATCH_SIZE')) {
    missingKeys.push('VITE_SYNC_BATCH_SIZE')
  }

  const pageCheck = parsePositiveInt(
    typeof rawEnv.VITE_PAGE_SIZE === 'string' ? rawEnv.VITE_PAGE_SIZE : undefined,
    20,
    1,
    50,
  )
  if (!pageCheck.ok && !missingKeys.includes('VITE_PAGE_SIZE')) {
    missingKeys.push('VITE_PAGE_SIZE')
  }

  const logoCheck = parsePositiveInt(
    typeof rawEnv.VITE_MAX_LOGO_KB === 'string' ? rawEnv.VITE_MAX_LOGO_KB : undefined,
    200,
    10,
    200,
  )
  if (!logoCheck.ok && !missingKeys.includes('VITE_MAX_LOGO_KB')) {
    missingKeys.push('VITE_MAX_LOGO_KB')
  }

  const exportFilenamePrefix = (String(rawEnv.VITE_EXPORT_FILENAME_PREFIX ?? '')).trim() || 'ojaproof'
  const localeCheck = parseLocale(
    typeof rawEnv.VITE_DEFAULT_LOCALE === 'string' ? rawEnv.VITE_DEFAULT_LOCALE : undefined,
  )
  if (!localeCheck.ok && !missingKeys.includes('VITE_DEFAULT_LOCALE')) {
    missingKeys.push('VITE_DEFAULT_LOCALE')
  }

  const isDev = Boolean(import.meta.env.DEV)
  const enablePwaDev = String(rawEnv.VITE_PWA_DEV ?? '').trim().toLowerCase() === 'true'

  return {
    valid: missingKeys.length === 0,
    missingKeys,
    config: {
      appName,
      publicBaseUrl,
      supportEmail,
      ojaflowUrl,
      useMock,
      requestTimeoutMs: timeoutCheck.value,
      syncBatchSize: batchCheck.value,
      pageSize: pageCheck.value,
      maxLogoKb: logoCheck.value,
      exportFilenamePrefix,
      defaultLocale: localeCheck.value,
      isDev,
      enablePwaDev,
    },
  }
}

export const envValidation: EnvValidationResult = readAndValidateEnv()
export const env: AppEnvConfig = envValidation.config
