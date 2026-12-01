import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Info, Search, X } from 'lucide-react'
import { CALCULATOR_TABS, SectionTabs } from '@/components/ui/SectionTabs'
import { groupBySection, type CalculatorSuite } from '../types'

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Índice de uma suíte: busca e cartões compactos por seção. */
export function SuiteIndex({ suite }: { suite: CalculatorSuite }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const needle = fold(query.trim())
    if (!needle) return groupBySection(suite)
    const matches = suite.calculators.filter((calc) =>
      fold(`${calc.name} ${calc.section} ${calc.system} ${calc.summary ?? ''}`).includes(needle),
    )
    return groupBySection(suite, matches)
  }, [suite, query])

  const total = groups.reduce((sum, [, items]) => sum + items.length, 0)

  return (
    <div className="shell py-10">
      <SectionTabs tabs={CALCULATOR_TABS} labelKey="tools.reportCalculators.name" />
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t(`tools.${suite.toolKey}.name`)}</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{t(`suites.${suite.i18nKey}.subtitle`)}</p>
      </header>

      <div className="relative mt-6 sm:max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-faint" aria-hidden />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('suites.searchPlaceholder')}
          aria-label={t('suites.searchPlaceholder')}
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

      {total === 0 ? (
        <div className="mt-10 space-y-3">
          <p className="text-sm text-ink-muted">{t('stager.noResults')}</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="rounded-md border border-line bg-surface px-3.5 py-2 text-sm text-ink transition-colors hover:border-line-strong"
          >
            {t('stager.clearSearch')}
          </button>
        </div>
      ) : (
        // Uma grade só: são poucas calculadoras por seção, e a seção vira o rótulo do cartão.
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {groups.flatMap(([section, items]) =>
            items.map((calc) => (
              <Link
                key={calc.id}
                to={`${suite.basePath}/${calc.id}`}
                className="group flex h-full flex-col justify-between rounded-lg border border-line bg-elevated p-5 shadow-card transition-colors hover:border-accent/40 hover:bg-raised"
              >
                <div>
                  <p className="text-xs text-ink-faint">{section}</p>
                  <h3 className="mt-1 text-sm font-semibold tracking-tight text-ink transition-colors group-hover:text-accent">
                    {calc.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-faint">{calc.summary}</p>
                </div>
                <span className="mt-4 inline-flex w-fit rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                  {calc.system}
                </span>
              </Link>
            )),
          )}
        </div>
      )}

      <p className="mt-14 flex items-start gap-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t(`suites.${suite.i18nKey}.disclaimer`)}
      </p>
    </div>
  )
}
