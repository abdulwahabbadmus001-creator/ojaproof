import {
  ArrowRight,
  BarChart3,
  Building2,
  CircleHelp,
  Download,
  FileText,
  Settings2,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../config/constants'
import { t } from '../../../content'
import { GlassCard } from '../../../core/components/GlassCard'
import { LargeTitle } from '../../../core/components/LargeTitle'
import { IosInstallSheet } from '../../../core/pwa/IosInstallSheet'
import { useInstallPrompt } from '../../../core/pwa/useInstallPrompt'

export function MoreScreen() {
  const { canInstall, isInstalled, isIos, isIosSafari, promptInstall } = useInstallPrompt()
  const [iosSheetOpen, setIosSheetOpen] = useState(false)

  const moreItems = [
    {
      to: ROUTES.BUSINESS,
      title: t('settings.more.businessTitle'),
      description: t('settings.more.businessDesc'),
      icon: Building2,
    },
    {
      to: ROUTES.REPORTS,
      title: t('settings.more.reportsTitle'),
      description: t('settings.more.reportsDesc'),
      icon: BarChart3,
    },
    {
      to: ROUTES.SETTINGS,
      title: t('settings.more.settingsTitle'),
      description: t('settings.more.settingsDesc'),
      icon: Settings2,
    },
    {
      to: ROUTES.FAQ,
      title: t('settings.more.faqTitle'),
      description: t('settings.more.faqDesc'),
      icon: CircleHelp,
    },
    {
      to: ROUTES.ABOUT,
      title: t('landing.nav.about'),
      description: t('landing.nav.aboutDescription'),
      icon: ShieldCheck,
    },
    {
      to: ROUTES.PRIVACY,
      title: t('settings.more.privacyTitle'),
      description: t('settings.more.privacyDesc'),
      icon: ShieldCheck,
    },
    {
      to: ROUTES.TERMS,
      title: t('settings.more.termsTitle'),
      description: t('settings.more.termsDesc'),
      icon: FileText,
    },
  ]

  const showInstallRow = !isInstalled && (canInstall || isIos)

  const handleInstallRowClick = async () => {
    if (canInstall) {
      await promptInstall()
    } else if (isIos) {
      setIosSheetOpen(true)
    }
  }

  return (
    <>
      <LargeTitle title={t('settings.more.title')} subtitle={t('settings.more.subtitle')} />
      <div className="page-stack">
        {showInstallRow && (
          <button
            type="button"
            className="more-link more-card-button"
            onClick={() => {
              void handleInstallRowClick()
            }}
          >
            <GlassCard className="more-card">
              <span className="more-icon">
                <Download size={20} />
              </span>
              <span className="receipt-primary">
                <strong>{t('common.pwa.installMoreTitle')}</strong>
                <span className="receipt-meta">{t('common.pwa.installMoreSubtitle')}</span>
              </span>
              <ArrowRight size={17} />
            </GlassCard>
          </button>
        )}

        {moreItems.map(({ to, title, description, icon: Icon }) => (
          <Link className="more-link" key={to} to={to}>
            <GlassCard className="more-card">
              <span className="more-icon">
                <Icon size={20} />
              </span>
              <span className="receipt-primary">
                <strong>{title}</strong>
                <span className="receipt-meta">{description}</span>
              </span>
              <ArrowRight size={17} />
            </GlassCard>
          </Link>
        ))}
      </div>

      <IosInstallSheet
        open={iosSheetOpen}
        onClose={() => setIosSheetOpen(false)}
        isIosSafari={isIosSafari}
      />
    </>
  )
}
