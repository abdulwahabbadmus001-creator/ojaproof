import { useCallback, useEffect, useState } from 'react'
import { APP_EVENTS, PWA_CONFIG, SETTING_KEYS } from '../../config/constants'
import { getAllReceipts, getSetting, saveSetting } from '../../modules/proof/db/repository'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

let deferredPromptGlobal: BeforeInstallPromptEvent | null = null
let openCountIncremented = false
const promptListeners = new Set<() => void>()

function notifyListeners(): void {
  for (const listener of promptListeners) {
    listener()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault()
    deferredPromptGlobal = event as BeforeInstallPromptEvent
    notifyListeners()
  })

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null
    notifyListeners()
  })
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  const iosStandalone =
    typeof navigator !== 'undefined' &&
    'standalone' in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return mediaStandalone || iosStandalone
}

function detectIos(): { isIos: boolean; isIosSafari: boolean } {
  if (typeof navigator === 'undefined') {
    return { isIos: false, isIosSafari: false }
  }
  const ua = navigator.userAgent || ''
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (!isIosDevice) {
    return { isIos: false, isIosSafari: false }
  }
  const isSafari =
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|OPiOS|EdgiOS|DuckDuckGo|GSA/i.test(ua)
  return { isIos: true, isIosSafari: isSafari }
}

export type UseInstallPromptResult = {
  canInstall: boolean
  isInstalled: boolean
  isIos: boolean
  isIosSafari: boolean
  shouldShowHomeCard: boolean
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  dismissHomeCard: () => Promise<void>
}

export function useInstallPrompt(): UseInstallPromptResult {
  const [hasPrompt, setHasPrompt] = useState<boolean>(Boolean(deferredPromptGlobal))
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMode())
  const [{ isIos, isIosSafari }] = useState(() => detectIos())
  const [eligibleForHomeCard, setEligibleForHomeCard] = useState(false)

  useEffect(() => {
    let active = true

    const syncState = () => {
      if (!active) return
      setHasPrompt(Boolean(deferredPromptGlobal))
      setIsInstalled(isStandaloneMode())
    }
    promptListeners.add(syncState)

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null
    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncState)
    }

    const checkEligibility = async () => {
      try {
        if (!openCountIncremented) {
          openCountIncremented = true
          const rawCount = await getSetting(SETTING_KEYS.APP_OPEN_COUNT)
          const nextCount = (Number(rawCount || '0') || 0) + 1
          await saveSetting(SETTING_KEYS.APP_OPEN_COUNT, String(nextCount))
        }

        const [rawCount, rawDismissedUntil, receipts] = await Promise.all([
          getSetting(SETTING_KEYS.APP_OPEN_COUNT),
          getSetting(SETTING_KEYS.INSTALL_DISMISSED_UNTIL),
          getAllReceipts(),
        ])

        if (!active) return

        const openCount = Number(rawCount || '0') || 0
        const dismissedUntil = Number(rawDismissedUntil || '0') || 0
        if (dismissedUntil > Date.now()) {
          setEligibleForHomeCard(false)
          return
        }

        const qualifies =
          receipts.length >= 1 || openCount >= PWA_CONFIG.INSTALL_MIN_OPENS
        setEligibleForHomeCard(qualifies)
      } catch {
        if (active) {
          setEligibleForHomeCard(false)
        }
      }
    }

    const handleDataChange = () => {
      void checkEligibility()
    }
    void checkEligibility()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)

    return () => {
      active = false
      promptListeners.delete(syncState)
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', syncState)
      }
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    if (!deferredPromptGlobal) {
      return 'unavailable'
    }
    const promptEvent = deferredPromptGlobal
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === 'accepted') {
      deferredPromptGlobal = null
      notifyListeners()
    }
    return choice.outcome
  }, [])

  const dismissHomeCard = useCallback(async (): Promise<void> => {
    const until =
      Date.now() + PWA_CONFIG.INSTALL_DISMISS_DAYS * 24 * 60 * 60 * 1000
    await saveSetting(SETTING_KEYS.INSTALL_DISMISSED_UNTIL, String(until))
    setEligibleForHomeCard(false)
  }, [])

  const canInstall = !isInstalled && hasPrompt
  const shouldShowHomeCard =
    !isInstalled && (canInstall || isIos) && eligibleForHomeCard

  return {
    canInstall,
    isInstalled,
    isIos,
    isIosSafari,
    shouldShowHomeCard,
    promptInstall,
    dismissHomeCard,
  }
}
