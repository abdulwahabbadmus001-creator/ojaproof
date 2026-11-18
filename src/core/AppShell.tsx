import { History, Home, LogIn, MoreHorizontal, Plus, UsersRound } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { APP_EVENTS, ROUTES } from '../config/constants'
import { env } from '../config/env'
import { t } from '../content'
import { useSession } from '../modules/auth/sessionContext'
import { pendingReceiptCount, startSyncEngine } from '../modules/proof/sync/engine'
import { PrivacyNoticeSheet } from './components/PrivacyNoticeSheet'
import { PwaUpdateSheet } from './components/PwaUpdateSheet'
import { ServerWakeBanner } from './components/ServerWakeBanner'
import { ThemeInitializer } from './components/ThemeInitializer'
import { ToastProvider } from './components/Toast'

export function AppShell({ children }: { children?: ReactNode }) {
  const location = useLocation()
  const { session } = useSession()
  const [pendingCount, setPendingCount] = useState(0)

  const tabs = [
    { to: ROUTES.HOME, label: t('common.nav.home'), icon: Home, end: true },
    { to: ROUTES.HISTORY, label: t('common.nav.history'), icon: History },
    { to: ROUTES.NEW_RECEIPT, label: t('common.nav.newReceipt'), icon: Plus, special: true },
    { to: ROUTES.CUSTOMERS, label: t('common.nav.customers'), icon: UsersRound },
    { to: ROUTES.MORE, label: t('common.nav.more'), icon: MoreHorizontal },
  ]

  useEffect(() => startSyncEngine(), [])

  useEffect(() => {
    let active = true
    const loadPending = () => {
      void pendingReceiptCount().then((count) => {
        if (active) setPendingCount(count)
      })
    }
    loadPending()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, loadPending)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, loadPending)
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  const showSignInToSync = !env.useMock && !session && pendingCount > 0

  return (
    <ToastProvider>
      <ThemeInitializer />
      <div className="ambient" aria-hidden="true" />
      <div className="app-frame">
        <ServerWakeBanner />
        <PwaUpdateSheet />
        {showSignInToSync && (
          <div className="sync-auth-banner glass-panel" role="status">
            <div className="stack" style={{ gap: '0.15rem' }}>
              <strong style={{ fontSize: '0.88rem' }}>
                {t('common.banners.signInToSyncTitle', { count: pendingCount })}
              </strong>
              <span className="muted" style={{ fontSize: '0.8rem' }}>
                {t('common.banners.signInToSyncBody')}
              </span>
            </div>
            <Link
              to={ROUTES.LOGIN}
              className="btn btn-primary"
              style={{ minHeight: '36px', padding: '0.35rem 0.75rem' }}
            >
              <LogIn size={15} /> {t('common.banners.signInToSyncAction')}
            </Link>
          </div>
        )}
        <main className="app-main">
          {children ?? <Outlet />}
        </main>
        <nav aria-label={t('common.nav.mainAriaLabel')} className="bottom-tabs">
          {tabs.map(({ to, label, icon: Icon, end, special }) => (
            <NavLink
              aria-label={label}
              className={({ isActive }) =>
                `tab-link${isActive ? ' active' : ''}${special ? ' tab-link-new' : ''}`
              }
              end={end}
              key={to}
              to={to}
            >
              {special ? (
                <span className="new-button">
                  <Icon aria-hidden="true" />
                </span>
              ) : (
                <Icon aria-hidden="true" />
              )}
              <span className="tab-label">{label}</span>
            </NavLink>
          ))}
        </nav>
        <PrivacyNoticeSheet />
      </div>
    </ToastProvider>
  )
}
