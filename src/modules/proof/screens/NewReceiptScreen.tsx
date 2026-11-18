import { CircleHelp, Mic, MicOff, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FAQ_IDS,
  PAYMENT_METHODS,
  RECORD_TYPES,
  ROUTES,
  type PaymentMethod,
  type RecordType,
} from '../../../config/constants'
import { t } from '../../../content'
import { FormField } from '../../../core/components/FormField'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { LargeTitle } from '../../../core/components/LargeTitle'
import { PasteButton } from '../../../core/components/PasteButton'
import { useToast } from '../../../core/components/useToast'
import { createReceipt, saveCustomer } from '../db/repository'
import { formatNaira, nairaToKobo, receiptTotalKobo } from '../utils/money'

type DraftItem = {
  key: string
  description: string
  serialNumber: string
  quantity: string
  unitPrice: string
}

type SpeechResultEvent = {
  resultIndex: number
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

function createItem(): DraftItem {
  return {
    key: crypto.randomUUID(),
    description: '',
    serialNumber: '',
    quantity: '1',
    unitPrice: '',
  }
}

export function NewReceiptScreen() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [recordType, setRecordType] = useState<RecordType>(RECORD_TYPES[0])
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [items, setItems] = useState<DraftItem[]>([createItem()])
  const [discount, setDiscount] = useState('')
  const [amountPaid, setAmountPaid] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PAYMENT_METHODS[0])
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const subtotalKobo = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum + Math.max(0, Number(item.quantity) || 0) * nairaToKobo(item.unitPrice),
        0,
      ),
    [items],
  )
  const discountKobo = nairaToKobo(discount)
  const totalKobo = useMemo(
    () =>
      receiptTotalKobo(
        items.map((item) => ({
          quantity: Math.max(0, Number(item.quantity) || 0),
          unitPriceKobo: nairaToKobo(item.unitPrice),
        })),
        discountKobo,
      ),
    [discountKobo, items],
  )
  const paidKobo = nairaToKobo(amountPaid)
  const balanceKobo = Math.max(0, totalKobo - paidKobo)
  const speechAvailable =
    typeof window !== 'undefined' &&
    Boolean(
      (window as SpeechRecognitionWindow).SpeechRecognition ||
        (window as SpeechRecognitionWindow).webkitSpeechRecognition,
    )

  useEffect(() => () => recognitionRef.current?.stop(), [])

  const updateItem = (key: string, field: keyof Omit<DraftItem, 'key'>, value: string) => {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
    )
  }

  const toggleSpeech = () => {
    const speechWindow = window as SpeechRecognitionWindow
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) return
    if (isListening) {
      recognitionRef.current?.stop()
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'en-NG'
    recognition.continuous = true
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ')
        .trim()
      if (transcript) setNotes((current) => `${current}${current ? ' ' : ''}${transcript}`)
    }
    recognition.onerror = () => {
      setIsListening(false)
      showToast(t('receipt.new.micAccessError'))
    }
    recognition.onend = () => setIsListening(false)
    recognitionRef.current = recognition
    try {
      recognition.start()
      setIsListening(true)
    } catch {
      setIsListening(false)
      showToast(t('receipt.new.voiceStartError'))
    }
  }

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    if (!customerName.trim()) {
      nextErrors.customerName = t('errors.validation.customerNameRequired')
    }
    if (items.every((item) => !item.description.trim())) {
      nextErrors.items = t('errors.validation.itemsRequired')
    }
    for (const item of items) {
      if (!item.description.trim()) {
        nextErrors[`item-${item.key}`] = t('errors.validation.descriptionRequired')
      }
      if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
        nextErrors[`quantity-${item.key}`] = t('errors.validation.quantityInvalid')
      }
      if (nairaToKobo(item.unitPrice) < 0) {
        nextErrors[`price-${item.key}`] = t('errors.validation.priceInvalid')
      }
    }
    if (discountKobo < 0) {
      nextErrors.discount = t('errors.validation.discountNegative')
    } else if (discountKobo > subtotalKobo) {
      nextErrors.discount = t('errors.validation.discountExceedsSubtotal')
    }
    if (paidKobo < 0) {
      nextErrors.amountPaid = t('errors.validation.amountPaidNegative')
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!validate()) return
    setIsSaving(true)
    try {
      const receipt = await createReceipt({
        recordType,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        items: items.map((item) => ({
          description: item.description.trim(),
          serialNumber: item.serialNumber.trim(),
          quantity: Number(item.quantity),
          unitPriceKobo: nairaToKobo(item.unitPrice),
        })),
        discountKobo,
        amountPaidKobo: paidKobo,
        paymentMethod,
        notes: notes.trim(),
        issuedAt: new Date().toISOString(),
      })
      await saveCustomer({
        name: customerName.trim(),
        phone: customerPhone.trim(),
        email: customerEmail.trim(),
      })
      navigate(ROUTES.receiptDetail(receipt.id))
    } catch {
      showToast(t('receipt.new.saveError'))
      setIsSaving(false)
    }
  }

  return (
    <>
      <LargeTitle
        title={t('receipt.new.title')}
        subtitle={t('receipt.new.subtitle')}
        action={
          <Link
            to={ROUTES.faqEntry(FAQ_IDS.CREATING_RECEIPTS)}
            className="icon-button"
            aria-label={t('common.actions.help')}
            title={t('common.actions.help')}
          >
            <CircleHelp size={19} />
          </Link>
        }
      />
      <form
        className="page-stack"
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        noValidate
      >
        <section>
          <div className="field-label-row">
            <span className="plain-label">{t('receipt.new.recordTypePrompt')}</span>
          </div>
          <div
            className="segmented-control"
            role="group"
            aria-label={t('receipt.new.recordTypeAria')}
          >
            {RECORD_TYPES.map((typeValue) => (
              <button
                aria-pressed={recordType === typeValue}
                className={recordType === typeValue ? 'segment active' : 'segment'}
                key={typeValue}
                onClick={() => setRecordType(typeValue)}
                type="button"
              >
                {t(`receipt.recordTypes.${typeValue}`)}
              </button>
            ))}
          </div>
        </section>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('receipt.new.customerSectionTitle')}</h2>
          <div className="form-fields">
            <FormField
              label={t('receipt.new.customerNameLabel')}
              error={errors.customerName}
              action={<PasteButton onPaste={setCustomerName} />}
            >
              <input
                aria-label={t('receipt.new.customerNameLabel')}
                autoComplete="name"
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder={t('receipt.new.customerNamePlaceholder')}
                value={customerName}
              />
            </FormField>
            <FormField
              label={t('receipt.new.customerPhoneLabel')}
              action={<PasteButton onPaste={setCustomerPhone} />}
            >
              <input
                aria-label={t('receipt.new.customerPhoneLabel')}
                autoComplete="tel"
                inputMode="tel"
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder={t('receipt.new.customerPhonePlaceholder')}
                type="tel"
                value={customerPhone}
              />
            </FormField>
            <FormField
              label={t('receipt.new.customerEmailLabel')}
              action={<PasteButton onPaste={setCustomerEmail} />}
            >
              <input
                aria-label={t('receipt.new.customerEmailLabel')}
                autoComplete="email"
                inputMode="email"
                onChange={(event) => setCustomerEmail(event.target.value)}
                placeholder={t('receipt.new.customerEmailPlaceholder')}
                type="email"
                value={customerEmail}
              />
            </FormField>
            <p className="muted" style={{ fontSize: '0.78rem', margin: 0 }}>
              {t('receipt.new.consentNote')}
            </p>
          </div>
        </GlassCard>

        <section className="page-stack">
          <div className="screen-heading-row">
            <h2 className="section-title">{t('receipt.new.itemsSectionTitle')}</h2>
            <button
              className="glass-button glass-button-quiet"
              onClick={() => setItems((current) => [...current, createItem()])}
              type="button"
            >
              <Plus size={17} /> {t('receipt.new.addItemButton')}
            </button>
          </div>
          {errors.items && (
            <span className="field-error" role="alert">
              {errors.items}
            </span>
          )}
          {items.map((item, index) => (
            <GlassCard className="form-card item-card" key={item.key}>
              <div className="screen-heading-row">
                <strong className="item-index">
                  {t('receipt.new.itemNumber', { index: index + 1 })}
                </strong>
                {items.length > 1 && (
                  <button
                    aria-label={t('receipt.new.removeItemAria', { index: index + 1 })}
                    className="icon-button danger-icon"
                    onClick={() =>
                      setItems((current) => current.filter((entry) => entry.key !== item.key))
                    }
                    type="button"
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
              <div className="form-fields">
                <FormField
                  label={t('receipt.new.descriptionLabel')}
                  error={errors[`item-${item.key}`]}
                  action={
                    <PasteButton onPaste={(value) => updateItem(item.key, 'description', value)} />
                  }
                >
                  <input
                    aria-label={t('receipt.new.itemDescriptionAria', { index: index + 1 })}
                    onChange={(event) => updateItem(item.key, 'description', event.target.value)}
                    placeholder={t('receipt.new.descriptionPlaceholder')}
                    value={item.description}
                  />
                </FormField>
                <FormField
                  label={t('receipt.new.serialNumberLabel')}
                  action={
                    <PasteButton onPaste={(value) => updateItem(item.key, 'serialNumber', value)} />
                  }
                >
                  <input
                    aria-label={t('receipt.new.itemSerialAria', { index: index + 1 })}
                    className="mono"
                    onChange={(event) => updateItem(item.key, 'serialNumber', event.target.value)}
                    placeholder={t('receipt.new.serialNumberPlaceholder')}
                    value={item.serialNumber}
                  />
                </FormField>
                <div className="two-fields">
                  <FormField
                    label={t('receipt.new.quantityLabel')}
                    error={errors[`quantity-${item.key}`]}
                  >
                    <input
                      aria-label={t('receipt.new.itemQuantityAria', { index: index + 1 })}
                      inputMode="numeric"
                      min="1"
                      onChange={(event) => updateItem(item.key, 'quantity', event.target.value)}
                      step="1"
                      type="number"
                      value={item.quantity}
                    />
                  </FormField>
                  <FormField
                    label={t('receipt.new.unitPriceLabel')}
                    error={errors[`price-${item.key}`]}
                  >
                    <input
                      aria-label={t('receipt.new.itemUnitPriceAria', { index: index + 1 })}
                      inputMode="decimal"
                      min="0"
                      onChange={(event) => updateItem(item.key, 'unitPrice', event.target.value)}
                      placeholder={t('receipt.new.pricePlaceholder')}
                      type="number"
                      value={item.unitPrice}
                    />
                  </FormField>
                </div>
              </div>
            </GlassCard>
          ))}
        </section>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('receipt.new.paymentSectionTitle')}</h2>
          <div className="form-fields">
            <FormField label={t('receipt.new.discountLabel')} error={errors.discount}>
              <input
                aria-label={t('receipt.new.discountAria')}
                inputMode="decimal"
                min="0"
                onChange={(event) => setDiscount(event.target.value)}
                placeholder={t('receipt.new.pricePlaceholder')}
                type="number"
                value={discount}
              />
            </FormField>
            <FormField label={t('receipt.new.amountPaidLabel')} error={errors.amountPaid}>
              <input
                aria-label={t('receipt.new.amountPaidAria')}
                inputMode="decimal"
                min="0"
                onChange={(event) => setAmountPaid(event.target.value)}
                placeholder={t('receipt.new.pricePlaceholder')}
                type="number"
                value={amountPaid}
              />
            </FormField>
            <FormField label={t('receipt.new.paymentMethodLabel')}>
              <select
                aria-label={t('receipt.new.paymentMethodLabel')}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
                value={paymentMethod}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {t(`receipt.paymentMethods.${pm}`)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="totals-box">
            <div>
              <span>{t('receipt.new.totalLabel')}</span>
              <strong>{formatNaira(totalKobo)}</strong>
            </div>
            <div>
              <span>{t('receipt.new.balanceDueLabel')}</span>
              <strong>{formatNaira(balanceKobo)}</strong>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('receipt.new.notesSectionTitle')}</h2>
          <FormField
            label={t('receipt.new.notesLabel')}
            action={
              <div className="field-actions">
                <PasteButton onPaste={setNotes} />
                <button
                  aria-label={
                    speechAvailable
                      ? isListening
                        ? t('receipt.new.voiceStopAria')
                        : t('receipt.new.voiceStartAria')
                      : t('receipt.new.voiceUnavailableAria')
                  }
                  className="paste-button"
                  disabled={!speechAvailable}
                  onClick={toggleSpeech}
                  title={
                    speechAvailable
                      ? t('receipt.new.voiceTitleAvailable')
                      : t('receipt.new.voiceTitleUnavailable')
                  }
                  type="button"
                >
                  {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                  {isListening ? t('receipt.new.voiceStop') : t('receipt.new.voiceSpeak')}
                </button>
              </div>
            }
          >
            <textarea
              aria-label={t('receipt.new.notesLabel')}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t('receipt.new.notesPlaceholder')}
              value={notes}
            />
          </FormField>
        </GlassCard>

        <GlassButton
          className="submit-receipt"
          disabled={isSaving}
          type="submit"
          variant="primary"
        >
          {isSaving ? t('receipt.new.savingButton') : t('receipt.new.saveButton')}
        </GlassButton>
      </form>
    </>
  )
}
