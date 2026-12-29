import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'
import type { EarningsResult } from '../engine'
import { money, moneyRound, percent } from '../format'

const total = (values: number[]) => values.reduce((a, b) => a + b, 0)

/** O resumo ao lado do formulário: o líquido, o acerto do IR e o INSS. */
export function ResultPanel({ result: r }: { result: EarningsResult }) {
  const { t } = useTranslation()
  if (r.gross <= 0) {
    return <p className="rounded-xl border-2 border-line bg-elevated px-5 py-8 text-center text-sm leading-relaxed text-ink-muted">{t('earnings.result.empty')}</p>
  }

  const { balance } = r.annual
  const owes = balance < -1
  const refunds = balance > 1
  const ir13 = total(r.sources.map((s) => s.thirteenthTax))

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border-2 border-accent/40 bg-accent-soft shadow-card">
        <div className="px-5 py-4">
          <h2 className="text-xs font-semibold tracking-wider text-accent-ink uppercase">{t('earnings.result.netTitle')}</h2>
          <p className="tabular mt-1 text-3xl font-bold text-accent-ink">
            {moneyRound(r.realNet / 12)}
            <span className="ml-1.5 text-sm font-medium">{t('earnings.result.perMonth')}</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">{t('earnings.result.netHint', { value: moneyRound(r.realNet), pct: percent(r.realNet / r.gross) })}</p>
        </div>
        <dl className="divide-y divide-accent/20 border-t border-accent/20 text-sm">
          <Row label={t('earnings.result.gross')} value={moneyRound(r.gross)} />
          <Row label={t('earnings.result.inss')} value={moneyRound(-(r.inss - r.inssExcess))} />
          <Row label={t('earnings.result.incomeTax')} value={moneyRound(-(r.annual.tax + r.annual.minimumTax + ir13))} />
          <Row label={t('earnings.result.companyTax')} value={moneyRound(-total(r.sources.map((s) => s.companyTax)))} hide={!r.company} />
          <Row label={t('earnings.result.iss')} value={moneyRound(-total(r.sources.map((s) => s.iss)))} hide={total(r.sources.map((s) => s.iss)) === 0} />
          <Row label={t('earnings.result.costs')} value={moneyRound(-total(r.sources.map((s) => s.costs)))} hide={total(r.sources.map((s) => s.costs)) === 0} />
          <Row label={t('earnings.result.net')} value={moneyRound(r.realNet)} strong />
        </dl>
        {r.fgts > 0 && <p className="border-t border-accent/20 px-5 py-2.5 text-xs text-ink-muted">{t('earnings.result.fgts', { value: moneyRound(r.fgts) })}</p>}
      </section>

      <section
        className={cn(
          'rounded-xl border-2 px-5 py-4 shadow-card',
          owes ? 'border-warning/40 bg-warning-soft' : refunds ? 'border-success/40 bg-success/10' : 'border-line bg-elevated',
        )}
      >
        <h2 className={cn('text-xs font-semibold tracking-wider uppercase', owes ? 'text-warning' : refunds ? 'text-success' : 'text-ink-faint')}>
          {t(owes ? 'earnings.result.owesTitle' : refunds ? 'earnings.result.refundTitle' : 'earnings.result.evenTitle')}
        </h2>
        <p className="tabular mt-1 text-2xl font-bold text-ink">{money(Math.abs(balance))}</p>
        <dl className="mt-2 space-y-1 text-sm text-ink">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">{t('earnings.result.paid')}</dt>
            <dd className="tabular font-medium">{money(r.annual.paid + r.annual.dividendTax)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">{t('earnings.result.due')}</dt>
            <dd className="tabular font-medium">{money(r.annual.tax + r.annual.minimumTax)}</dd>
          </div>
        </dl>
        <p className="mt-2.5 text-xs leading-relaxed text-ink">
          {owes
            ? t(r.sources.filter((s) => s.taxable > 0).length > 1 ? 'earnings.result.owesMany' : 'earnings.result.owesOne', { value: moneyRound(-balance / 12) })
            : t(refunds ? 'earnings.result.refundHint' : 'earnings.result.evenHint')}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
          {t(r.annual.model === 'full' ? 'earnings.result.modelFull' : 'earnings.result.modelSimplified', { value: moneyRound(r.annual.deductions) })}
          {r.annual.minimumTax > 0 && ` ${t('earnings.result.minimumTax', { value: moneyRound(r.annual.minimumTax) })}`}
        </p>
      </section>

      {r.inssExcess > 1 && (
        <section className="rounded-xl border-2 border-success/40 bg-success/10 px-5 py-4 shadow-card">
          <h2 className="text-xs font-semibold tracking-wider text-success uppercase">{t('earnings.result.inssTitle')}</h2>
          <p className="tabular mt-1 text-2xl font-bold text-ink">{money(r.inssExcess)}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink">{t('earnings.result.inssHint')}</p>
        </section>
      )}
    </div>
  )
}

