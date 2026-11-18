import { Compass, PlusSquare, Share, CheckCircle2 } from 'lucide-react'
import { t } from '../../content'
import { BottomSheet } from '../components/BottomSheet'
import { GlassButton } from '../components/GlassButton'

type IosInstallSheetProps = {
  open: boolean
  onClose: () => void
  isIosSafari: boolean
}

export function IosInstallSheet({
  open,
  onClose,
  isIosSafari,
}: IosInstallSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('common.pwa.iosSheetTitle')}
    >
      <div className="stack">
        <div>
          <h2 className="section-title" style={{ margin: 0 }}>
            {t('common.pwa.iosHeading')}
          </h2>
          <p className="muted" style={{ margin: '0.35rem 0 0', fontSize: '0.84rem' }}>
            {isIosSafari
              ? t('common.pwa.iosSafariHint')
              : t('common.pwa.iosOtherBrowserWarning')}
          </p>
        </div>

        {!isIosSafari && (
          <div className="send-notice row" style={{ gap: '0.6rem' }}>
            <Compass size={18} />
            <span>{t('common.pwa.iosOtherBrowserWarning')}</span>
          </div>
        )}

        <div className="stack" style={{ gap: '0.65rem' }}>
          <div className="glass-panel row" style={{ padding: '0.75rem 0.85rem', gap: '0.75rem' }}>
            <div className="more-icon" style={{ width: 40, height: 40 }}>
              <Share size={18} />
            </div>
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{t('common.pwa.iosStep1Title')}</strong>
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                {t('common.pwa.iosStep1Body')}
              </span>
            </div>
          </div>

          <div className="glass-panel row" style={{ padding: '0.75rem 0.85rem', gap: '0.75rem' }}>
            <div className="more-icon" style={{ width: 40, height: 40 }}>
              <PlusSquare size={18} />
            </div>
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{t('common.pwa.iosStep2Title')}</strong>
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                {t('common.pwa.iosStep2Body')}
              </span>
            </div>
          </div>

          <div className="glass-panel row" style={{ padding: '0.75rem 0.85rem', gap: '0.75rem' }}>
            <div className="more-icon" style={{ width: 40, height: 40 }}>
              <CheckCircle2 size={18} />
            </div>
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>{t('common.pwa.iosStep3Title')}</strong>
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                {t('common.pwa.iosStep3Body')}
              </span>
            </div>
          </div>
        </div>

        <GlassButton variant="primary" onClick={onClose}>
          {t('common.pwa.iosGotItButton')}
        </GlassButton>
      </div>
    </BottomSheet>
  )
}
