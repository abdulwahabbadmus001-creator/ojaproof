import { toPng } from 'html-to-image'
import {
  ArrowLeft,
  CheckCircle2,
  CircleHelp,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Share2,
  XCircle,
} from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  APP_EVENTS,
  DEFAULT_BUSINESS_ID,
  DEFAULT_RECEIPT_PREFIX,
  DELIVERY_CHANNELS,
  EXTERNAL_URLS,
  FAQ_IDS,
  RECEIPT_STATUSES,
  ROUTES,
  SYNC_STATES,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { readThemeToken } from '../../../config/theme'
import { t } from '../../../content'
import { BottomSheet } from '../../../core/components/BottomSheet'
import { CopyButton } from '../../../core/components/CopyButton'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'
import { useToast } from '../../../core/components/useToast'
import { Logo } from '../../../core/Logo'
import {
  getBusiness,
  getReceipt,
  logReceiptDelivery,
  retryReceiptSync,
  voidReceipt,
} from '../db/repository'
import type { BusinessProfile, Receipt } from '../db/types'
import { triggerSync } from '../sync/engine'
import { formatNaira, receiptTotalKobo } from '../utils/money'
import { toWhatsAppPhone } from '../utils/phone'
import { buildReceiptText } from '../utils/receiptText'

export function ReceiptPreviewScreen() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [receipt, setReceipt] = useState<Receipt>()
  const [business, setBusiness] = useState<BusinessProfile>()
  const [qrState, setQrState] = useState<{ link: string; dataUrl: string }>()
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState(navigator.onLine)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [voidSheetOpen, setVoidSheetOpen] = useState(false)
  const [voidReason, setVoidReason] = useState('')
  const [voidError, setVoidError] = useState('')
  const [voidSaving, setVoidSaving] = useState(false)
  const [retryingSync, setRetryingSync] = useState(false)
  const receiptRef = useRef<HTMLDivElement>(null)

  const publicBaseUrl = env.publicBaseUrl || window.location.origin

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [loadedReceipt, loadedBusiness] = await Promise.all([
          getReceipt(id),
          getBusiness(),
        ])
        if (active) {
          setReceipt(loadedReceipt)
          setBusiness(loadedBusiness)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('receipt.preview.loadError'))
        }
      }
    }
    const handleDataChange = () => {
      void load()
    }
    void load()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, handleDataChange)
    }
  }, [id, showToast])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  const verifyLink = receipt?.publicCode
    ? `${publicBaseUrl}${ROUTES.verifyCode(receipt.publicCode)}`
    : ''
  const qrCode = qrState?.link === verifyLink ? qrState.dataUrl : ''

  useEffect(() => {
    let active = true
    if (!verifyLink) return
    void QRCode.toDataURL(verifyLink, {
      width: 220,
      margin: 1,
      color: {
        dark: readThemeToken('--logo-bg'),
        light: readThemeToken('--paper-bg'),
      },
    })
      .then((url) => {
        if (active) setQrState({ link: verifyLink, dataUrl: url })
      })
      .catch(() => {
        if (active) showToast(t('receipt.preview.qrError'))
      })
    return () => {
      active = false
    }
  }, [showToast, verifyLink])

  const sendDisabled = !online || receipt?.syncState !== SYNC_STATES[1] || !verifyLink
  const sendMessage = !online
    ? t('send.connectToSend')
    : receipt?.syncState !== SYNC_STATES[1]
      ? t('send.syncingWait')
      : t('send.chooseHowToShare')

  const handleRetrySync = async () => {
    if (!receipt) return
    setRetryingSync(true)
    try {
      await retryReceiptSync(receipt.id)
      triggerSync()
      showToast(t('receipt.preview.syncRetryStarted'))
    } finally {
      setRetryingSync(false)
    }
  }

  const sendWhatsApp = async () => {
    if (!receipt || !business || sendDisabled) return
    const text = `${business.name ? `${business.name}\n` : ''}${t('send.emailSubject', { number: receipt.number })}\n${t('receipt.textShare.verifyLine', { url: verifyLink })}`
    void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[0])
    try {
      const element = receiptRef.current
      if (!element) throw new Error(t('send.previewNotReady'))
      const dataUrl = await toPng(element, {
        pixelRatio: 2,
        backgroundColor: readThemeToken('--paper-bg'),
      })
      const imageBlob = await (await fetch(dataUrl)).blob()
      const imageFile = new File(
        [imageBlob],
        `${receipt.number || env.exportFilenamePrefix}.png`,
        { type: 'image/png' },
      )
      if (navigator.share && navigator.canShare?.({ files: [imageFile] })) {
        await navigator.share({ files: [imageFile], title: receipt.number, text })
        setSheetOpen(false)
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
    const phone = toWhatsAppPhone(receipt.customerPhone)
    const waUrl = EXTERNAL_URLS.whatsappShare(phone, text)
    window.open(waUrl, '_blank', 'noopener,noreferrer')
    setSheetOpen(false)
  }

  const sendEmail = () => {
    if (!receipt || sendDisabled) return
    void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[1])
    const subject = t('send.emailSubject', { number: receipt.number })
    const body = buildReceiptText(
      receipt,
      business ?? {
        id: DEFAULT_BUSINESS_ID,
        name: '',
        phone: '',
        email: '',
        address: '',
        receiptPrefix: DEFAULT_RECEIPT_PREFIX,
        logoBase64: '',
      },
    )
    const emailUrl = EXTERNAL_URLS.gmailCompose(receipt.customerEmail, subject, body)
    window.open(emailUrl, '_blank', 'noopener,noreferrer')
    setSheetOpen(false)
  }

  const callCustomer = () => {
    if (!receipt?.customerPhone) return
    void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[2])
    window.location.href = EXTERNAL_URLS.telHref(toWhatsAppPhone(receipt.customerPhone))
  }

  const confirmVoid = async () => {
    if (!receipt) return
    if (voidReason.trim().length < 3) {
      setVoidError(t('receipt.preview.voidReasonRequired'))
      return
    }
    setVoidSaving(true)
    setVoidError('')
    try {
      await voidReceipt(receipt.id, voidReason)
      setVoidSheetOpen(false)
      setVoidReason('')
      showToast(t('receipt.preview.voidSuccess'))
    } catch {
      setVoidError(t('receipt.preview.voidError'))
    } finally {
      setVoidSaving(false)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader title={t('receipt.preview.title')} fallbackPath={ROUTES.HISTORY} />
        <GlassCard className="preview-loading">{t('receipt.preview.loading')}</GlassCard>
      </>
    )
  }
  if (!receipt || !business) {
    return (
      <>
        <PageHeader title={t('receipt.preview.notFoundTitle')} fallbackPath={ROUTES.HISTORY} />
        <GlassCard>
          <EmptyState
            title={t('receipt.preview.notFoundTitle')}
            description={t('receipt.preview.notFoundDescription')}
            action={
              <GlassButton onClick={() => navigate(ROUTES.HISTORY)}>
                {t('receipt.preview.goToHistory')}
              </GlassButton>
            }
          />
        </GlassCard>
      </>
    )
  }

  const totalKobo = receiptTotalKobo(receipt.items, receipt.discountKobo)
  const balanceKobo = Math.max(0, totalKobo - receipt.amountPaidKobo)
  const fullReceiptText = buildReceiptText(receipt, business)
  const businessDetails = [business.name, business.phone, business.email, business.address]
    .filter(Boolean)
    .join('\n')

  return (
    <>
      <PageHeader
        title={t('receipt.preview.title')}
        subtitle={receipt.number || t('common.status.pendingSync')}
        fallbackPath={ROUTES.HISTORY}
      />
      {receipt.status === RECEIPT_STATUSES[1] ? (
        <GlassCard className="voided-banner">
          <XCircle size={20} /> {t('receipt.preview.voidedBanner')}
        </GlassCard>
      ) : receipt.syncState === SYNC_STATES[2] ? (
        <GlassCard className="voided-banner">
          <div className="stack" style={{ width: '100%', gap: '0.5rem' }}>
            <strong>{t('receipt.preview.syncRejectedTitle')}</strong>
            <span>{receipt.syncError || t('errors.sync.rejectedDefault')}</span>
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              <GlassButton
                disabled={retryingSync}
                onClick={() => void handleRetrySync()}
                variant="primary"
              >
                <RefreshCw size={15} /> {t('receipt.preview.syncRejectedRetry')}
              </GlassButton>
              <Link
                to={ROUTES.faqEntry(FAQ_IDS.TROUBLESHOOTING_SYNC)}
                className="glass-button glass-button-quiet"
              >
                <CircleHelp size={15} /> {t('common.actions.help')}
              </Link>
            </div>
          </div>
        </GlassCard>
      ) : receipt.syncState !== SYNC_STATES[1] ? (
        <GlassCard className="sync-banner">
          {online
            ? t('receipt.preview.pendingSyncOnline')
            : t('receipt.preview.pendingSyncOffline')}
        </GlassCard>
      ) : null}

      <div className="page-stack">
        <div className="preview-receipt" ref={receiptRef}>
          <div className="receipt-brand">
            {business.logoBase64 ? (
              <img alt="" className="receipt-logo" src={business.logoBase64} />
            ) : (
              <Logo size={42} />
            )}
            <div className="receipt-brand-copy">
              <strong>{business.name || t('common.appName')}</strong>
              <span>{business.address || t('receipt.preview.defaultTagline')}</span>
            </div>
            {receipt.status === RECEIPT_STATUSES[1] && (
              <span className="void-stamp">{t('receipt.preview.voidStamp')}</span>
            )}
          </div>
          <div className="receipt-rule" />
          <div className="receipt-number-row">
            <div>
              <span className="receipt-label">{t('receipt.preview.receiptNumberLabel')}</span>
              <strong className="mono">
                {receipt.number || t('common.status.pendingSync')}
              </strong>
            </div>
            {receipt.number && (
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyReceiptNumberAria')}
                text={receipt.number}
              />
            )}
          </div>
          <div className="receipt-details-grid">
            <div>
              <span className="receipt-label">{t('receipt.preview.issuedLabel')}</span>
              <strong>{new Date(receipt.issuedAt).toLocaleString('en-NG')}</strong>
            </div>
            <div>
              <span className="receipt-label">{t('receipt.preview.recordTypeLabel')}</span>
              <strong>{t(`receipt.recordTypes.${receipt.recordType}`)}</strong>
            </div>
            <div>
              <span className="receipt-label">{t('receipt.preview.customerLabel')}</span>
              <strong>{receipt.customerName}</strong>
            </div>
            {receipt.customerPhone && (
              <div>
                <span className="receipt-label">{t('receipt.preview.phoneLabel')}</span>
                <strong>{receipt.customerPhone}</strong>
              </div>
            )}
          </div>
          <div className="receipt-rule" />
          <div className="receipt-items">
            <div className="receipt-items-heading">
              <span>{t('receipt.preview.itemHeading')}</span>
              <span>{t('receipt.preview.amountHeading')}</span>
            </div>
            {receipt.items.map((item, index) => (
              <div className="preview-item" key={`${item.serialNumber}-${index}`}>
                <div className="preview-item-title">
                  <strong>{item.description}</strong>
                  <span>{`${item.quantity} × ${formatNaira(item.unitPriceKobo)}`}</span>
                  {item.serialNumber && (
                    <span className="serial-line">
                      {`${t('receipt.preview.serialPrefix')} `}
                      <span className="mono">{item.serialNumber}</span>{' '}
                      <CopyButton
                        iconOnly
                        label={t('receipt.preview.copySerialAria', {
                          serial: item.serialNumber,
                        })}
                        text={item.serialNumber}
                      />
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
          <div className="receipt-totals">
            {receipt.discountKobo > 0 && (
              <div>
                <span>{t('receipt.preview.discountLabel')}</span>
                <strong className="mono">{`−${formatNaira(receipt.discountKobo)}`}</strong>
              </div>
            )}
            <div className="total-line">
              <span>{t('receipt.preview.totalLabel')}</span>
              <strong className="mono">{formatNaira(totalKobo)}</strong>
            </div>
            <div>
              <span>
                {t('receipt.preview.paidWithMethod', {
                  method: t(`receipt.paymentMethods.${receipt.paymentMethod}`),
                })}
              </span>
              <strong className="mono">{formatNaira(receipt.amountPaidKobo)}</strong>
            </div>
            <div>
              <span>{t('receipt.preview.balanceLabel')}</span>
              <strong className="mono">{formatNaira(balanceKobo)}</strong>
            </div>
          </div>
          {receipt.notes && (
            <div className="receipt-notes">
              <span className="receipt-label">{t('receipt.preview.notesLabel')}</span>
              <p>{receipt.notes}</p>
            </div>
          )}
          {qrCode && (
            <div className="receipt-qr">
              <img alt={t('receipt.preview.qrAlt')} src={qrCode} />
              <span>{t('receipt.preview.scanToVerify')}</span>
              <span className="mono">{receipt.publicCode}</span>
            </div>
          )}
          {receipt.status === RECEIPT_STATUSES[1] && (
            <div className="receipt-void-reason">
              {t('receipt.preview.voidedReasonPrefix', { reason: receipt.voidReason })}
            </div>
          )}
          <div className="receipt-footer">
            {t('receipt.preview.generatedWith', { appName: env.appName })}
          </div>
          <div className="muted" style={{ fontSize: '0.75rem', textAlign: 'center', marginTop: '0.35rem' }}>
            {t('receipt.preview.verifiableOnlineNote')}
          </div>
        </div>

        <GlassCard className="copy-details-card">
          <div className="copy-detail-row">
            <div>
              <span className="receipt-label">{t('receipt.preview.totalAmountLabel')}</span>
              <strong className="mono">{formatNaira(totalKobo)}</strong>
            </div>
            <CopyButton
              iconOnly
              label={t('receipt.preview.copyTotalAria')}
              text={formatNaira(totalKobo)}
            />
          </div>
          {receipt.customerPhone && (
            <div className="copy-detail-row">
              <div>
                <span className="receipt-label">{t('receipt.preview.customerPhoneLabel')}</span>
                <strong>{receipt.customerPhone}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyCustomerPhoneAria')}
                text={receipt.customerPhone}
              />
            </div>
          )}
          {receipt.customerEmail && (
            <div className="copy-detail-row">
              <div>
                <span className="receipt-label">{t('receipt.preview.customerEmailLabel')}</span>
                <strong>{receipt.customerEmail}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyCustomerEmailAria')}
                text={receipt.customerEmail}
              />
            </div>
          )}
          {businessDetails && (
            <div className="copy-detail-row">
              <div>
                <span className="receipt-label">
                  {t('receipt.preview.businessDetailsLabel')}
                </span>
                <strong>
                  {business.name || business.phone || business.email || business.address}
                </strong>
              </div>
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyBusinessDetailsAria')}
                text={businessDetails}
              />
            </div>
          )}
          {receipt.publicCode && (
            <div className="copy-detail-row">
              <div>
                <span className="receipt-label">{t('receipt.preview.publicCodeLabel')}</span>
                <strong className="mono">{receipt.publicCode}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyPublicCodeAria')}
                text={receipt.publicCode}
              />
            </div>
          )}
          {verifyLink && (
            <div className="copy-detail-row">
              <div>
                <span className="receipt-label">{t('receipt.preview.verifyLinkLabel')}</span>
                <strong className="link-wrap">{verifyLink}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('receipt.preview.copyVerifyLinkAria')}
                text={verifyLink}
                onCopied={() => void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[3])}
              />
            </div>
          )}
          <CopyButton
            className="full-copy-button"
            text={fullReceiptText}
            label={t('receipt.preview.copyFullTextButton')}
            onCopied={() => void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[3])}
          />
        </GlassCard>

        <div className="preview-actions">
          <GlassButton onClick={() => setSheetOpen(true)} variant="primary">
            <Share2 size={18} /> {t('receipt.preview.shareButton')}
          </GlassButton>
          <GlassButton onClick={() => navigate(ROUTES.HISTORY)}>
            <ArrowLeft size={17} /> {t('receipt.preview.backToHistoryButton')}
          </GlassButton>
          {receipt.status === RECEIPT_STATUSES[0] && (
            <GlassButton className="void-action" onClick={() => setVoidSheetOpen(true)}>
              <XCircle size={17} /> {t('receipt.preview.voidButton')}
            </GlassButton>
          )}
        </div>
      </div>

      <BottomSheet
        onClose={() => setSheetOpen(false)}
        open={sheetOpen}
        title={t('send.sheetTitle')}
      >
        <div className="send-sheet">
          <div className="sheet-heading-row">
            <div>
              <p className="muted" style={{ margin: 0 }}>
                {sendMessage}
              </p>
            </div>
            <div className="row" style={{ gap: '0.35rem' }}>
              <Link
                to={ROUTES.faqEntry(FAQ_IDS.SHARING_RECEIPTS)}
                className="icon-button"
                aria-label={t('common.actions.help')}
                onClick={() => setSheetOpen(false)}
              >
                <CircleHelp size={19} />
              </Link>
              <button
                aria-label={t('send.closeSendOptionsAria')}
                className="icon-button"
                onClick={() => setSheetOpen(false)}
                type="button"
              >
                <XCircle size={20} />
              </button>
            </div>
          </div>
          {!online && <div className="send-notice">{t('send.offlineNotice')}</div>}
          {online && receipt.syncState !== SYNC_STATES[1] && (
            <div className="send-notice">{t('send.syncingNotice')}</div>
          )}
          <GlassButton
            className="send-option"
            disabled={sendDisabled}
            onClick={() => {
              void sendWhatsApp()
            }}
            variant="primary"
          >
            <MessageCircle size={19} /> {t('send.whatsappButton')}
          </GlassButton>
          <GlassButton
            className="send-option"
            disabled={sendDisabled || !receipt.customerEmail}
            onClick={sendEmail}
          >
            <Mail size={19} /> {t('send.gmailButton')}
          </GlassButton>
          <GlassButton
            className="send-option"
            disabled={!receipt.customerPhone}
            onClick={callCustomer}
          >
            <Phone size={19} /> {t('send.callButton')}
          </GlassButton>
          {verifyLink && (
            <CopyButton
              className="send-option"
              label={t('send.copyVerifyLinkButton')}
              text={verifyLink}
              onCopied={() => void logReceiptDelivery(receipt.id, DELIVERY_CHANNELS[3])}
            />
          )}
          {receipt.number && (
            <div className="send-sync-state">
              <CheckCircle2 size={15} /> {t('send.syncedAs', { number: receipt.number })}
            </div>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        onClose={() => setVoidSheetOpen(false)}
        open={voidSheetOpen}
        title={t('receipt.preview.voidSheetTitle')}
      >
        <div className="void-sheet">
          <div className="sheet-heading-row">
            <div>
              <h2>{t('receipt.preview.voidSheetHeading')}</h2>
              <p>{t('receipt.preview.voidSheetDescription')}</p>
            </div>
          </div>
          <label className="field">
            <span>{t('receipt.preview.voidReasonLabel')}</span>
            <textarea
              aria-label={t('receipt.preview.voidReasonAria')}
              onChange={(event) => setVoidReason(event.target.value)}
              placeholder={t('receipt.preview.voidReasonPlaceholder')}
              value={voidReason}
            />
          </label>
          {voidError && (
            <span className="field-error" role="alert">
              {voidError}
            </span>
          )}
          <GlassButton
            className="send-option"
            disabled={voidSaving}
            onClick={() => {
              void confirmVoid()
            }}
            variant="primary"
          >
            {voidSaving
              ? t('receipt.preview.voidingButton')
              : t('receipt.preview.confirmVoidButton')}
          </GlassButton>
          <GlassButton className="send-option" onClick={() => setVoidSheetOpen(false)}>
            {t('receipt.preview.keepReceiptButton')}
          </GlassButton>
        </div>
      </BottomSheet>
    </>
  )
}
