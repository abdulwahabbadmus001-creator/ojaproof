import { Download, Smartphone, X } from 'lucide-react'
import { useState } from 'react'
import { t } from '../../content'
import { GlassButton } from '../components/GlassButton'
import { GlassCard } from '../components/GlassCard'
import { IosInstallSheet } from './IosInstallSheet'
import { useInstallPrompt } from './useInstallPrompt'

export function InstallPromptCard() {
  const {
    canInstall,
    isIos,
    isIosSafari,
    shouldShowHomeCard,
    promptInstall,
    dismissHomeCard,
  } = useInstallPrompt()
  const [iosSheetOpen, setIosSheetOpen] = useState(false)

  if (!shouldShowHomeCard) {
    return null
  }

  const handleInstallClick = async () => {
    if (canInstall) {
      await promptInstall()
    } else if (isIos) {
      setIosSheetOpen(true)
    }
  }

  return (
    <>
      <GlassCard className="install-prompt-card">
        <div className="install-prompt-header">
          <div className="more-icon">
            <Smartphone size={20} />
          </div>
          <div className="install-prompt-copy">
            <strong>{t('common.pwa.installCardTitle')}</strong>
            <p className="muted">{t('common.pwa.installCardSubtitle')}</p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t('common.pwa.installDismissButton')}
            onClick={() => {
              void dismissHomeCard()
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="install-prompt-actions">
          <GlassButton
            variant="primary"
            onClick={() => {
              void handleInstallClick()
            }}
          >
            <Download size={16} />
            <span>{t('common.pwa.installButton')}</span>
          </GlassButton>
          <GlassButton
            variant="quiet"
            onClick={() => {
              void dismissHomeCard()
            }}
          >
            {t('common.pwa.installDismissButton')}
          </GlassButton>
        </div>
      </GlassCard>

      <IosInstallSheet
        open={iosSheetOpen}
        onClose={() => setIosSheetOpen(false)}
        isIosSafari={isIosSafari}
      />
    </>
  )
}
