import { SUPPORTED_LOCALES, type SupportedLocale } from '../config/constants'
import { env } from '../config/env'

import enAuth from './en/auth.json'
import enCommon from './en/common.json'
import enCustomers from './en/customers.json'
import enErrors from './en/errors.json'
import enFaq from './en/faq.json'
import enHistory from './en/history.json'
import enLanding from './en/landing.json'
import enPrivacy from './en/privacy.json'
import enReceipt from './en/receipt.json'
import enReports from './en/reports.json'
import enSend from './en/send.json'
import enSettings from './en/settings.json'
import enTerms from './en/terms.json'
import enVerify from './en/verify.json'

import haAuth from './ha/auth.json'
import haCommon from './ha/common.json'
import haCustomers from './ha/customers.json'
import haErrors from './ha/errors.json'
import haFaq from './ha/faq.json'
import haHistory from './ha/history.json'
import haLanding from './ha/landing.json'
import haPrivacy from './ha/privacy.json'
import haReceipt from './ha/receipt.json'
import haReports from './ha/reports.json'
import haSend from './ha/send.json'
import haSettings from './ha/settings.json'
import haTerms from './ha/terms.json'
import haVerify from './ha/verify.json'

import igAuth from './ig/auth.json'
import igCommon from './ig/common.json'
import igCustomers from './ig/customers.json'
import igErrors from './ig/errors.json'
import igFaq from './ig/faq.json'
import igHistory from './ig/history.json'
import igLanding from './ig/landing.json'
import igPrivacy from './ig/privacy.json'
import igReceipt from './ig/receipt.json'
import igReports from './ig/reports.json'
import igSend from './ig/send.json'
import igSettings from './ig/settings.json'
import igTerms from './ig/terms.json'
import igVerify from './ig/verify.json'

import pcmAuth from './pcm/auth.json'
import pcmCommon from './pcm/common.json'
import pcmCustomers from './pcm/customers.json'
import pcmErrors from './pcm/errors.json'
import pcmFaq from './pcm/faq.json'
import pcmHistory from './pcm/history.json'
import pcmLanding from './pcm/landing.json'
import pcmPrivacy from './pcm/privacy.json'
import pcmReceipt from './pcm/receipt.json'
import pcmReports from './pcm/reports.json'
import pcmSend from './pcm/send.json'
import pcmSettings from './pcm/settings.json'
import pcmTerms from './pcm/terms.json'
import pcmVerify from './pcm/verify.json'

import yoAuth from './yo/auth.json'
import yoCommon from './yo/common.json'
import yoCustomers from './yo/customers.json'
import yoErrors from './yo/errors.json'
import yoFaq from './yo/faq.json'
import yoHistory from './yo/history.json'
import yoLanding from './yo/landing.json'
import yoPrivacy from './yo/privacy.json'
import yoReceipt from './yo/receipt.json'
import yoReports from './yo/reports.json'
import yoSend from './yo/send.json'
import yoSettings from './yo/settings.json'
import yoTerms from './yo/terms.json'
import yoVerify from './yo/verify.json'

export type ContentTree = {
  common: typeof enCommon
  auth: typeof enAuth
  receipt: typeof enReceipt
  send: typeof enSend
  history: typeof enHistory
  customers: typeof enCustomers
  reports: typeof enReports
  settings: typeof enSettings
  privacy: typeof enPrivacy
  terms: typeof enTerms
  faq: typeof enFaq
  errors: typeof enErrors
  verify: typeof enVerify
  landing: typeof enLanding
}

export type FaqItem = {
  id: string
  category: keyof typeof enFaq.categories
  question: string
  answer: string
}

export type LegalSection = {
  title: string
  body: string
}

type PluralForms = {
  zero?: string
  one: string
  other: string
}

const enBundle: ContentTree = {
  common: enCommon,
  auth: enAuth,
  receipt: enReceipt,
  send: enSend,
  history: enHistory,
  customers: enCustomers,
  reports: enReports,
  settings: enSettings,
  privacy: enPrivacy,
  terms: enTerms,
  faq: enFaq,
  errors: enErrors,
  verify: enVerify,
  landing: enLanding,
}

