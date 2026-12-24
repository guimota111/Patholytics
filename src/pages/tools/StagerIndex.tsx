import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Info, Search, X } from 'lucide-react'
import { CALCULATOR_TABS, SectionTabs } from '@/components/ui/SectionTabs'
import { OrganIcon } from '@/components/icons/OrganIcons'
import { calculators, groupBySection } from '@/tools/stager/registry'

/** Busca simples por nome, seção e sistema — sem acento e sem caixa. */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export default function StagerIndexPage() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const sectionRefs = useRef(new Map<string, HTMLElement>())

  const groups = useMemo(() => {
    const needle = fold(query.trim())
    if (!needle) return groupBySection()
    const matches = calculators.filter((calc) =>
      fold(`${calc.name} ${calc.section} ${calc.system} ${calc.summary ?? ''}`).includes(needle),
    )
    return groupBySection(matches)
  }, [query])

  const allSections = useMemo(() => groupBySection().map(([section]) => section), [])
  const total = groups.reduce((sum, [, items]) => sum + items.length, 0)

  return (
    <div className="shell py-10">
      <SectionTabs tabs={CALCULATOR_TABS} labelKey="tools.reportCalculators.name" />
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {t('tools.stager.name')}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{t('stager.subtitle')}</p>
      </header>

      <div className="relative mt-6 sm:max-w-xl">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-faint"
          aria-hidden
        />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('stager.searchPlaceholder')}
          aria-label={t('stager.searchPlaceholder')}
          className="h-12 w-full rounded-lg border border-line bg-surface pr-10 pl-11 text-base text-ink shadow-sm transition-colors placeholder:text-ink-faint hover:border-line-strong focus:border-accent/60"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('stager.clearSearch')}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-2 text-ink-faint transition-colors hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {/* Um clique leva direto à seção, sem rolar a lista inteira. */}
      {!query && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs text-ink-faint">{t('stager.jumpTo')}</span>
          {allSections.map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => sectionRefs.current.get(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-muted transition-colors hover:border-accent/50 hover:text-ink"
            >
              {section}
            </button>
          ))}
        </div>
      )}

      {total === 0 ? (
        <div className="mt-10 space-y-3">
          <p className="text-sm text-ink-muted">{t('stager.noResults')}</p>
          <p className="text-xs text-ink-faint">{t('stager.noResultsHint')}</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="rounded-md border border-line bg-surface px-3.5 py-2 text-sm text-ink transition-colors hover:border-line-strong"
          >
            {t('stager.clearSearch')}
          </button>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {groups.map(([section, items]) => (
            <section
              key={section}
              ref={(el) => {
                if (el) sectionRefs.current.set(section, el)
                else sectionRefs.current.delete(section)
              }}
              className="scroll-mt-20"
            >
              <h2 className="border-b border-line pb-3 text-sm font-semibold tracking-tight text-ink">{section}</h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {items.map((calc) => (
                  <Link
                    key={calc.id}
                    to={`/tools/stager/${calc.id}`}
                    className="group flex items-center gap-3.5 rounded-lg border border-line bg-elevated p-4 shadow-card transition-colors hover:border-accent/40 hover:bg-raised"
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface/50 p-1.5">
                      <OrganIcon organId={calc.organId} className="h-full w-full object-contain" />
                    </span>
                    <span className="min-w-0">
                      <h3 className="text-sm font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">
                        {calc.name}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-faint">{calc.summary}</p>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="mt-14 flex items-start gap-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('stager.disclaimer')}
      </p>
    </div>
  )
}
