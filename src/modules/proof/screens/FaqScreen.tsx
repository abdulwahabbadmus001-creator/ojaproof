import { ChevronDown, ChevronUp, CircleHelp, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { env } from '../../../config/env'
import { getFaqData, t } from '../../../content'
import { CopyButton } from '../../../core/components/CopyButton'
import { EmptyState } from '../../../core/components/EmptyState'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'

const ALL_CATEGORY = 'all'

function interpolateEntryText(text: string): string {
  return text
    .replace(/\{\{\s*appName\s*\}\}/g, env.appName)
    .replace(/\{\{\s*supportEmail\s*\}\}/g, env.supportEmail)
}

export function FaqScreen() {
  const [searchParams] = useSearchParams()
  const entryParam = searchParams.get('entry') ?? ''
  const faqData = getFaqData()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>(ALL_CATEGORY)
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!entryParam) return
    const element = document.getElementById(`faq-${entryParam}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [entryParam])

  const entries = useMemo(
    () =>
      faqData.entries.map((entry) => ({
        ...entry,
        question: interpolateEntryText(entry.question),
        answer: interpolateEntryText(entry.answer),
      })),
    [faqData.entries],
  )

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((entry) => {
      const matchesCat = category === ALL_CATEGORY || entry.category === category
      const matchesSearch =
        !q ||
        entry.question.toLowerCase().includes(q) ||
        entry.answer.toLowerCase().includes(q)
      return matchesCat && matchesSearch
    })
  }, [category, entries, search])

  function toggleEntry(id: string, currentlyOpen: boolean): void {
    setOpenIds((prev) => ({ ...prev, [id]: !currentlyOpen }))
  }

  return (
    <>
      <PageHeader
        title={t('faq.title')}
        subtitle={t('faq.subtitle', { appName: env.appName })}
      />
      <div className="page-stack">
        <GlassCard className="history-filters">
          <label className="search-field">
            <Search size={18} />
            <input
              aria-label={t('faq.searchAria')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('faq.searchPlaceholder')}
            />
            {search && (
              <button
                type="button"
                aria-label={t('common.actions.clear')}
                onClick={() => setSearch('')}
              >
                <X size={17} />
              </button>
            )}
          </label>

          <div className="faq-chips" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={category === ALL_CATEGORY}
              className={`faq-chip ${category === ALL_CATEGORY ? 'active' : ''}`}
              onClick={() => setCategory(ALL_CATEGORY)}
            >
              {t('faq.allCategories')}
            </button>
            {Object.entries(faqData.categories).map(([catKey, catLabel]) => (
              <button
                key={catKey}
                type="button"
                role="tab"
                aria-selected={category === catKey}
                className={`faq-chip ${category === catKey ? 'active' : ''}`}
                onClick={() => setCategory(catKey)}
              >
                {catLabel}
              </button>
            ))}
          </div>
        </GlassCard>

        {filteredEntries.length === 0 ? (
          <GlassCard>
            <EmptyState
              icon={<CircleHelp size={22} />}
              title={t('faq.emptyTitle')}
              description={t('faq.emptyDescription')}
            />
          </GlassCard>
        ) : (
          <div className="page-stack">
            {filteredEntries.map((item) => {
              const isOpen = openIds[item.id] ?? item.id === entryParam
              return (
                <GlassCard
                  key={item.id}
                  id={`faq-${item.id}`}
                  className="faq-item-card"
                >
                  <button
                    type="button"
                    className="faq-question-button"
                    aria-expanded={isOpen}
                    onClick={() => toggleEntry(item.id, isOpen)}
                  >
                    <strong>{item.question}</strong>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isOpen && (
                    <div className="faq-answer-panel">
                      <p className="muted" style={{ margin: '0 0 0.75rem' }}>
                        {item.answer}
                      </p>
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <CopyButton
                          label={t('faq.copyAnswer')}
                          text={`${item.question}\n\n${item.answer}`}
                        />
                      </div>
                    </div>
                  )}
                </GlassCard>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
