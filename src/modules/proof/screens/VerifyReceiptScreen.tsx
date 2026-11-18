import { CheckCircle2, CircleHelp, ShieldAlert, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { verifyReceiptByCode } from '../../../api/client'
import { FAQ_IDS, RECEIPT_STATUSES, ROUTES } from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { CopyButton } from '../../../core/components/CopyButton'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassCard } from '../../../core/components/GlassCard'
import { Logo } from '../../../core/Logo'
import type { VerifyReceiptResponseData } from '../db/types'
import { formatNaira, receiptTotalKobo } from '../utils/money'

export function VerifyReceiptScreen() {
  const { code = '' } = useParams()
  const [result, setResult] = useState<VerifyReceiptResponseData>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const cleanCode = code.trim().toUpperCase()
  const publicBaseUrl = env.publicBaseUrl || window.location.origin
  const link = `${publicBaseUrl}${ROUTES.verifyCode(cleanCode)}`

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const verified = await verifyReceiptByCode(cleanCode)
        if (active) {
          setResult(verified)
          setLoading(false)
          setError(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          setError(true)
        }
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [cleanCode])

  const isAltered = Boolean(result?.found && result.hashValid === false)
  const isVoided = Boolean(result?.found && result.status === RECEIPT_STATUSES[1])
  const items = result?.items ?? []
  const totalKobo =
    typeof result?.totalKobo === 'number'
      ? result.totalKobo
      : receiptTotalKobo(items, 0)
  const amountPaidKobo =
    typeof result?.amountPaidKobo === 'number' ? result.amountPaidKobo : totalKobo

  return (
    <>
      <div className="ambient" aria-hidden="true" />
      <main className="app-frame app-main public-verify">
        <div className="screen-heading-row" style={{ marginBottom: '0.5rem' }}>
          <div className="public-brand">
            <Logo size={42} showWordmark />
          </div>
          <Link
            to={ROUTES.faqEntry(FAQ_IDS.HOW_VERIFICATION_WORKS)}
            className="icon-button"
            aria-label={t('common.actions.help')}
            title={t('common.actions.help')}
          >
            <CircleHelp size={19} />
          </Link>
        </div>

        <h1 className="public-page-title">{t('verify.title')}</h1>

        {loading ? (
          <GlassCard className="public-status neutral">
            <CircleHelp size={22} /> {t('verify.checking')}
          </GlassCard>
        ) : error ? (
          <GlassCard>
            <EmptyState
              icon={<CircleHelp size={22} />}
              title={t('verify.errorTitle')}
              description={t('verify.errorDescription')}
              action={
                <button
                  className="glass-button"
                  onClick={() => window.location.reload()}
                  type="button"
                >
                  {t('common.actions.tryAgain')}
                </button>
              }
            />
          </GlassCard>
        ) : !result?.found ? (
          <div className="page-stack">
            <GlassCard>
              <EmptyState
                icon={<CircleHelp size={22} />}
                title={t('verify.notFoundTitle')}
                description={t('verify.notFoundDescription', { appName: env.appName })}
              />
            </GlassCard>
            <GlassCard className="form-card">
              <h2 className="form-section-title">{t('verify.explainer.title')}</h2>
              <p className="muted" style={{ margin: '0 0 0.75rem' }}>
                {t('verify.explainer.description', { appName: env.appName })}
              </p>
              <Link
                to={ROUTES.faqEntry(FAQ_IDS.HOW_VERIFICATION_WORKS)}
                className="small-link"
              >
                {t('verify.explainer.faqLink')}
              </Link>
            </GlassCard>
          </div>
        ) : (
          <div className="page-stack">
            {isAltered ? (
              <GlassCard className="public-status voided" role="alert">
                <ShieldAlert size={23} />
                <div>
                  <strong>{t('verify.alteredTitle')}</strong>
                  <span>{t('verify.alteredDescription')}</span>
                </div>
              </GlassCard>
            ) : isVoided ? (
              <GlassCard className="public-status voided" role="status">
                <XCircle size={23} />
                <div>
                  <strong>{t('verify.voidedTitle')}</strong>
                  <span>{t('verify.voidedDescription')}</span>
                </div>
              </GlassCard>
            ) : (
              <GlassCard className="public-status verified" role="status">
                <CheckCircle2 size={23} />
                <div>
                  <strong>{t('verify.verifiedTitle')}</strong>
                  <span>{t('verify.verifiedDescription')}</span>
                </div>
              </GlassCard>
            )}

            <GlassCard className="public-receipt">
              <div className="public-receipt-brand">
                {result.businessLogoData ? (
                  <img
                    alt=""
                    className="receipt-logo"
                    src={result.businessLogoData}
                  />
                ) : (
                  <Logo size={42} />
                )}
                <div>
                  <strong>
                    {result.businessName ||
                      t('verify.defaultBusinessName', { appName: env.appName })}
                  </strong>
                  <small className="public-issuer-disclosure">
                    {t('verify.issuerDisclosure')}
                  </small>
                  <span className="mono">{cleanCode}</span>
                </div>
              </div>
              <div className="receipt-rule" />
              <div className="public-detail">
                <span>{t('verify.customerLabel')}</span>
                <strong>{result.customerName}</strong>
              </div>
              {result.issuedAt && (
                <div className="public-detail">
                  <span>{t('verify.dateLabel')}</span>
                  <strong>{new Date(result.issuedAt).toLocaleString('en-NG')}</strong>
                </div>
              )}
              {result.recordType && (
                <div className="public-detail">
                  <span>{t('verify.recordTypeLabel')}</span>
                  <strong>{t(`receipt.recordTypes.${result.recordType}`)}</strong>
                </div>
              )}
              <div className="receipt-rule" />
              <div className="receipt-items">
                {items.map((item, index) => (
                  <div className="preview-item" key={`${item.serialNumber}-${index}`}>
                    <div className="preview-item-title">
                      <strong>{item.description}</strong>
                      <span>{`${item.quantity} × ${formatNaira(item.unitPriceKobo)}`}</span>
                      {item.serialNumber && (
                        <span className="serial-line">
                          {`${t('verify.serialPrefix')} `}
                          <span className="mono">{item.serialNumber}</span>
                        </span>
                      )}
                    </div>
                    <strong className="mono">
                      {formatNaira(item.quantity * item.unitPriceKobo)}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="receipt-rule" />
              <div className="public-total">
                <span>{t('verify.totalLabel')}</span>
                <strong className="mono">{formatNaira(totalKobo)}</strong>
              </div>
              <div className="public-detail">
                <span>{t('verify.amountPaidLabel')}</span>
                <strong className="mono">{formatNaira(amountPaidKobo)}</strong>
              </div>
              {isVoided && result.voidReason && (
                <div className="receipt-void-reason">
                  {t('verify.voidedReasonPrefix', { reason: result.voidReason })}
                </div>
              )}
              <span className="public-code">
                {`${t('verify.codePrefix')} `}
                <span className="mono">{cleanCode}</span>
              </span>
            </GlassCard>

            <CopyButton
              className="public-copy-link"
              label={t('verify.copyLinkButton')}
              text={link}
            />

            <GlassCard className="form-card">
              <h2 className="form-section-title">{t('verify.explainer.title')}</h2>
              <p className="muted" style={{ margin: '0 0 0.75rem' }}>
                {t('verify.explainer.description', { appName: env.appName })}
              </p>
              <Link
                to={ROUTES.faqEntry(FAQ_IDS.HOW_VERIFICATION_WORKS)}
                className="small-link"
              >
                {t('verify.explainer.faqLink')}
              </Link>
            </GlassCard>
          </div>
        )}
      </main>
    </>
  )
}
