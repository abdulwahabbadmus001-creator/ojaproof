import { CircleAlert } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { t } from '../../content'
import { GlassCard } from './GlassCard'

type ErrorBoundaryProps = { children: ReactNode }
type ErrorBoundaryState = { hasError: boolean }

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-frame app-main">
          <GlassCard padded>
            <div className="empty-state">
              <div className="empty-icon">
                <CircleAlert />
              </div>
              <strong>{t('errors.boundary.title')}</strong>
              <p>{t('errors.boundary.description')}</p>
              <button
                className="glass-button glass-button-primary"
                onClick={() => window.location.reload()}
                type="button"
              >
                {t('errors.boundary.reloadButton')}
              </button>
            </div>
          </GlassCard>
        </main>
      )
    }
    return this.props.children
  }
}
