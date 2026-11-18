import { EXTERNAL_URLS, STORAGE_DISCLOSURE_ITEMS } from '../../../config/constants'
import { env } from '../../../config/env'
import { getLegalSections, t } from '../../../content'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'

function interpolateText(raw: string): string {
  return raw
    .replace(/\{\{\s*appName\s*\}\}/g, env.appName)
    .replace(/\{\{\s*supportEmail\s*\}\}/g, env.supportEmail)
}

export function PrivacyScreen() {
  const sections = getLegalSections('privacy')

  return (
    <>
      <PageHeader
        title={t('privacy.title')}
        subtitle={t('privacy.subtitle', { appName: env.appName })}
      />
      <div className="page-stack">
        <GlassCard className="form-card">
          <span className="muted" style={{ fontSize: '0.82rem' }}>
            {t('privacy.lastUpdated')}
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
          <h2 className="form-section-title">{t('privacy.disclosure.title')}</h2>
          <p className="muted" style={{ margin: '0 0 0.85rem' }}>
            {t('privacy.disclosure.subtitle')}
          </p>
          <div className="storage-table-wrap">
            <table className="storage-disclosure-table">
              <thead>
                <tr>
                  <th>{t('privacy.disclosure.colName')}</th>
                  <th>{t('privacy.disclosure.colType')}</th>
                  <th>{t('privacy.disclosure.colPurpose')}</th>
                  <th>{t('privacy.disclosure.colDuration')}</th>
                </tr>
              </thead>
              <tbody>
                {STORAGE_DISCLOSURE_ITEMS.map((item) => (
                  <tr key={item.id}>
                    <td className="mono">{item.name}</td>
                    <td>{t(`privacy.${item.typeKey}`)}</td>
                    <td>{t(`privacy.${item.purposeKey}`)}</td>
                    <td>{t(`privacy.${item.durationKey}`)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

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
