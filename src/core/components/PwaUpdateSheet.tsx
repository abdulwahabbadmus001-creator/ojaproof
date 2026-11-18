import { RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { CACHE_NAMES } from '../../config/constants'
import { t } from '../../content'

async function pruneOutdatedVersionedCaches(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  const activeNames = new Set<string>([
    CACHE_NAMES.APP_SHELL,
    CACHE_NAMES.FONTS,
    CACHE_NAMES.ICONS,
  ])
  try {
    const keys = await window.caches.keys()
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_NAMES.PREFIX) && !activeNames.has(key))
        .map((key) => window.caches.delete(key)),
    )
  } catch {
    // Ignore cache cleanup errors
  }
}

export function PwaUpdateSheet() {
  const [needRefresh, setNeedRefresh] = useState(false)
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null)

  useEffect(() => {
    void pruneOutdatedVersionedCaches()
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true)
      },
    })
    updateFnRef.current = updateSW
  }, [])

  if (!needRefresh) return null

  async function handleReload(): Promise<void> {
    await pruneOutdatedVersionedCaches()
    if (updateFnRef.current) {
      await updateFnRef.current(true)
    } else {
      window.location.reload()
    }
  }

  return (
    <div className="pwa-update-banner glass-panel" role="status" aria-live="polite">
      <div className="stack" style={{ gap: '0.2rem' }}>
        <strong style={{ fontSize: '0.9rem' }}>{t('common.banners.updateReadyTitle')}</strong>
        <span className="muted" style={{ fontSize: '0.82rem' }}>
          {t('common.banners.updateReadyBody')}
        </span>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        style={{ minHeight: '36px', padding: '0.4rem 0.75rem' }}
        onClick={() => void handleReload()}
      >
        <RefreshCw size={15} /> {t('common.banners.updateReadyAction')}
      </button>
    </div>
  )
}
