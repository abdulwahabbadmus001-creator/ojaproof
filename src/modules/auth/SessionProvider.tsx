import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  clearInMemoryAuth,
  fetchBusinessRemote,
  fetchSession,
  loginUser,
  logoutUser,
  registerUser,
  resetPinWithSecurityAnswer,
  type RegisterPayload,
} from '../../api/client'
import {
  APP_EVENTS,
  CACHE_NAMES,
  DEFAULT_BUSINESS_ID,
  SETTING_KEYS,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../../config/constants'
import { setActiveLocale } from '../../content'
import { db } from '../proof/db/database'
import type { AuthSessionPayload } from '../proof/db/types'
import { triggerSync } from '../proof/sync/engine'
import { SessionContext } from './sessionContext'

function isSupportedLocale(value: string | undefined): value is SupportedLocale {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value))
}

async function clearAllLocalCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  try {
    const keys = await window.caches.keys()
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_NAMES.PREFIX) || key.includes('workbox'))
        .map((key) => window.caches.delete(key)),
    )
  } catch {
    // Ignore cache deletion failures
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSessionPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [wasLoggedIn, setWasLoggedIn] = useState(false)
  const [requiresSignIn, setRequiresSignIn] = useState(false)
  const [lastBusinessName, setLastBusinessName] = useState('')
  const [lastUserIdentifier, setLastUserIdentifier] = useState('')

  const persistSessionMetadata = useCallback(async (nextSession: AuthSessionPayload) => {
    const fallbackName =
      nextSession.business?.businessName ||
      `${nextSession.profile.firstName} ${nextSession.profile.lastName}`.trim()

    await db.settings.bulkPut([
      { key: SETTING_KEYS.WAS_LOGGED_IN, value: 'true' },
      {
        key: SETTING_KEYS.LAST_USER_IDENTIFIER,
        value: nextSession.profile.phoneNumber || nextSession.profile.ojaTag,
      },
    ])
    setWasLoggedIn(true)
    setLastUserIdentifier(nextSession.profile.phoneNumber || nextSession.profile.ojaTag)

    if (isSupportedLocale(nextSession.profile.preferredLanguage)) {
      await db.settings.put({
        key: SETTING_KEYS.LOCALE,
        value: nextSession.profile.preferredLanguage,
      })
      setActiveLocale(nextSession.profile.preferredLanguage)
    }

    try {
      const remoteBusiness = await fetchBusinessRemote()
      const resolvedName = remoteBusiness.name || fallbackName
      await db.business.put({
        ...remoteBusiness,
        id: DEFAULT_BUSINESS_ID,
        name: resolvedName,
      })
      if (resolvedName) {
        await db.settings.put({
          key: SETTING_KEYS.LAST_BUSINESS_NAME,
          value: resolvedName,
        })
        setLastBusinessName(resolvedName)
      }
    } catch {
      if (fallbackName) {
        await db.settings.put({
          key: SETTING_KEYS.LAST_BUSINESS_NAME,
          value: fallbackName,
        })
        setLastBusinessName(fallbackName)
      }
    }

    window.dispatchEvent(new Event(APP_EVENTS.DATA_CHANGE))
    triggerSync()
  }, [])

  const loadLocalFlags = useCallback(async (): Promise<boolean> => {
    const [wasLoggedSetting, businessNameSetting, identifierSetting, localeSetting, localBiz] =
      await Promise.all([
        db.settings.get(SETTING_KEYS.WAS_LOGGED_IN),
        db.settings.get(SETTING_KEYS.LAST_BUSINESS_NAME),
        db.settings.get(SETTING_KEYS.LAST_USER_IDENTIFIER),
        db.settings.get(SETTING_KEYS.LOCALE),
        db.business.get(DEFAULT_BUSINESS_ID),
      ])

    const hadLoggedInSession = wasLoggedSetting?.value === 'true'
    setWasLoggedIn(hadLoggedInSession)
    setLastBusinessName(businessNameSetting?.value || localBiz?.name || '')
    setLastUserIdentifier(identifierSetting?.value || '')
    if (isSupportedLocale(localeSetting?.value)) {
      setActiveLocale(localeSetting.value)
    }
    return hadLoggedInSession
  }, [])

  const refreshSession = useCallback(async () => {
    try {
      const active = await fetchSession()
      setSession(active)
      setRequiresSignIn(!active && wasLoggedIn)
      if (active) {
        await persistSessionMetadata(active)
      }
    } catch {
      // Network error while offline: keep existing local flags so offline mode works seamlessly
    }
  }, [persistSessionMetadata, wasLoggedIn])

  useEffect(() => {
    let active = true
    async function initialize() {
      const hadLoggedInSession = await loadLocalFlags()
      try {
        const currentSession = await fetchSession()
        if (!active) return
        setSession(currentSession)
        setRequiresSignIn(hadLoggedInSession && !currentSession)
        if (currentSession) {
          await persistSessionMetadata(currentSession)
        }
      } catch {
        // Offline at startup — allow offline access if wasLoggedIn is true
        setRequiresSignIn(false)
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()

    function handleSessionExpired() {
      clearInMemoryAuth()
      setSession(null)
      setRequiresSignIn(true)
    }

    function handleDataChange() {
      void loadLocalFlags()
    }

    window.addEventListener(APP_EVENTS.SESSION_EXPIRED, handleSessionExpired)
    window.addEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.SESSION_EXPIRED, handleSessionExpired)
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    }
  }, [loadLocalFlags, persistSessionMetadata])

  const signIn = useCallback(
    async (identifier: string, pin: string): Promise<AuthSessionPayload> => {
      const nextSession = await loginUser(identifier.trim(), pin)
      setSession(nextSession)
      setRequiresSignIn(false)
      await persistSessionMetadata(nextSession)
      return nextSession
    },
    [persistSessionMetadata],
  )

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthSessionPayload> => {
      const nextSession = await registerUser(payload)
      setSession(nextSession)
      setRequiresSignIn(false)
      await persistSessionMetadata(nextSession)
      return nextSession
    },
    [persistSessionMetadata],
  )

  const resetPin = useCallback(
    async (payload: {
      identifier: string
      securityAnswer: string
      newPin: string
    }): Promise<AuthSessionPayload> => {
      const nextSession = await resetPinWithSecurityAnswer(payload)
      setSession(nextSession)
      setRequiresSignIn(false)
      await persistSessionMetadata(nextSession)
      return nextSession
    },
    [persistSessionMetadata],
  )

  const signOut = useCallback(async (eraseLocalData: boolean): Promise<void> => {
    try {
      await logoutUser()
    } catch {
      clearInMemoryAuth()
    }
    setSession(null)
    setRequiresSignIn(true)

    if (eraseLocalData) {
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
      await clearAllLocalCaches()
      setWasLoggedIn(false)
      setRequiresSignIn(false)
      setLastBusinessName('')
      setLastUserIdentifier('')
    }
    window.dispatchEvent(new Event(APP_EVENTS.DATA_CHANGE))
  }, [])

  return (
    <SessionContext.Provider
      value={{
        session,
        loading,
        wasLoggedIn,
        requiresSignIn,
        lastBusinessName,
        lastUserIdentifier,
        signIn,
        register,
        resetPin,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  )
}
