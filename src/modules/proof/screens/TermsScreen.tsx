import { EXTERNAL_URLS } from '../../../config/constants'
import { env } from '../../../config/env'
import { getLegalSections, t } from '../../../content'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'

function interpolateText(raw: string): string {
  return raw
    .replace(/\{\{\s*appName\s*\}\}/g, env.appName)
    .replace(/\{\{\s*supportEmail\s*\}\}/g, env.supportEmail)
}

export function TermsScreen() {
  const sections = getLegalSections('terms')

  return (
    <>
      <PageHeader
        title={t('terms.title')}
        subtitle={t('terms.subtitle', { appName: env.appName })}
      />
      <div className="page-stack">
        <GlassCard className="form-card">
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            {t('terms.lastUpdated')}
          </span>
        </GlassCard>

        {Object.entries(sections).map(([key, section]) => (
          <GlassCard key={key} className="form-card">
            <h2 className="form-section-title">{interpolateText(section.title)}</h2>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
              {interpolateText(section.body)}
            </p>
          </GlassCard>
        ))}

        <GlassCard className="form-card">
          <a
            href={EXTERNAL_URLS.mailtoSupport(env.supportEmail)}
            className="small-link"
          >
            {env.supportEmail}
          </a>
        </GlassCard>
      </div>
    </>
  )
}
