import { ArrowRight, Plus, ReceiptText, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { APP_EVENTS, RECEIPT_STATUSES, ROUTES } from '../../../config/constants'
import { t } from '../../../content'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassCard } from '../../../core/components/GlassCard'
import { LargeTitle } from '../../../core/components/LargeTitle'
import { OfflineBadge } from '../../../core/components/OfflineBadge'
import { Skeleton } from '../../../core/components/Skeleton'
import { useToast } from '../../../core/components/useToast'
import { InstallPromptCard } from '../../../core/pwa/InstallPromptCard'
import { getAllReceipts, listCustomers } from '../db/repository'
import type { Customer, Receipt } from '../db/types'
import { usePendingCount } from '../sync/usePendingCount'
import { getGreetingKey } from '../utils/greeting'
import { formatNaira, receiptTotalKobo } from '../utils/money'

const EMPTY_METRIC = '—'

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function HomeScreen() {
  const { showToast } = useToast()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const pendingCount = usePendingCount()

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const [loadedReceipts, loadedCustomers] = await Promise.all([
          getAllReceipts(),
          listCustomers(),
        ])
        if (active) {
          setReceipts(loadedReceipts)
          setCustomers(loadedCustomers)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('common.home.loadError'))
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

  const validReceipts = useMemo(
    () => receipts.filter((receipt) => receipt.status === RECEIPT_STATUSES[0]),
    [receipts],
  )
  const todayKey = localDateKey(new Date())
  const monthKey = todayKey.slice(0, 7)
  const todaysReceipts = validReceipts.filter(
    (receipt) => localDateKey(new Date(receipt.issuedAt)) === todayKey,
  )
  const monthlyReceipts = validReceipts.filter((receipt) =>
    localDateKey(new Date(receipt.issuedAt)).startsWith(monthKey),
  )
  const todayTotal = todaysReceipts.reduce(
    (total, receipt) => total + receiptTotalKobo(receipt.items, receipt.discountKobo),
    0,
  )
  const monthTotal = monthlyReceipts.reduce(
    (total, receipt) => total + receiptTotalKobo(receipt.items, receipt.discountKobo),
    0,
  )
  const recent = receipts.slice(0, 4)

  return (
    <>
      <div className="welcome-row">
        <div className="welcome-copy">
          {new Date().toLocaleDateString('en-NG', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </div>
        <OfflineBadge />
      </div>
      <LargeTitle title={t(getGreetingKey())} subtitle={t('common.home.subtitle')} />
      <div className="page-stack">
        <InstallPromptCard />
        <GlassCard className="hero-card">
          <span className="eyebrow">{t('common.home.todaysTransactions')}</span>
          <strong className="amount">{formatNaira(todayTotal)}</strong>
          <div className="hero-foot">
            <span>{t('common.home.receiptsCount', { count: todaysReceipts.length })}</span>
            <span>{t('common.home.pendingSyncCount', { count: pendingCount })}</span>
          </div>
        </GlassCard>
        <div className="metric-grid">
          <GlassCard className="metric-card">
            <div className="metric-label">{t('common.home.thisMonth')}</div>
            <div className="metric-value">
              {loading ? EMPTY_METRIC : formatNaira(monthTotal)}
            </div>
          </GlassCard>
          <GlassCard className="metric-card">
            <div className="metric-label">{t('common.home.customers')}</div>
            <div className="metric-value">{loading ? EMPTY_METRIC : customers.length}</div>
          </GlassCard>
        </div>
        <div className="screen-heading-row">
          <h2 className="section-title">{t('common.home.recentReceipts')}</h2>
          <Link className="glass-button glass-button-quiet" to={ROUTES.HISTORY}>
            {t('common.actions.seeAll')} <ArrowRight size={16} />
          </Link>
        </div>
        <GlassCard>
          {loading ? (
            <div className="skeleton-list">
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : recent.length ? (
            recent.map((receipt) => (
              <Link
                aria-label={t('common.home.receiptForAria', {
                  customerName: receipt.customerName,
                })}
                className="receipt-row receipt-row-link"
                key={receipt.id}
                to={ROUTES.receiptDetail(receipt.id)}
              >
                <div className="receipt-primary">
                  <div className="receipt-name">{receipt.customerName}</div>
                  <div className="receipt-meta">
                    {`${receipt.number || t('common.status.pendingSync')} · ${new Date(receipt.issuedAt).toLocaleDateString('en-NG')}`}
                  </div>
                </div>
                <div className="receipt-amount">
                  {formatNaira(receiptTotalKobo(receipt.items, receipt.discountKobo))}
                </div>
              </Link>
            ))
          ) : (
            <EmptyState
              icon={<ReceiptText size={22} />}
              title={t('common.home.emptyTitle')}
              description={t('common.home.emptyDescription')}
              action={
                <Link className="glass-button glass-button-primary" to={ROUTES.NEW_RECEIPT}>
                  <Plus size={18} /> {t('common.home.createReceiptCta')}
                </Link>
              }
            />
          )}
        </GlassCard>
        <GlassCard className="metric-card">
          <div className="screen-heading-row">
            <Sparkles size={18} color="var(--amber)" />
            <span className="muted" style={{ fontSize: 13 }}>
              {t('common.home.offlineBadgeCopy')}
            </span>
          </div>
        </GlassCard>
      </div>
    </>
  )
}
