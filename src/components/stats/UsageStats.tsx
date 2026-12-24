/* ==========================================================================
   UsageStats.tsx — a aba "Estatísticas" do perfil: quanto a pessoa usa o
   Patholytics e no quê. Calendário de atividade do último ano, totais do
   período, as ferramentas e as telas mais abertas, e o resumo do ano para
   copiar. Os números vêm de `users/{uid}/usage`, um documento por mês.
   ========================================================================== */

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Flame, Info } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ScrollX } from '@/components/ui/ScrollX'
import { Spinner } from '@/components/ui/Spinner'
import { describePath } from '@/components/search/describe'
import { TOOLS } from '@/data/tools'
import { useAuth } from '@/hooks/useAuth'
import { normalizeLanguage } from '@/i18n'
import { cn } from '@/lib/cn'
import { useSearchIndex } from '@/lib/search/useSearchIndex'
import { flushUsage, pathFromUsageKey, recordAction } from '@/lib/usage'
import { dailyActivity, heatmap, monthsIn, ranked, streaks, totals, type HeatCell, type Period } from '@/lib/usage/stats'
import type { MonthUsage } from '@/services/usage'

const PERIODS: Period[] = ['month', 'year', 'all']
const TOP = 8

/** Escala de um tom só (o acento), do mais claro ao mais escuro, nos dois temas. */
const LEVEL_FILL = [
  'var(--color-raised)',
  'color-mix(in oklab, var(--color-accent) 28%, var(--color-elevated))',
  'color-mix(in oklab, var(--color-accent) 50%, var(--color-elevated))',
  'color-mix(in oklab, var(--color-accent) 75%, var(--color-elevated))',
  'var(--color-accent)',
]

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; months: MonthUsage[] }

export function UsageStats() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const language = normalizeLanguage(i18n.language)
  const index = useSearchIndex()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [period, setPeriod] = useState<Period>('year')

  useEffect(() => {
    if (!user) return
    let alive = true
    // Manda o que ainda está na fila antes de ler, para a visita de agora já contar.
    flushUsage()
      .then(() => import('@/services/usage'))
      .then(({ loadUsage }) => loadUsage(user.uid))
      .then((months) => alive && setLoad({ status: 'ready', months }))
      .catch((error) => {
        console.error('Failed to load usage', error)
        if (alive) setLoad({ status: 'error' })
      })
    return () => {
      alive = false
    }
  }, [user])

  if (load.status === 'loading') {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="size-5" />
      </div>
    )
  }
  if (load.status === 'error') {
    return <p className="rounded-lg border border-line bg-elevated px-5 py-8 text-sm text-ink-muted">{t('stats.loadError')}</p>
  }

  const { months } = load
  if (months.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-elevated px-6 py-10 text-center">
        <p className="text-sm font-medium text-ink">{t('stats.emptyTitle')}</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">{t('stats.emptyBody')}</p>
      </div>
    )
  }

  return <StatsView months={months} period={period} onPeriod={setPeriod} language={language} index={index} />
}

