import { AlertTriangle } from 'lucide-react'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'
import { ROUTES } from './config/constants'
import { env, envValidation } from './config/env'
import { t } from './content'
import { AppShell } from './core/AppShell'
import { ErrorBoundary } from './core/components/ErrorBoundary'
import { GlassCard } from './core/components/GlassCard'
import { ThemeInitializer } from './core/components/ThemeInitializer'
import { ToastProvider } from './core/components/Toast'
import { LoginScreen } from './modules/auth/screens/LoginScreen'
import { RegisterScreen } from './modules/auth/screens/RegisterScreen'
import { WelcomeScreen } from './modules/auth/screens/WelcomeScreen'
import { SessionProvider } from './modules/auth/SessionProvider'
import { useSession } from './modules/auth/sessionContext'
import { BusinessProfileScreen } from './modules/proof/screens/BusinessProfileScreen'
import { CustomerProfileScreen } from './modules/proof/screens/CustomerProfileScreen'
import { CustomersScreen } from './modules/proof/screens/CustomersScreen'
import { FaqScreen } from './modules/proof/screens/FaqScreen'
import { HistoryScreen } from './modules/proof/screens/HistoryScreen'
import { HomeScreen } from './modules/proof/screens/HomeScreen'
import { MoreScreen } from './modules/proof/screens/MoreScreen'
import { NewReceiptScreen } from './modules/proof/screens/NewReceiptScreen'
import { PrivacyScreen } from './modules/proof/screens/PrivacyScreen'
import { ReceiptPreviewScreen } from './modules/proof/screens/ReceiptPreviewScreen'
import { ReportsScreen } from './modules/proof/screens/ReportsScreen'
import { SettingsScreen } from './modules/proof/screens/SettingsScreen'
import { TermsScreen } from './modules/proof/screens/TermsScreen'
import { VerifyReceiptScreen } from './modules/proof/screens/VerifyReceiptScreen'
import { isStandaloneMode } from './core/pwa/useInstallPrompt'
import { Logo } from './core/Logo'

const LandingPage = lazy(() =>
  import('./modules/landing/LandingPage').then((module) => ({ default: module.LandingPage })),
)

function SplashScreen() {
  return (
    <main className="route-splash" aria-busy="true">
      <Logo size={42} />
    </main>
  )
}

function RouteMeta() {
  const location = useLocation()
  useEffect(() => {
    const path = location.pathname.replace(/\/+$/, '') || ROUTES.HOME
    const isLanding = path === ROUTES.HOME || path === ROUTES.ABOUT
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.append(robots)
    }
    robots.content = isLanding ? 'index,follow' : 'noindex,nofollow'
  }, [location.pathname])
  return null
}

function RootRoute() {
  const { session, loading, wasLoggedIn, requiresSignIn } = useSession()
  if (loading) return <SplashScreen />
  if (session) return <AppShell><HomeScreen /></AppShell>
  if (requiresSignIn) return <Navigate to={ROUTES.LOGIN} replace />
  if (isStandaloneMode()) return <Navigate to={wasLoggedIn ? ROUTES.LOGIN : ROUTES.WELCOME} replace />
  if (wasLoggedIn) return <AppShell><HomeScreen /></AppShell>
  return <Suspense fallback={<SplashScreen />}><LandingPage /></Suspense>
}

function LandingRoute() {
  return <Suspense fallback={<SplashScreen />}><LandingPage /></Suspense>
}

function EnvConfigErrorScreen() {
  return (
    <main className="app-frame app-main">
      <GlassCard padded>
        <div className="stack" style={{ gap: '0.75rem' }}>
          <div className="row" style={{ gap: '0.5rem' }}>
            <AlertTriangle size={22} />
            <h1 className="page-title">{t('errors.config.title')}</h1>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            {t('errors.config.subtitle')}
          </p>
          <strong>{t('errors.config.missingHeading')}</strong>
          <ul className="mono" style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.84rem' }}>
            {envValidation.missingKeys.map((err: string) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
          <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
            {t('errors.config.hint')}
          </p>
        </div>
      </GlassCard>
    </main>
  )
}

function PrivateRouteGuard({ children }: { children: ReactNode }) {
  const { session, loading, wasLoggedIn, requiresSignIn } = useSession()

  if (loading) {
    return (
      <div className="preview-loading glass-card">
        {t('common.status.loading')}
      </div>
    )
  }

  if (requiresSignIn) {
    return <Navigate to={ROUTES.LOGIN} replace />
  }

  if (!env.useMock && !session && !wasLoggedIn) {
    return <Navigate to={ROUTES.WELCOME} replace />
  }

  return <>{children}</>
}

export default function App() {
  if (!envValidation.valid) {
    return <EnvConfigErrorScreen />
  }

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionProvider>
          <ToastProvider>
            <ThemeInitializer />
            <RouteMeta />
            <Routes>
              <Route path={ROUTES.HOME} element={<RootRoute />} />
              <Route path={ROUTES.ABOUT} element={<LandingRoute />} />
              <Route path={ROUTES.WELCOME} element={<WelcomeScreen />} />
              <Route path={ROUTES.LOGIN} element={<LoginScreen />} />
              <Route path={ROUTES.REGISTER} element={<RegisterScreen />} />

              <Route element={<AppShell />}>
                <Route
                  path={ROUTES.NEW_RECEIPT}
                  element={
                    <PrivateRouteGuard>
                      <NewReceiptScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.RECEIPT_DETAIL}
                  element={
                    <PrivateRouteGuard>
                      <ReceiptPreviewScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.HISTORY}
                  element={
                    <PrivateRouteGuard>
                      <HistoryScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.CUSTOMERS}
                  element={
                    <PrivateRouteGuard>
                      <CustomersScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.CUSTOMER_DETAIL}
                  element={
                    <PrivateRouteGuard>
                      <CustomerProfileScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.MORE}
                  element={
                    <PrivateRouteGuard>
                      <MoreScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.BUSINESS}
                  element={
                    <PrivateRouteGuard>
                      <BusinessProfileScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.REPORTS}
                  element={
                    <PrivateRouteGuard>
                      <ReportsScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route
                  path={ROUTES.SETTINGS}
                  element={
                    <PrivateRouteGuard>
                      <SettingsScreen />
                    </PrivateRouteGuard>
                  }
                />
                <Route path={ROUTES.FAQ} element={<FaqScreen />} />
                <Route path={ROUTES.PRIVACY} element={<PrivacyScreen />} />
                <Route path={ROUTES.TERMS} element={<TermsScreen />} />
              </Route>

              <Route path={ROUTES.VERIFY} element={<VerifyReceiptScreen />} />
              <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
            </Routes>
          </ToastProvider>
        </SessionProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
