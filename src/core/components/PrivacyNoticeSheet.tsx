import { ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES, SETTING_KEYS, VERSIONS } from '../../config/constants'
import { env } from '../../config/env'
import { t } from '../../content'
import { getSetting, saveSetting } from '../../modules/proof/db/repository'
import { BottomSheet } from './BottomSheet'

export function PrivacyNoticeSheet() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let active = true
    void getSetting(SETTING_KEYS.PRIVACY_NOTICE_VERSION).then((acceptedVersion) => {
      if (!active) return
      if (acceptedVersion !== VERSIONS.PRIVACY_NOTICE_VERSION) {
        setOpen(true)
      }
    })
    return () => {
      active = false
    }
  }, [])

  async function handleAccept(): Promise<void> {
    await saveSetting(SETTING_KEYS.PRIVACY_NOTICE_VERSION, VERSIONS.PRIVACY_NOTICE_VERSION)
    await saveSetting(SETTING_KEYS.PRIVACY_NOTICE_ACCEPTED_AT, new Date().toISOString())
    setOpen(false)
  }

  return (
    <BottomSheet
      open={open}
      onClose={() => void handleAccept()}
      title={t('privacy.firstRunNotice.title', { appName: env.appName })}
    >
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>
          {t('privacy.firstRunNotice.body')}
        </p>

        <div className="glass-panel stack" style={{ padding: '0.85rem', gap: '0.55rem' }}>
          <div className="row" style={{ alignItems: 'flex-start', gap: '0.55rem' }}>
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span style={{ fontSize: '0.9rem' }}>{t('privacy.firstRunNotice.localBullet')}</span>
          </div>
          <div className="row" style={{ alignItems: 'flex-start', gap: '0.55rem' }}>
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
            <span style={{ fontSize: '0.9rem' }}>{t('privacy.firstRunNotice.syncBullet')}</span>
          </div>
        </div>

        <div className="row" style={{ justifyContent: 'center', gap: '1rem' }}>
          <Link to={ROUTES.PRIVACY} className="small-link" onClick={() => setOpen(false)}>
            {t('privacy.firstRunNotice.privacyLink')}
          </Link>
          <Link to={ROUTES.TERMS} className="small-link" onClick={() => setOpen(false)}>
            {t('privacy.firstRunNotice.termsLink')}
          </Link>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => void handleAccept()}
        >
          {t('privacy.firstRunNotice.acceptButton')}
        </button>
      </div>
    </BottomSheet>
  )
}
