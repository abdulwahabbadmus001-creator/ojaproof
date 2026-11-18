import { ArrowLeft, Mail, Pencil, Phone, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { APP_EVENTS, RECEIPT_STATUSES, ROUTES } from '../../../config/constants'
import { t } from '../../../content'
import { BottomSheet } from '../../../core/components/BottomSheet'
import { CopyButton } from '../../../core/components/CopyButton'
import { EmptyState } from '../../../core/components/EmptyState'
import { FormField } from '../../../core/components/FormField'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'
import { useToast } from '../../../core/components/useToast'
import { getAllReceipts, getCustomer, updateCustomer } from '../db/repository'
import type { Customer, Receipt } from '../db/types'
import { formatNaira, receiptTotalKobo } from '../utils/money'

export function CustomerProfileScreen() {
  const { id = '' } = useParams()
  const { showToast } = useToast()
  const [customer, setCustomer] = useState<Customer>()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [loading, setLoading] = useState(true)

  const [editOpen, setEditOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [foundCustomer, allReceipts] = await Promise.all([
          getCustomer(id),
          getAllReceipts(),
        ])
        if (active) {
          setCustomer(foundCustomer)
          if (foundCustomer) {
            setEditName(foundCustomer.name)
            setEditPhone(foundCustomer.phone)
            setEditEmail(foundCustomer.email)
          }
          const matchingReceipts = allReceipts.filter((receipt) =>
            foundCustomer?.phone
              ? receipt.customerPhone === foundCustomer.phone
              : receipt.customerName === foundCustomer?.name,
          )
          setReceipts(matchingReceipts)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('customers.profile.loadError'))
        }
      }
    }
    const refresh = () => {
      void load()
    }
    refresh()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, refresh)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, refresh)
    }
  }, [id, showToast])

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!customer) return
    if (!editName.trim()) {
      showToast(t('errors.validation.customerNameRequired'))
      return
    }
    setSaving(true)
    try {
      const updated = await updateCustomer(customer.id, {
        name: editName.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim(),
      })
      setCustomer(updated)
      setEditOpen(false)
      showToast(t('customers.form.saveSuccess'))
    } catch {
      showToast(t('customers.form.saveError'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader
          title={t('customers.profile.titleFallback')}
          fallbackPath={ROUTES.CUSTOMERS}
        />
        <GlassCard className="preview-loading">{t('customers.profile.loading')}</GlassCard>
      </>
    )
  }
  if (!customer) {
    return (
      <>
        <PageHeader
          title={t('customers.profile.notFoundTitle')}
          fallbackPath={ROUTES.CUSTOMERS}
        />
        <GlassCard>
          <EmptyState
            title={t('customers.profile.notFoundTitle')}
            description={t('customers.profile.notFoundDesc')}
            action={
              <Link className="glass-button" to={ROUTES.CUSTOMERS}>
                <ArrowLeft size={17} /> {t('customers.profile.backButton')}
              </Link>
            }
          />
        </GlassCard>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={customer.name}
        subtitle={t('customers.profile.subtitle')}
        fallbackPath={ROUTES.CUSTOMERS}
        rightAction={
          <button
            type="button"
            className="glass-button glass-button-quiet"
            onClick={() => setEditOpen(true)}
          >
            <Pencil size={15} /> {t('customers.editButton')}
          </button>
        }
      />
      <div className="page-stack">
        <GlassCard className="customer-profile-card">
          <div className="customer-avatar customer-avatar-large">
            <UserRound size={24} />
          </div>
          {customer.phone && (
            <div className="copy-detail-row">
              <div>
                <Phone size={15} />
                <strong>{customer.phone}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('customers.profile.copyPhoneAria')}
                text={customer.phone}
              />
            </div>
          )}
          {customer.email && (
            <div className="copy-detail-row">
              <div>
                <Mail size={15} />
                <strong>{customer.email}</strong>
              </div>
              <CopyButton
                iconOnly
                label={t('customers.profile.copyEmailAria')}
                text={customer.email}
              />
            </div>
          )}
          <p className="customer-since">
            {t('customers.profile.customerSince', {
              date: new Date(customer.createdAt).toLocaleDateString('en-NG'),
            })}
          </p>
        </GlassCard>
        <div className="screen-heading-row">
          <h2 className="section-title">{t('customers.profile.pastReceiptsTitle')}</h2>
          <span className="muted">{receipts.length}</span>
        </div>
        <GlassCard className="history-list">
          {receipts.length ? (
            receipts.map((receipt) => (
              <Link
                className="receipt-row receipt-row-link"
                key={receipt.id}
                to={ROUTES.receiptDetail(receipt.id)}
              >
                <div className="receipt-primary">
                  <div className="receipt-name">
                    {receipt.number || t('common.status.pendingSync')}
                  </div>
                  <div className="receipt-meta">
                    {`${new Date(receipt.issuedAt).toLocaleDateString('en-NG')} · ${
                      receipt.status === RECEIPT_STATUSES[1]
                        ? t('common.status.voided')
                        : t(`receipt.recordTypes.${receipt.recordType}`)
                    }`}
                  </div>
                </div>
                <span className="receipt-amount">
                  {formatNaira(receiptTotalKobo(receipt.items, receipt.discountKobo))}
                </span>
              </Link>
            ))
          ) : (
            <EmptyState
              title={t('customers.profile.emptyReceiptsTitle')}
              description={t('customers.profile.emptyReceiptsDesc')}
            />
          )}
        </GlassCard>
      </div>

      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('customers.form.editTitle')}
      >
        <form className="stack" onSubmit={(e) => void handleSaveEdit(e)}>
          <FormField label={t('customers.form.nameLabel')}>
            <input
              aria-label={t('customers.form.nameLabel')}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t('customers.form.namePlaceholder')}
            />
          </FormField>
          <FormField label={t('customers.form.phoneLabel')}>
            <input
              aria-label={t('customers.form.phoneLabel')}
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              placeholder={t('customers.form.phonePlaceholder')}
            />
          </FormField>
          <FormField label={t('customers.form.emailLabel')}>
            <input
              aria-label={t('customers.form.emailLabel')}
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              placeholder={t('customers.form.emailPlaceholder')}
            />
          </FormField>
          <GlassButton disabled={saving} type="submit" variant="primary">
            {saving ? t('customers.form.savingButton') : t('customers.form.saveButton')}
          </GlassButton>
        </form>
      </BottomSheet>
    </>
  )
}