const localeBundles: Record<SupportedLocale, Record<string, unknown>> = {
  en: enBundle as unknown as Record<string, unknown>,
  pcm: {
    common: pcmCommon,
    auth: pcmAuth,
    receipt: pcmReceipt,
    send: pcmSend,
    history: pcmHistory,
    customers: pcmCustomers,
    reports: pcmReports,
    settings: pcmSettings,
    privacy: pcmPrivacy,
    terms: pcmTerms,
    faq: pcmFaq,
    errors: pcmErrors,
    verify: pcmVerify,
    landing: pcmLanding,
  },
  yo: {
    common: yoCommon,
    auth: yoAuth,
    receipt: yoReceipt,
    send: yoSend,
    history: yoHistory,
    customers: yoCustomers,
    reports: yoReports,
    settings: yoSettings,
    privacy: yoPrivacy,
    terms: yoTerms,
    faq: yoFaq,
    errors: yoErrors,
    verify: yoVerify,
    landing: yoLanding,
  },
  ha: {
    common: haCommon,
    auth: haAuth,
    receipt: haReceipt,
    send: haSend,
    history: haHistory,
    customers: haCustomers,
    reports: haReports,
    settings: haSettings,
    privacy: haPrivacy,
    terms: haTerms,
    faq: haFaq,
    errors: haErrors,
    verify: haVerify,
    landing: haLanding,
  },
  ig: {
    common: igCommon,
    auth: igAuth,
    receipt: igReceipt,
    send: igSend,
    history: igHistory,
    customers: igCustomers,
    reports: igReports,
    settings: igSettings,
    privacy: igPrivacy,
    terms: igTerms,
    faq: igFaq,
    errors: igErrors,
    verify: igVerify,
    landing: igLanding,
  },
}

let activeLocale: SupportedLocale = env.defaultLocale
const warnedMissingKeys = new Set<string>()

function warnMissingKeyOnce(key: string): void {
  if (!env.isDev || warnedMissingKeys.has(key)) {
    return
  }
  warnedMissingKeys.add(key)
  console.warn(`[i18n] Missing translation key: "${key}"`)
}

export function getActiveLocale(): SupportedLocale {
  return activeLocale
}

export function setActiveLocale(locale: string): void {
  const match = SUPPORTED_LOCALES.find((item) => item === locale)
  activeLocale = match ?? env.defaultLocale
}

function lookupPath(source: Record<string, unknown>, dottedKey: string): unknown {
  const parts = dottedKey.split('.')
  let cursor: unknown = source
  for (const part of parts) {
    if (typeof cursor !== 'object' || cursor === null || !(part in cursor)) {
      return undefined
    }
    cursor = (cursor as Record<string, unknown>)[part]
  }
  return cursor
}

function isPluralForms(val: unknown): val is PluralForms {
  if (typeof val !== 'object' || val === null) return false
  const rec = val as Record<string, unknown>
  return typeof rec.one === 'string' && typeof rec.other === 'string'
}

function resolveTemplate(
  raw: unknown,
  params?: Record<string, string | number>,
): string | undefined {
  if (typeof raw === 'string' && raw.length > 0) {
    return raw
  }
  if (isPluralForms(raw)) {
    const count = typeof params?.count === 'number' ? params.count : undefined
    if (count === 0 && typeof raw.zero === 'string') return raw.zero
    if (count === 1) return raw.one
    return raw.other
  }
  return undefined
}

export function t(
  key: string,
  params?: Record<string, string | number>,
  localeOverride?: SupportedLocale,
): string {
  const targetLocale = localeOverride ?? activeLocale
  const primaryTemplate = resolveTemplate(
    lookupPath(localeBundles[targetLocale], key),
    params,
  )

  const fallbackLocale: SupportedLocale = SUPPORTED_LOCALES.includes(env.defaultLocale)
    ? env.defaultLocale
    : 'en'

  const fallbackTemplate =
    primaryTemplate ??
    resolveTemplate(lookupPath(localeBundles[fallbackLocale], key), params) ??
    resolveTemplate(lookupPath(localeBundles.en, key), params)

  if (fallbackTemplate === undefined) {
    warnMissingKeyOnce(key)
    return env.isDev ? `[[missing:${key}]]` : key
  }

  if (!params) return fallbackTemplate

  return fallbackTemplate.replace(/\{\{(\w+)\}\}/g, (_match, token: string) => {
    const replacement = params[token]
    return replacement !== undefined ? String(replacement) : ''
  })
}

export function getFaqData(): {
  categories: Record<string, string>
  entries: ReadonlyArray<FaqItem>
} {
  return {
    categories: enFaq.categories,
    entries: enFaq.items as ReadonlyArray<FaqItem>,
  }
}

export function getLandingData(): typeof enLanding {
  return enLanding
}

export function getLegalSections(kind: 'privacy' | 'terms'): Record<string, LegalSection> {
  return kind === 'privacy'
    ? (enPrivacy.sections as Record<string, LegalSection>)
    : (enTerms.sections as Record<string, LegalSection>)
}
