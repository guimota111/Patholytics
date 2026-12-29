import { useTranslation } from 'react-i18next'
import { Lightbulb } from 'lucide-react'
import { BigChip } from '@/components/ui/didactic'
import { NumField, Toggle } from '@/components/ui/fields'
import type { CompanyResult } from '../engine'
import { money, moneyRound, percent } from '../format'
import type { Company, CompanyRegime } from '../types'

const cents = { decimals: true, step: '0.01', min: 0 } as const

export function CompanyFields({
  company: c,
  result,
  suggestion,
  onChange,
}: {
  company: Company
  result: CompanyResult | null
  suggestion: { proLabore: number; gain: number } | null
  onChange: (patch: Partial<Company>) => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('earnings.company.regime')}>
        {(['simples', 'presumido', 'custom'] as CompanyRegime[]).map((r) => (
          <BigChip key={r} active={c.regime === r} onClick={() => onChange({ regime: r })}>
            {t(`earnings.company.regimes.${r}`)}
          </BigChip>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <NumField label={t('earnings.company.proLabore')} hint={t('earnings.company.proLaboreHint')} unit="R$" value={c.proLabore} onChange={(proLabore) => onChange({ proLabore })} {...cents} />
        <NumField label={t('earnings.company.accountant')} hint={t('earnings.company.perMonth')} unit="R$" value={c.accountant} onChange={(accountant) => onChange({ accountant })} {...cents} />
        <NumField label={t('earnings.company.otherCosts')} hint={t('earnings.company.otherCostsHint')} unit="R$" value={c.otherCosts} onChange={(otherCosts) => onChange({ otherCosts })} {...cents} />
        {c.regime === 'simples' && (
          <>
            <NumField label={t('earnings.company.revenue12')} hint={t('earnings.company.revenue12Hint')} unit="R$" value={c.revenue12} onChange={(revenue12) => onChange({ revenue12 })} {...cents} />
            <NumField label={t('earnings.company.payroll')} hint={t('earnings.company.payrollHint')} unit="R$" value={c.payroll} onChange={(payroll) => onChange({ payroll })} {...cents} />
          </>
        )}
        {c.regime === 'presumido' && (
          <>
            <NumField label={t('earnings.company.iss')} hint={t('earnings.company.issHint')} unit="%" value={c.issRate} onChange={(issRate) => onChange({ issRate })} {...cents} />
            <NumField label={t('earnings.company.issFixed')} hint={t('earnings.company.issFixedHint')} unit="R$" value={c.issFixed} onChange={(issFixed) => onChange({ issFixed })} {...cents} />
          </>
        )}
        {c.regime === 'custom' && (
          <NumField label={t('earnings.company.customRate')} hint={t('earnings.company.customRateHint')} unit="%" value={c.customRate} onChange={(customRate) => onChange({ customRate })} {...cents} />
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        {c.regime === 'presumido' && <Toggle checked={c.hospital} onChange={(hospital) => onChange({ hospital })} label={t('earnings.company.hospital')} />}
        <Toggle checked={c.dependentsHere} onChange={(dependentsHere) => onChange({ dependentsHere })} label={t('earnings.company.dependentsHere')} />
      </div>

      {result && (
        <div className="space-y-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
          <p>
            {result.annex
              ? t('earnings.company.simplesSummary', { annex: result.annex, fator: percent(result.fatorR), rate: percent(result.effectiveRate) })
              : t('earnings.company.rateSummary', { rate: percent(result.effectiveRate) })}
          </p>
          <p>{t('earnings.company.dividends', { value: moneyRound(result.dividends) })}</p>
          {result.withheldOnInvoice > 0 && <p>{t('earnings.company.invoice', { value: moneyRound(result.withheldOnInvoice) })}</p>}
        </div>
      )}

      {suggestion && Math.abs(suggestion.gain) >= 100 && (
        <div className="flex items-start gap-2.5 rounded-lg border-2 border-accent/40 bg-accent-soft px-4 py-3 text-sm leading-relaxed text-ink">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          <p>
            {t(suggestion.gain > 0 ? 'earnings.company.fatorRGain' : 'earnings.company.fatorRLoss', {
              proLabore: money(suggestion.proLabore),
              gain: moneyRound(Math.abs(suggestion.gain)),
            })}
          </p>
        </div>
      )}
      {result?.negative && <p className="text-sm font-medium text-danger">{t('earnings.company.negative')}</p>}
      {result?.overSimplesLimit && <p className="text-sm font-medium text-danger">{t('earnings.company.overLimit')}</p>}
    </>
  )
}
