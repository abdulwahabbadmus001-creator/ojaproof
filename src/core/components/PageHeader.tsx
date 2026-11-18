import { ChevronLeft, Home } from 'lucide-react'
import { type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../config/constants'
import { t } from '../../content'

type PageHeaderProps = {
  title: string
  subtitle?: string
  rightAction?: ReactNode
  fallbackPath?: string
}

export function PageHeader({
  title,
  subtitle,
  rightAction,
  fallbackPath,
}: PageHeaderProps) {
  const navigate = useNavigate()
  const location = useLocation()

  const resolvedFallback =
    fallbackPath ??
    (location.pathname.startsWith(ROUTES.MORE) ? ROUTES.MORE : ROUTES.HOME)

  function handleBack(): void {
    if (location.key !== 'default') {
      navigate(-1)
    } else {
      navigate(resolvedFallback)
    }
  }

  return (
    <header className="page-header">
      <div className="page-header-bar">
        <button
          type="button"
          className="glass-button page-header-back-btn"
          onClick={handleBack}
          aria-label={t('common.nav.backAria')}
        >
          <ChevronLeft size={18} />
          <span>{t('common.actions.back')}</span>
        </button>

        <div className="page-header-actions">
          {rightAction}
          <Link
            to={ROUTES.HOME}
            className="glass-button page-header-home-btn"
            aria-label={t('common.nav.goHomeAria')}
          >
            <Home size={18} />
          </Link>
        </div>
      </div>

      <div className="page-header-copy">
        <h1 className="page-header-title">{title}</h1>
        {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
      </div>
    </header>
  )
}