export function StatsView({
  months,
  period,
  onPeriod,
  language,
  index,
}: {
  months: MonthUsage[]
  period: Period
  onPeriod: (p: Period) => void
  language: string
  index: ReturnType<typeof useSearchIndex>
}) {
  const { t } = useTranslation()
  const daily = useMemo(() => dailyActivity(months), [months])
  const streak = useMemo(() => streaks(daily), [daily])
  const sum = useMemo(() => totals(monthsIn(months, period)), [months, period])
  const toolName = (id: string) => {
    const tool = TOOLS.find((x) => x.id === id)
    return tool ? t(`tools.${tool.i18nKey}.name`) : id
  }
  const topTools = ranked(sum.tools, TOP)
  const topItems = ranked(sum.items, TOP).map(([key, n]) => ({ ...describePath(pathFromUsageKey(key), index, t), n }))
  const since = new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(new Date(`${months[0].month}-15T12:00:00`))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label={t('stats.periodLabel')} className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              onClick={() => onPeriod(p)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm transition-colors',
                period === p ? 'bg-elevated font-medium text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
              )}
            >
              {t(`stats.period.${p}`)}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-faint">{t('stats.countingSince', { date: since })}</p>
      </div>

      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line grid-cols-2 lg:grid-cols-4">
        <Tile label={t('stats.activeDays')} value={sum.activeDays} />
        <Tile label={t('stats.opens')} value={sum.opens} />
        <Tile label={t('stats.copies')} value={sum.copies} />
        <Tile label={t('stats.exports')} value={sum.exports} />
      </div>

      <Section
        title={t('stats.activityTitle')}
        aside={
          <span className="flex items-center gap-1.5 text-xs text-ink-muted">
            <Flame className={cn('size-3.5', streak.current > 0 ? 'text-accent' : 'text-ink-faint')} aria-hidden />
            {t('stats.streak', { count: streak.current })} · {t('stats.longest', { count: streak.longest })}
          </span>
        }
      >
        <Heatmap daily={daily} language={language} />
        <MonthTable months={months} language={language} />
      </Section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title={t('stats.topTools')}>
          {topTools.length ? (
            <BarList rows={topTools.map(([id, n]) => ({ key: id, label: toolName(id), value: n, path: TOOLS.find((x) => x.id === id)?.path }))} />
          ) : (
            <p className="text-sm text-ink-muted">{t('stats.nothingInPeriod')}</p>
          )}
        </Section>
        <Section title={t('stats.topItems')}>
          {topItems.length ? (
            <BarList rows={topItems.map((row) => ({ key: row.path, label: row.title, sublabel: row.context, value: row.n, path: row.path }))} />
          ) : (
            <p className="text-sm text-ink-muted">{t('stats.nothingInPeriod')}</p>
          )}
        </Section>
      </div>

      <YearSummary months={months} daily={daily} toolName={toolName} index={index} />

      <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('stats.footnote')}
      </p>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-elevated px-5 py-4">
      <p className="text-xs tracking-wider text-ink-faint uppercase">{label}</p>
      <p className="tabular mt-1.5 text-2xl font-semibold text-ink">{value.toLocaleString()}</p>
    </div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-elevated shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  )
}

