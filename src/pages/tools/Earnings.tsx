import { useTranslation } from 'react-i18next'
import { Info, Lock, Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { StepCard } from '@/components/ui/didactic'
import { NumField, Toggle } from '@/components/ui/fields'
import { CompanyFields } from '@/tools/earnings/components/CompanyFields'
import { Comparison, ResultPanel } from '@/tools/earnings/components/ResultPanel'
import { SourceCard } from '@/tools/earnings/components/SourceCard'
import { CURRENT_TAX_YEAR } from '@/tools/earnings/tables'
import { SOURCE_KINDS } from '@/tools/earnings/types'
import { useEarnings } from '@/tools/earnings/useEarnings'

const cents = { decimals: true, step: '0.01', min: 0 } as const

export default function EarningsPage() {
  const { t } = useTranslation()
  const e = useEarnings()
  if (!e.hydrated) return <div className="shell py-10" />

  const { sources, company, person } = e.state
  const empty = sources.length === 0
  const hasCompany = sources.some((s) => s.kind === 'pj')
  const year = CURRENT_TAX_YEAR.year

  const nameOf = (id: string) => {
    const i = sources.findIndex((s) => s.id === id)
    return sources[i]?.name.trim() || `${t(`earnings.kinds.${sources[i]?.kind}.name`)} ${i + 1}`
  }

  const clear = () => {
    if (window.confirm(t('earnings.clearConfirm'))) e.clear()
  }

  return (
    <div className="shell py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{t('tools.earnings.name')}</h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted">{t('earnings.subtitle')}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
            <Lock className="size-3.5 shrink-0" aria-hidden />
            {t('earnings.privacy')}
          </p>
        </div>
        {!empty && (
          <Button type="button" variant="secondary" onClick={clear}>
            <RotateCcw className="size-4" aria-hidden />
            {t('earnings.clear')}
          </Button>
        )}
      </header>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6">
          <StepCard number={1} title={t('earnings.step1Title')} hint={t('earnings.step1Hint')}>
            {sources.map((s, i) => (
              <SourceCard key={s.id} source={s} result={e.result.sources[i]} onChange={(patch) => e.patchSource(s.id, patch)} onRemove={() => e.removeSource(s.id)} />
            ))}
            <div>
              {!empty && <p className="mb-2 text-sm font-medium text-ink">{t('earnings.addAnother')}</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                {SOURCE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => e.addSource(kind)}
                    className="flex items-start gap-3 rounded-lg border-2 border-line bg-surface px-4 py-3 text-left transition-colors hover:border-accent hover:bg-accent-soft"
                  >
                    <Plus className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                    <span>
                      <span className="block text-[0.9375rem] font-semibold text-ink">{t(`earnings.kinds.${kind}.name`)}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">{t(`earnings.kinds.${kind}.hint`)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {empty && (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  e.loadExample({
                    hospital: t('earnings.example.hospital'),
                    lab: t('earnings.example.lab'),
                    biopsy: t('earnings.example.biopsy'),
                    specimen: t('earnings.example.specimen'),
                  })
                }
              >
                {t('earnings.example.button')}
              </Button>
            )}
          </StepCard>

          {hasCompany && (
            <StepCard number={2} title={t('earnings.company.title')} hint={t('earnings.company.hint')}>
              <CompanyFields company={company} result={e.result.company} suggestion={e.suggestion} onChange={e.patchCompany} />
            </StepCard>
          )}

          {!empty && (
            <StepCard number={hasCompany ? 3 : 2} title={t('earnings.person.title')} hint={t('earnings.person.hint')}>
              <div className="grid gap-4 sm:grid-cols-2">
                <NumField label={t('earnings.person.dependents')} min={0} value={person.dependents} onChange={(dependents) => e.patchPerson({ dependents })} />
                <NumField label={t('earnings.person.health')} hint={t('earnings.person.healthHint')} unit="R$" value={person.health} onChange={(health) => e.patchPerson({ health })} {...cents} />
                <NumField label={t('earnings.person.education')} hint={t('earnings.person.educationHint')} unit="R$" value={person.education} onChange={(education) => e.patchPerson({ education })} {...cents} />
                <NumField label={t('earnings.person.pgbl')} hint={t('earnings.person.pgblHint')} unit="R$" value={person.pgbl} onChange={(pgbl) => e.patchPerson({ pgbl })} {...cents} />
                <NumField label={t('earnings.person.alimony')} hint={t('earnings.person.alimonyHint')} unit="R$" value={person.alimony} onChange={(alimony) => e.patchPerson({ alimony })} {...cents} />
              </div>
              <div>
                <Toggle checked={person.inssDeclared} onChange={(inssDeclared) => e.patchPerson({ inssDeclared })} label={t('earnings.person.inssDeclared')} />
                <p className="mt-1 pl-6 text-xs leading-relaxed text-ink-muted">{t('earnings.person.inssDeclaredHint')}</p>
              </div>
            </StepCard>
          )}
        </div>

        <div className="xl:sticky xl:top-6">
          <ResultPanel result={e.result} />
        </div>
      </div>

      {e.result.gross > 0 && (
        <div className="mt-6">
          <Comparison result={e.result} nameOf={nameOf} />
        </div>
      )}

      <p className="mt-12 flex items-start gap-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t('earnings.disclaimer', { year })}
      </p>
    </div>
  )
}
