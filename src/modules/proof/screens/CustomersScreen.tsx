import { ChevronRight, Plus, Search, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { APP_EVENTS, ROUTES } from '../../../config/constants'
import { t } from '../../../content'
import { BottomSheet } from '../../../core/components/BottomSheet'
import { EmptyState } from '../../../core/components/EmptyState'
import { FormField } from '../../../core/components/FormField'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { LargeTitle } from '../../../core/components/LargeTitle'
import { Skeleton } from '../../../core/components/Skeleton'
import { useToast } from '../../../core/components/useToast'
import { listCustomers, saveCustomer } from '../db/repository'
import type { Customer } from '../db/types'

export function CustomersScreen() {
  const { showToast } = useToast()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const [sheetOpen, setSheetOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const values = await listCustomers()
        if (active) {
          setCustomers(values)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('customers.loadError'))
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
  }, [showToast])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return customers.filter(
      (customer) =>
        !query ||
        [customer.name, customer.phone, customer.email].some((value) =>
          value.toLowerCase().includes(query),
        ),
    )
  }, [customers, search])

  async function handleCreateCustomer(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!name.trim()) {
      showToast(t('errors.validation.customerNameRequired'))
      return
    }
    setSaving(true)
    try {
      await saveCustomer({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
      })
      setSheetOpen(false)
      setName('')
      setPhone('')
      setEmail('')
      showToast(t('customers.form.saveSuccess'))
    } catch {
      showToast(t('customers.form.saveError'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <LargeTitle
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        action={
          <button
            type="button"
            className="glass-button glass-button-quiet"
            onClick={() => setSheetOpen(true)}
          >
            <Plus size={16} /> {t('customers.addButton')}
          </button>
        }
      />
      <div className="page-stack">
        <label className="search-field glass-card customer-search">
          <Search size={18} />
          <input
            aria-label={t('customers.searchAria')}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('customers.searchPlaceholder')}
            value={search}
          />
        </label>
        <GlassCard className="history-list">
          {loading ? (
            <div className="skeleton-list">
              <Skeleton height={55} />
              <Skeleton height={55} />
            </div>
          ) : filtered.length ? (
            filtered.map((customer) => (
              <Link
                className="customer-row"
                key={customer.id}
                to={ROUTES.customerDetail(customer.id)}
              >
                <span className="customer-avatar">
                  <UserRound size={20} />
                </span>
                <span className="receipt-primary">
                  <span className="receipt-name">{customer.name}</span>
                  <span className="receipt-meta">
                    {customer.phone || customer.email || t('customers.defaultMeta')}
                  </span>
                </span>
                <span aria-hidden="true" className="customer-chevron">
                  <ChevronRight size={17} />
                </span>
              </Link>
            ))
          ) : (
            <EmptyState
              icon={<UserRound size={22} />}
              title={
                customers.length
                  ? t('customers.emptyFilteredTitle')
                  : t('customers.emptyInitialTitle')
              }
              description={
                customers.length
                  ? t('customers.emptyFilteredDesc')
                  : t('customers.emptyInitialDesc')
              }
            />
          )}
        </GlassCard>
      </div>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('customers.form.addTitle')}
      >
        <form className="stack" onSubmit={(e) => void handleCreateCustomer(e)}>
          <FormField label={t('customers.form.nameLabel')}>
            <input
              aria-label={t('customers.form.nameLabel')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('customers.form.namePlaceholder')}
            />
          </FormField>
          <FormField label={t('customers.form.phoneLabel')}>
            <input
              aria-label={t('customers.form.phoneLabel')}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('customers.form.phonePlaceholder')}
            />
          </FormField>
          <FormField label={t('customers.form.emailLabel')}>
            <input
              aria-label={t('customers.form.emailLabel')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
