import { Download, WifiOff } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { fetchReportSummaryRemote, isSessionAuthenticated } from '../../../api/client'
import {
  APP_EVENTS,
  EXPORT_CONFIG,
  RECEIPT_STATUSES,
  REPORT_PERIODS,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { CopyButton } from '../../../core/components/CopyButton'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'
import { useToast } from '../../../core/components/useToast'
import { getAllReceipts } from '../db/repository'
import type { Receipt, ReportSummaryData } from '../db/types'
import { formatNaira, receiptTotalKobo } from '../utils/money'

const EMPTY_METRIC = '—'

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function koboToNairaDecimal(kobo: number): string {
  return (kobo / 100).toFixed(2)
}

function sanitizeFormulaValue(raw: string): string {
  const trimmed = raw.trimStart()
  if (
    trimmed.length > 0 &&
    (EXPORT_CONFIG.FORMULA_PREFIXES as readonly string[]).includes(trimmed[0])
  ) {
    return `'${raw}`
  }
  return raw
}

function csvCell(value: string | number): string {
  const safeString = sanitizeFormulaValue(String(value).replace(/\r?\n/g, ' '))
  return `"${safeString.replace(/"/g, '""')}"`
}

function createCleanCsv(receipts: Receipt[]): string {
  const headers = [
    t('reports.csvColumns.number'),
    t('reports.csvColumns.publicCode'),
    t('reports.csvColumns.issuedAt'),
    t('reports.csvColumns.recordType'),
    t('reports.csvColumns.status'),
    t('reports.csvColumns.customerName'),
    t('reports.csvColumns.customerPhone'),
    t('reports.csvColumns.customerEmail'),
    t('reports.csvColumns.itemsSummary'),
    t('reports.csvColumns.serialNumbers'),
    t('reports.csvColumns.subtotalNaira'),
    t('reports.csvColumns.discountNaira'),
    t('reports.csvColumns.totalNaira'),
    t('reports.csvColumns.amountPaidNaira'),
    t('reports.csvColumns.balanceNaira'),
    t('reports.csvColumns.paymentMethod'),
    t('reports.csvColumns.notes'),
  ]

  const rows = [
    headers,
    ...receipts.map((receipt) => {
      const subtotalKobo = receipt.items.reduce(
        (sum, item) => sum + item.quantity * item.unitPriceKobo,
        0,
      )
      const totalKobo = receiptTotalKobo(receipt.items, receipt.discountKobo)
      const balanceKobo = Math.max(0, totalKobo - receipt.amountPaidKobo)
      return [
        receipt.number || t('common.status.pendingSync'),
        receipt.publicCode,
        receipt.issuedAt,
        receipt.recordType,
        receipt.status,
        receipt.customerName,
        receipt.customerPhone,
        receipt.customerEmail,
        receipt.items.map((item) => `${item.description} x ${item.quantity}`).join('; '),
        receipt.items
          .map((item) => item.serialNumber)
          .filter(Boolean)
          .join('; '),
        koboToNairaDecimal(subtotalKobo),
        koboToNairaDecimal(receipt.discountKobo),
        koboToNairaDecimal(totalKobo),
        koboToNairaDecimal(receipt.amountPaidKobo),
        koboToNairaDecimal(balanceKobo),
        receipt.paymentMethod,
        receipt.notes,
      ]
    }),
  ]
  return `${EXPORT_CONFIG.UTF8_BOM}${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
}

export function ReportsScreen() {
  const { showToast } = useToast()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [remoteSummaries, setRemoteSummaries] = useState<{
    day?: ReportSummaryData
    week?: ReportSummaryData
    month?: ReportSummaryData
  } | null>(null)
  const [isOfflineFigures, setIsOfflineFigures] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const localValues = await getAllReceipts()
        if (!active) return
        setReceipts(localValues)

        if (navigator.onLine && isSessionAuthenticated() && !env.useMock) {
          try {
            const [day, week, month] = await Promise.all([
              fetchReportSummaryRemote(REPORT_PERIODS[0]),
              fetchReportSummaryRemote(REPORT_PERIODS[1]),
              fetchReportSummaryRemote(REPORT_PERIODS[2]),
            ])
            if (active) {
              setRemoteSummaries({ day, week, month })
              setIsOfflineFigures(false)
              setLoading(false)
            }
            return
          } catch {
            // Fall back to local calculation with "Offline figures" badge
          }
        }

        if (active) {
          setRemoteSummaries(null)
          setIsOfflineFigures(true)
          setLoading(false)
        }
      } catch {
        if (active) {
          setLoading(false)
          showToast(t('reports.loadError'))
        }
      }
    }
    const refresh = () => {
      void load()
    }
    refresh()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [showToast])

  const validReceipts = useMemo(
    () => receipts.filter((receipt) => receipt.status === RECEIPT_STATUSES[0]),
    [receipts],
  )
  const todayKey = localDateKey(new Date())
  const date = new Date()
  const weekStart = new Date(date)
  const mondayOffset = (weekStart.getDay() + 6) % 7
  weekStart.setDate(weekStart.getDate() - mondayOffset)
  const weekKey = localDateKey(weekStart)
  const monthKey = todayKey.slice(0, 7)

  const dailyReceipts = validReceipts.filter(
    (receipt) => localDateKey(new Date(receipt.issuedAt)) === todayKey,
  )
  const weeklyReceipts = validReceipts.filter((receipt) => {
    const key = localDateKey(new Date(receipt.issuedAt))
    return key >= weekKey && key <= todayKey
  })
  const monthlyReceipts = validReceipts.filter((receipt) => {
    const key = localDateKey(new Date(receipt.issuedAt))
    return key.startsWith(monthKey) && key <= todayKey
  })

  const calcTotal = (list: Receipt[]) =>
    list.reduce((sum, receipt) => sum + receiptTotalKobo(receipt.items, receipt.discountKobo), 0)

  const dayTotalKobo = remoteSummaries?.day
    ? remoteSummaries.day.totalSalesKobo + remoteSummaries.day.totalPurchasesKobo
    : calcTotal(dailyReceipts)
  const dayCount = remoteSummaries?.day ? remoteSummaries.day.receiptCount : dailyReceipts.length

  const weekTotalKobo = remoteSummaries?.week
    ? remoteSummaries.week.totalSalesKobo + remoteSummaries.week.totalPurchasesKobo
    : calcTotal(weeklyReceipts)
  const weekCount = remoteSummaries?.week
    ? remoteSummaries.week.receiptCount
    : weeklyReceipts.length

  const monthTotalKobo = remoteSummaries?.month
    ? remoteSummaries.month.totalSalesKobo + remoteSummaries.month.totalPurchasesKobo
    : calcTotal(monthlyReceipts)
  const monthCount = remoteSummaries?.month
    ? remoteSummaries.month.receiptCount
    : monthlyReceipts.length

  const csv = useMemo(() => createCleanCsv(receipts), [receipts])

  const exportCsv = () => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${env.exportFilenamePrefix}-receipts-${todayKey}.csv`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast(t('reports.exportToast'))
  }

  return (
    <>
      <PageHeader
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        rightAction={
          isOfflineFigures ? (
            <span className="offline-badge">
              <WifiOff size={14} /> {t('reports.offlineFiguresBadge')}
            </span>
          ) : null
        }
      />
      <div className="page-stack">
        <div className="report-period">
          <GlassCard className="report-card">
            <span>{t('reports.today')}</span>
            <strong>{loading ? EMPTY_METRIC : formatNaira(dayTotalKobo)}</strong>
            <small>{t('reports.receiptsCount', { count: dayCount })}</small>
          </GlassCard>
          <GlassCard className="report-card">
            <span>{t('reports.thisWeek')}</span>
            <strong>{loading ? EMPTY_METRIC : formatNaira(weekTotalKobo)}</strong>
            <small>{t('reports.receiptsCount', { count: weekCount })}</small>
          </GlassCard>
          <GlassCard className="report-card">
            <span>{t('reports.thisMonth')}</span>
            <strong>{loading ? EMPTY_METRIC : formatNaira(monthTotalKobo)}</strong>
            <small>{t('reports.receiptsCount', { count: monthCount })}</small>
          </GlassCard>
        </div>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('reports.exportTitle')}</h2>
          <p className="muted export-description">{t('reports.exportDescription')}</p>
          <div className="export-actions">
            <button
              className="glass-button glass-button-primary"
              onClick={exportCsv}
              type="button"
            >
              <Download size={17} /> {t('reports.downloadCsvButton')}
            </button>
            <CopyButton label={t('reports.copyCsvButton')} text={csv} />
          </div>
        </GlassCard>
        {!loading && receipts.length === 0 && (
          <GlassCard>
            <EmptyState
              title={t('reports.emptyTitle')}
              description={t('reports.emptyDescription')}
            />
          </GlassCard>
        )}
      </div>
    </>
  )
}
