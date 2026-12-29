import { useTranslation } from 'react-i18next'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { MoreSection } from '@/components/ui/didactic'
import { NumField, SelectField, TextField, Toggle } from '@/components/ui/fields'
import { cn } from '@/lib/cn'
import type { SourceResult } from '../engine'
import { money, moneyRound } from '../format'
import { makeItem } from '../storage'
import { PAY_MODELS, type PayModel, type PfInss, type ProductionItem, type Source } from '../types'

const cents = { decimals: true, step: '0.01', min: 0 } as const

export function SourceCard({
  source: s,
  result,
  onChange,
  onRemove,
}: {
  source: Source
  result: SourceResult
  onChange: (patch: Partial<Source>) => void
  onRemove: () => void
}) {
  const { t, i18n } = useTranslation()
  const employment = s.kind === 'clt' || s.kind === 'servidor'
  const taxedMonthly = s.kind !== 'pj' && s.kind !== 'bolsa'
  const monthName = new Intl.DateTimeFormat(i18n.language, { month: 'long' })
  const months = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName.format(new Date(2026, i, 1)) }))

  return (
    <article className="rounded-lg border-2 border-line bg-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink">{t(`earnings.kinds.${s.kind}.name`)}</span>
        <input
          value={s.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder={t('earnings.source.namePlaceholder')}
          aria-label={t('earnings.source.name')}
          className="h-9 min-w-40 flex-1 rounded-md border border-line bg-elevated px-3 text-sm font-medium text-ink placeholder:text-ink-faint hover:border-line-strong"
        />
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('earnings.source.remove')}
          title={t('earnings.source.remove')}
          className="flex size-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </header>

      <div className="space-y-4 px-4 py-4">
        {s.kind !== 'bolsa' && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('earnings.source.payModel')}>
            {PAY_MODELS.map((model: PayModel) => (
              <button
                key={model}
                type="button"
                aria-pressed={s.pay === model}
                onClick={() => onChange({ pay: model })}
                className={cn(
                  'rounded-full border-2 px-3.5 py-1.5 text-sm font-medium transition-colors',
                  s.pay === model ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-elevated text-ink-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {t(`earnings.pay.${model}`)}
              </button>
            ))}
          </div>
        )}

        {s.pay !== 'production' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumField
              label={t(s.pay === 'guaranteed' ? 'earnings.source.floor' : 'earnings.source.fixed')}
              hint={t('earnings.source.fixedHint')}
              unit="R$"
              value={s.fixed}
              onChange={(fixed) => onChange({ fixed })}
              {...cents}
            />
            {s.pay === 'fixed' && s.kind !== 'bolsa' && (
              <NumField
                label={t('earnings.source.slidesMonth')}
                hint={t('earnings.source.slidesMonthHint')}
                min={0}
                value={s.extraSlides}
                onChange={(extraSlides) => onChange({ extraSlides })}
              />
            )}
          </div>
        )}

        {s.pay !== 'fixed' && <Items items={s.items} onChange={(items) => onChange({ items })} />}

        <MoreSection label={t('earnings.source.more')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label={t('earnings.source.start')}
              value={String(s.start)}
              options={months}
              onChange={(v) => onChange({ start: Number(v), end: Math.max(Number(v), s.end) })}
            />
            <SelectField
              label={t('earnings.source.end')}
              value={String(s.end)}
              options={months}
              onChange={(v) => onChange({ end: Number(v), start: Math.min(Number(v), s.start) })}
            />
            <NumField label={t('earnings.source.hours')} hint={t('earnings.source.hoursHint')} unit="h" min={0} value={s.hoursPerWeek} onChange={(hoursPerWeek) => onChange({ hoursPerWeek })} />
            {s.pay !== 'fixed' && (
              <NumField label={t('earnings.source.extraSlides')} hint={t('earnings.source.extraSlidesHint')} min={0} value={s.extraSlides} onChange={(extraSlides) => onChange({ extraSlides })} />
            )}

            {employment && (
              <NumField label={t('earnings.source.extras')} hint={t('earnings.source.extrasHint')} unit="R$" value={s.extras} onChange={(extras) => onChange({ extras })} {...cents} />
            )}
            {s.kind === 'clt' && (
              <SelectField
                label={t('earnings.source.insalubrity')}
                hint={t('earnings.source.insalubrityHint')}
                value={String(s.insalubrity)}
                options={[0, 10, 20, 40].map((v) => ({ value: String(v), label: v === 0 ? t('earnings.source.none') : `${v}%` }))}
                onChange={(v) => onChange({ insalubrity: Number(v) })}
              />
            )}
            {s.kind === 'servidor' && (
              <NumField label={t('earnings.source.rppsRate')} hint={t('earnings.source.rppsRateHint')} unit="%" value={s.rppsRate} onChange={(rppsRate) => onChange({ rppsRate })} {...cents} />
            )}
            {(employment || s.kind === 'bolsa') && (
              <>
                <NumField label={t('earnings.source.benefits')} hint={t('earnings.source.benefitsHint')} unit="R$" value={s.benefits} onChange={(benefits) => onChange({ benefits })} {...cents} />
                <NumField label={t('earnings.source.otherDiscounts')} hint={t('earnings.source.otherDiscountsHint')} unit="R$" value={s.otherDiscounts} onChange={(otherDiscounts) => onChange({ otherDiscounts })} {...cents} />
              </>
            )}
            {s.kind === 'rpa' && (
              <NumField label={t('earnings.source.iss')} hint={t('earnings.source.issHint')} unit="%" value={s.issRate} onChange={(issRate) => onChange({ issRate })} {...cents} />
            )}
            {(s.kind === 'rpa' || s.kind === 'pf') && (
              <NumField label={t('earnings.source.expenses')} hint={t('earnings.source.expensesHint')} unit="R$" value={s.expenses} onChange={(expenses) => onChange({ expenses })} {...cents} />
            )}
            {s.kind === 'pf' && (
              <SelectField
                label={t('earnings.source.pfInss')}
                value={s.pfInss}
                options={(['full', 'minimum', 'none'] as PfInss[]).map((v) => ({ value: v, label: t(`earnings.source.pfInssOptions.${v}`) }))}
                onChange={(v) => onChange({ pfInss: v as PfInss })}
              />
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            {employment && (
              <>
                <Toggle checked={s.thirteenth} onChange={(thirteenth) => onChange({ thirteenth })} label={t('earnings.source.thirteenth')} />
                <Toggle checked={s.vacation} onChange={(vacation) => onChange({ vacation })} label={t('earnings.source.vacation')} />
              </>
            )}
            {s.kind === 'servidor' && <Toggle checked={s.rppsCapped} onChange={(rppsCapped) => onChange({ rppsCapped })} label={t('earnings.source.rppsCapped')} />}
            {taxedMonthly && <Toggle checked={s.dependentsHere} onChange={(dependentsHere) => onChange({ dependentsHere })} label={t('earnings.source.dependentsHere')} />}
          </div>

          {(employment || s.kind === 'rpa') && (
            <div className="border-t border-line pt-4">
              <p className="text-sm font-medium text-ink">{t('earnings.source.actualTitle')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{t('earnings.source.actualHint')}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <NumField label={t(s.kind === 'servidor' ? 'earnings.source.actualPension' : 'earnings.source.actualInss')} unit="R$" value={s.actualInss} onChange={(actualInss) => onChange({ actualInss })} {...cents} />
                <NumField label={t('earnings.source.actualIrrf')} unit="R$" value={s.actualIrrf} onChange={(actualIrrf) => onChange({ actualIrrf })} {...cents} />
              </div>
            </div>
          )}

          {s.kind !== 'pj' && s.kind !== 'bolsa' && (
            <p className="text-xs leading-relaxed text-ink-muted">{t(`earnings.kinds.${s.kind}.note`)}</p>
          )}
        </MoreSection>
      </div>

      {result.gross > 0 && (
        <footer className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line px-4 py-3 text-sm text-ink-muted">
          <span>
            {t('earnings.source.grossMonth')} <strong className="tabular font-semibold text-ink">{moneyRound(result.gross / result.months)}</strong>
          </span>
          <span>
            {t('earnings.source.netMonth')} <strong className="tabular text-base font-bold text-accent-ink">{moneyRound(result.realNet / result.months)}</strong>
          </span>
          {result.slides > 0 && (
            <span>
              {t('earnings.source.perSlide')} <strong className="tabular text-base font-bold text-accent-ink">{money(result.realNet / result.slides)}</strong>
            </span>
          )}
        </footer>
      )}
    </article>
  )
}


/** O que é pago por unidade. No celular cada item vira um cartão. */
function Items({ items, onChange }: { items: ProductionItem[]; onChange: (items: ProductionItem[]) => void }) {
  const { t } = useTranslation()
  const patch = (id: string, p: Partial<ProductionItem>) => onChange(items.map((it) => (it.id === id ? { ...it, ...p } : it)))
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-ink-muted">{t('earnings.items.hint')}</p>
      {items.map((it) => (
        <div key={it.id} className="rounded-lg border border-line bg-elevated p-3">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <TextField label={t('earnings.items.label')} placeholder={t('earnings.items.labelPlaceholder')} value={it.label} onChange={(label) => patch(it.id, { label })} />
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((x) => x.id !== it.id))}
              aria-label={t('earnings.items.remove')}
              className="flex size-9 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <NumField label={t('earnings.items.qty')} min={0} value={it.qty} onChange={(qty) => patch(it.id, { qty })} />
            <NumField label={t('earnings.items.value')} unit="R$" value={it.value} onChange={(value) => patch(it.id, { value })} {...cents} />
            <NumField label={t('earnings.items.share')} unit="%" value={it.share} onChange={(share) => patch(it.id, { share })} {...cents} />
            <NumField label={t('earnings.items.slides')} value={it.slides} onChange={(slides) => patch(it.id, { slides })} {...cents} />
          </div>
        </div>
      ))}
      <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...items, makeItem()])}>
        <Plus className="size-4" aria-hidden />
        {t('earnings.items.add')}
      </Button>
    </div>
  )
}
