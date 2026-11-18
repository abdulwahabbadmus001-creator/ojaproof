import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t } from '../../content'

export function OfflineBadge() {
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return online ? null : (
    <span className="offline-badge">
      <WifiOff size={14} /> {t('common.status.offline')}
    </span>
  )
}
