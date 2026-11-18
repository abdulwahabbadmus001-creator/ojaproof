import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  APP_EVENTS,
  RECEIPT_STATUSES,
  ROUTES,
  STATUS_FILTERS,
  SYNC_STATES,
  type StatusFilter,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassCard } from '../../../core/components/GlassCard'
import { LargeTitle } from '../../../core/components/LargeTitle'
import { Skeleton } from '../../../core/components/Skeleton'
import { useToast } from '../../../core/components/useToast'
import { ReceiptStatusBadge } from '../components/ReceiptStatusBadge'
import { getAllReceipts } from '../db/repository'
import type { Receipt } from '../db/types'
import { formatNaira, receiptTotalKobo } from '../utils/money'

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function HistoryScreen() {
  const { showToast } = useToast()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>(STATUS_FILTERS[0])
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [visibleCount, setVisibleCount] = useState(env.pageSize)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const allReceipts = await getAllReceipts()
        if (active) {
          setReceipts(allReceipts)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('history.loadError'))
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
    const normalizedSearch = search.trim().toLowerCase()
    return receipts.filter((receipt) => {
      const dateKey = localDateKey(new Date(receipt.issuedAt))
      const matchesSearch =
        !normalizedSearch ||
        [
          receipt.customerName,
          receipt.customerPhone,
          receipt.customerEmail,
          receipt.number,
          receipt.publicCode,
          ...receipt.items.map((item) => `${item.description} ${item.serialNumber}`),
        ].some((value) => value.toLowerCase().includes(normalizedSearch))
      const matchesStatus =
        status === STATUS_FILTERS[0] ||
        (status === STATUS_FILTERS[3] && receipt.status === RECEIPT_STATUSES[1]) ||
        (status === STATUS_FILTERS[2] && receipt.syncState !== SYNC_STATES[1]) ||
        (status === STATUS_FILTERS[1] &&
          receipt.status === RECEIPT_STATUSES[0] &&
          receipt.syncState === SYNC_STATES[1])
      return (
        matchesSearch &&
        matchesStatus &&
        (!fromDate || dateKey >= fromDate) &&
        (!toDate || dateKey <= toDate)
      )
    })
  }, [fromDate, receipts, search, status, toDate])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || loading || visibleCount >= filtered.length) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((count) => Math.min(count + env.pageSize, filtered.length))
        }
      },
      { rootMargin: '240px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [filtered.length, loading, visibleCount])

  const resetFilters = () => {
    setSearch('')
    setStatus(STATUS_FILTERS[0])
    setFromDate('')
    setToDate('')
    setVisibleCount(env.pageSize)
  }

  return (
    <>
      <LargeTitle title={t('history.title')} subtitle={t('history.subtitle')} />
      <div className="page-stack">
        <GlassCard className="history-filters">
          <label className="search-field">
            <Search size={18} />
            <input
              aria-label={t('history.searchAria')}
              onChange={(event) => {
                setSearch(event.target.value)
                setVisibleCount(env.pageSize)
              }}
              placeholder={t('history.searchPlaceholder')}
              value={search}
            />
            {search && (
              <button
                aria-label={t('history.clearSearchAria')}
                onClick={() => {
                  setSearch('')
                  setVisibleCount(env.pageSize)
                }}
                type="button"
              >
                <X size={17} />
              </button>
            )}
          </label>
          <div className="screen-heading-row filter-heading">
            <span>
              <SlidersHorizontal size={15} /> {t('history.filterHeading')}
            </span>
            {(status !== STATUS_FILTERS[0] || fromDate || toDate) && (
              <button className="clear-filter" onClick={resetFilters} type="button">
                {t('common.actions.clear')}
              </button>
            )}
          </div>
          <div className="filter-grid">
            <label className="field">
              <span>{t('history.statusLabel')}</span>
              <select
                aria-label={t('history.statusAria')}
                onChange={(event) => {
                  setStatus(event.target.value as StatusFilter)
                  setVisibleCount(env.pageSize)
                }}
                value={status}
              >
                <option value={STATUS_FILTERS[0]}>{t('history.statusAll')}</option>
                <option value={STATUS_FILTERS[1]}>{t('history.statusValid')}</option>
                <option value={STATUS_FILTERS[2]}>{t('history.statusPending')}</option>
                <option value={STATUS_FILTERS[3]}>{t('history.statusVoided')}</option>
              </select>
            </label>
            <span />
            <label className="field">
              <span>{t('history.fromLabel')}</span>
              <input
                aria-label={t('history.fromAria')}
                onChange={(event) => {
                  setFromDate(event.target.value)
                  setVisibleCount(env.pageSize)
                }}
                type="date"
                value={fromDate}
              />
            </label>
            <label className="field">
              <span>{t('history.toLabel')}</span>
              <input
                aria-label={t('history.toAria')}
                onChange={(event) => {
                  setToDate(event.target.value)
                  setVisibleCount(env.pageSize)
                }}
                type="date"
                value={toDate}
              />
            </label>
          </div>
        </GlassCard>

        <div className="screen-heading-row history-count">
          <h2 className="section-title">
            {loading
              ? t('history.loadingReceipts')
              : filtered.length === 1
                ? t('history.receiptSingular', { count: filtered.length })
                : t('history.receiptPlural', { count: filtered.length })}
          </h2>
        </div>
        <GlassCard className="history-list">
          {loading ? (
            <div className="skeleton-list">
              <Skeleton height={56} />
              <Skeleton height={56} />
              <Skeleton height={56} />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={
                receipts.length
                  ? t('history.emptyFilteredTitle')
                  : t('history.emptyInitialTitle')
              }
              description={
                receipts.length
                  ? t('history.emptyFilteredDesc')
                  : t('history.emptyInitialDesc')
              }
            />
          ) : (
            filtered.slice(0, visibleCount).map((receipt) => (
              <Link
                className="receipt-row receipt-row-link"
                key={receipt.id}
                to={ROUTES.receiptDetail(receipt.id)}
              >
                <div className="receipt-primary">
                  <div className="receipt-name">
                    {receipt.customerName || t('history.unnamedCustomer')}
                  </div>
                  <div className="receipt-meta">
                    {`${receipt.number || t('common.status.pendingSync')} · ${new Date(receipt.issuedAt).toLocaleDateString('en-NG')}`}
                  </div>
                  <ReceiptStatusBadge status={receipt.status} syncState={receipt.syncState} />
                </div>
                <div className="receipt-amount">
                  {formatNaira(receiptTotalKobo(receipt.items, receipt.discountKobo))}
                </div>
              </Link>
            ))
          )}
        </GlassCard>
        {visibleCount < filtered.length && (
          <div aria-hidden="true" className="history-sentinel" ref={sentinelRef} />
        )}
      </div>
    </>
  )
}