function Row({ label, value, strong, hide }: { label: string; value: string; strong?: boolean; hide?: boolean }) {
  if (hide) return null
  return (
    <div className={cn('flex justify-between gap-4 px-5 py-2', strong && 'font-semibold')}>
      <dt className={strong ? 'text-ink' : 'text-ink-muted'}>{label}</dt>
      <dd className="tabular text-ink">{value}</dd>
    </div>
  )
}

/** Fonte por fonte, e o que sobra de cada lâmina. */
export function Comparison({ result: r, nameOf }: { result: EarningsResult; nameOf: (id: string) => string }) {
  const { t } = useTranslation()
  const rows = r.sources.filter((s) => s.gross > 0)
  const items = rows.flatMap((s) => s.items.map((it) => ({ ...it, source: nameOf(s.id) })))
  const dash = '—'
  return (
    <div className="space-y-6">
      <Table
        title={t('earnings.table.title')}
        hint={t('earnings.table.hint')}
        head={['source', 'gross', 'withheld', 'cash', 'adjustment', 'net', 'kept', 'perSlide', 'perHour'].map((k) => t(`earnings.table.${k}`))}
        rows={rows.map((s) => ({
          key: s.id,
          cells: [
            nameOf(s.id),
            moneyRound(s.gross / s.months),
            moneyRound(-(s.gross - s.cashNet) / s.months),
            moneyRound(s.cashNet / s.months),
            moneyRound((s.realNet - s.cashNet) / s.months),
            <strong key="n" className="font-semibold text-accent-ink">{moneyRound(s.realNet / s.months)}</strong>,
            percent(s.realNet / s.gross),
            s.slides > 0 ? money(s.realNet / s.slides) : dash,
            s.hours > 0 ? money(s.realNet / s.hours) : dash,
          ],
        }))}
      />
      {items.length > 0 && (
        <Table
          title={t('earnings.units.title')}
          hint={t('earnings.units.hint')}
          head={['item', 'source', 'gross', 'net', 'perSlide'].map((k) => t(`earnings.units.${k}`))}
          rows={items.map((it, i) => ({
            key: it.id,
            cells: [
              it.label || t('earnings.units.unnamed', { n: i + 1 }),
              it.source,
              money(it.grossPerUnit),
              <strong key="n" className="font-semibold text-accent-ink">{money(it.netPerUnit)}</strong>,
              it.netPerSlide === null ? dash : money(it.netPerSlide),
            ],
          }))}
          textColumns={2}
        />
      )}
    </div>
  )
}

function Table({
  title,
  hint,
  head,
  rows,
  textColumns = 1,
}: {
  title: string
  hint: string
  head: string[]
  rows: { key: string; cells: ReactNode[] }[]
  textColumns?: number
}) {
  return (
    <section className="rounded-lg border border-line bg-elevated shadow-card">
      <div className="border-b border-line px-5 py-4">
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{hint}</p>
      </div>
      {/* No celular, cada linha vira um bloco rótulo–valor. */}
      <div className="divide-y divide-line md:hidden">
        {rows.map((row) => (
          <dl key={row.key} className="space-y-1.5 px-5 py-4 text-sm">
            {row.cells.map((cell, i) => (
              <div key={i} className="flex justify-between gap-4">
                <dt className="text-ink-muted">{head[i]}</dt>
                <dd className={cn('text-right text-ink', i === 0 ? 'font-semibold' : 'tabular')}>{cell}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
      <div className="scroll-x hidden md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-muted">
              {head.map((h, i) => (
                <th key={h} scope="col" className={cn('px-3 py-2.5 font-medium first:pl-5 last:pr-5', i < textColumns ? 'text-left' : 'text-right')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, i) => (
                  <td key={i} className={cn('px-3 py-3 text-ink first:pl-5 last:pr-5', i < textColumns ? 'text-left' : 'tabular text-right whitespace-nowrap', i === 0 && 'font-medium')}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
