import { LogIn, ShieldCheck, UserPlus, WifiOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../config/constants'
import { t } from '../../../content'
import { Logo } from '../../../core/Logo'
import { useSession } from '../sessionContext'

export function WelcomeScreen() {
  const navigate = useNavigate()
  const { wasLoggedIn, lastBusinessName } = useSession()

  return (
    <div className="auth-shell">
      <div className="auth-card glass-panel stack">
        <div className="auth-brand-header">
          <Logo size={42} showWordmark />
          <span className="pill">
            <ShieldCheck size={14} />
            <span>{t('common.tagline')}</span>
          </span>
        </div>

        <div className="stack" style={{ gap: '0.5rem' }}>
          <h1 className="page-title">{t('auth.welcome.title')}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t('auth.welcome.subtitle')}
          </p>
        </div>

        <div className="stack" style={{ gap: '0.65rem', marginTop: '0.4rem' }}>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => navigate(ROUTES.LOGIN)}
          >
            <LogIn size={18} />
            <span>{t('auth.welcome.signInButton')}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate(ROUTES.REGISTER)}
          >
            <UserPlus size={18} />
            <span>{t('auth.welcome.createAccountButton')}</span>
          </button>

          {wasLoggedIn && (
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => navigate(ROUTES.HOME)}
            >
              <WifiOff size={16} />
              <span>
                {t('auth.welcome.continueOfflineButton', {
                  businessName: lastBusinessName || t('common.appName'),
                })}
              </span>
            </button>
          )}
        </div>

        <div className="auth-footer-links">
          <Link to={ROUTES.FAQ} className="muted small-link">
            {t('auth.welcome.faqLink')}
          </Link>
          <Link to={ROUTES.PRIVACY} className="muted small-link">
            {t('auth.welcome.privacyLink')}
          </Link>
          <Link to={ROUTES.TERMS} className="muted small-link">
            {t('auth.welcome.termsLink')}
          </Link>
        </div>
      </div>
    </div>
  )
}