/** Uma série só: rótulo à esquerda, barra fina no acento, número em tinta. */
function BarList({ rows }: { rows: { key: string; label: string; sublabel?: string; value: number; path?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ol className="space-y-3">
      {rows.map((row) => {
        const label = (
          <span className="block min-w-0">
            <span className="block truncate text-sm text-ink">{row.label}</span>
            {row.sublabel && <span className="block truncate text-xs text-ink-faint">{row.sublabel}</span>}
          </span>
        )
        return (
          <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
            {row.path ? (
              <Link to={row.path} className="min-w-0 rounded hover:underline">
                {label}
              </Link>
            ) : (
              label
            )}
            <span className="tabular text-sm text-ink-muted">{row.value.toLocaleString()}×</span>
            <span className="col-span-2 h-1.5 rounded-full bg-raised">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Heatmap({ daily, language }: { daily: Map<string, number>; language: string }) {
  const { t } = useTranslation()
  const columns = useMemo(() => heatmap(daily), [daily])
  const [hover, setHover] = useState<HeatCell | null>(null)
  const dayFormat = new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const monthFormat = new Intl.DateTimeFormat(language, { month: 'short' })
  const weekdayFormat = new Intl.DateTimeFormat(language, { weekday: 'short' })
  const activeDays = columns.flat().filter((c) => c.value > 0).length

  // Rótulo de mês sobre a primeira semana que começa nele.
  const monthLabels = columns.map((column, i) => {
    const first = column[0].date
    const previous = i > 0 ? columns[i - 1][0].date : null
    return !previous || previous.getMonth() !== first.getMonth() ? monthFormat.format(first) : ''
  })

  const describe = (cell: HeatCell) => `${dayFormat.format(cell.date)} · ${t('stats.uses', { count: cell.value })}`

  // SVG em unidades de célula: escala com a largura do painel e, no celular,
  // não desce de um piso legível (aí o quadro rola de lado).
  const CELL = 11
  const STEP = 14
  const LEFT = 30
  const TOP = 14
  const width = LEFT + columns.length * STEP
  const height = TOP + 7 * STEP

  return (
    <div>
      <ScrollX>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block w-full min-w-[640px]"
          role="img"
          aria-label={t('stats.heatmapLabel', { count: activeDays })}
          onPointerLeave={() => setHover(null)}
        >
          {monthLabels.map((label, i) =>
            label ? (
              <text key={i} x={LEFT + i * STEP} y={9} fontSize={8} fill="var(--color-ink-faint)">
                {label}
              </text>
            ) : null,
          )}
          {columns[0].map((cell, i) =>
            i % 2 === 1 ? (
              <text key={i} x={0} y={TOP + i * STEP + 8.5} fontSize={8} fill="var(--color-ink-faint)">
                {weekdayFormat.format(cell.date)}
              </text>
            ) : null,
          )}
          {columns.map((column, w) =>
            column.map((cell, d) =>
              cell.future ? null : (
                <rect
                  key={cell.key}
                  x={LEFT + w * STEP}
                  y={TOP + d * STEP}
                  width={CELL}
                  height={CELL}
                  rx={2}
                  fill={LEVEL_FILL[cell.level]}
                  stroke={hover?.key === cell.key ? 'var(--color-ink)' : 'none'}
                  strokeWidth={1.2}
                  onPointerEnter={() => setHover(cell)}
                >
                  <title>{describe(cell)}</title>
                </rect>
              ),
            ),
          )}
        </svg>
      </ScrollX>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
        <span className="min-h-4" aria-live="polite">
          {hover ? describe(hover) : t('stats.heatmapHint')}
        </span>
        <span className="flex items-center gap-1.5 text-ink-faint" aria-hidden>
          {t('stats.less')}
          {LEVEL_FILL.map((fill, i) => (
            <span key={i} className="size-[11px] rounded-[2px]" style={{ background: fill }} />
          ))}
          {t('stats.more')}
        </span>
      </div>
    </div>
  )
}

/** Os mesmos números do calendário, mês a mês, em tabela. */
function MonthTable({ months, language }: { months: MonthUsage[]; language: string }) {
  const { t } = useTranslation()
  const format = new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' })
  return (
    <details className="mt-4 border-t border-line pt-3">
      <summary className="cursor-pointer text-xs text-ink-muted hover:text-ink">{t('stats.tableToggle')}</summary>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-ink-faint">
            <th className="py-1.5 font-medium">{t('stats.tableMonth')}</th>
            <th className="py-1.5 text-right font-medium">{t('stats.activeDays')}</th>
            <th className="py-1.5 text-right font-medium">{t('stats.opens')}</th>
            <th className="py-1.5 text-right font-medium">{t('stats.copies')}</th>
          </tr>
        </thead>
        <tbody className="tabular divide-y divide-line">
          {[...months].reverse().map((m) => {
            const sum = totals([m])
            return (
              <tr key={m.month}>
                <td className="py-1.5 text-ink">{format.format(new Date(`${m.month}-15T12:00:00`))}</td>
                <td className="py-1.5 text-right text-ink-muted">{sum.activeDays}</td>
                <td className="py-1.5 text-right text-ink-muted">{sum.opens}</td>
                <td className="py-1.5 text-right text-ink-muted">{sum.copies}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </details>
  )
}

/** "Seu 2026": o ano corrente em números, com um texto pronto para copiar. */
function YearSummary({
  months,
  daily,
  toolName,
  index,
}: {
  months: MonthUsage[]
  daily: Map<string, number>
  toolName: (id: string) => string
  index: ReturnType<typeof useSearchIndex>
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const year = new Date().getFullYear()
  const sum = totals(months.filter((m) => m.month.startsWith(`${year}-`)))
  const yearDaily = new Map([...daily].filter(([k]) => k.startsWith(`${year}-`)))
  const longest = streaks(yearDaily).longest
  const [favTool] = ranked(sum.tools, 1)
  const [favItemKey] = ranked(sum.items, 1)
  const favItem = favItemKey ? describePath(pathFromUsageKey(favItemKey[0]), index, t).title : null

  if (sum.opens === 0) return null

  const lines = [
    t('stats.year.title', { year }),
    t('stats.year.days', { count: sum.activeDays }),
    t('stats.year.opens', { count: sum.opens }),
    sum.copies ? t('stats.year.copies', { count: sum.copies }) : null,
    sum.exports ? t('stats.year.exports', { count: sum.exports }) : null,
    favTool ? t('stats.year.favTool', { name: toolName(favTool[0]), count: favTool[1] }) : null,
    favItem ? t('stats.year.favItem', { name: favItem }) : null,
    longest > 1 ? t('stats.year.streak', { count: longest }) : null,
  ].filter((x): x is string => Boolean(x))

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${lines.join('\n')}\n— Patholytics`)
      recordAction('copy')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Sem permissão de área de transferência: o texto continua na tela.
    }
  }

  return (
    <section className="overflow-hidden rounded-lg border border-accent/30 bg-accent-soft/60">
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{lines[0]}</h2>
          <ul className="mt-3 space-y-1.5 text-sm text-ink">
            {lines.slice(1).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <Button variant="secondary" onClick={() => void copy()}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? t('stats.year.copied') : t('stats.year.copy')}
        </Button>
      </div>
    </section>
  )
}
