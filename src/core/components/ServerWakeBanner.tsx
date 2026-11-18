import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { pingHealth } from '../../api/client'
import { env } from '../../config/env'
import { t } from '../../content'
import { GlassCard } from './GlassCard'

export function ServerWakeBanner() {
  const [showWakeBanner, setShowWakeBanner] = useState(false)

  useEffect(() => {
    if (env.useMock) return
    let active = true
    let bannerTimer: number | undefined
    let retryTimer: number | undefined
    let attempt = 0

    const runCheck = async () => {
      if (!navigator.onLine) {
        if (active) setShowWakeBanner(false)
        return
      }
      if (attempt === 0 && bannerTimer === undefined) {
        bannerTimer = window.setTimeout(() => {
          if (active && navigator.onLine) setShowWakeBanner(true)
        }, 3000)
      }

      const healthy = await pingHealth()
      if (!active) return

      if (healthy) {
        if (bannerTimer !== undefined) window.clearTimeout(bannerTimer)
        setShowWakeBanner(false)
        return
      }

      attempt += 1
      if (attempt <= 6) {
        const delayMs = Math.min(1500 * 2 ** (attempt - 1), 15000)
        retryTimer = window.setTimeout(() => {
          void runCheck()
        }, delayMs)
      } else {
        setShowWakeBanner(false)
      }
    }

    const handleOnline = () => {
      attempt = 0
      void runCheck()
    }
    const handleOffline = () => {
      if (bannerTimer !== undefined) window.clearTimeout(bannerTimer)
      setShowWakeBanner(false)
    }

    void runCheck()
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      active = false
      if (bannerTimer !== undefined) window.clearTimeout(bannerTimer)
      if (retryTimer !== undefined) window.clearTimeout(retryTimer)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (!showWakeBanner) return null

  return (
    <GlassCard className="sync-banner wake-banner" role="status">
      <Loader2 className="spin-icon" size={16} />
      <span>{t('common.status.wakingServer')}</span>
    </GlassCard>
  )
}
