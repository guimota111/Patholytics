import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronLeft, Info } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { CalculatorForm } from '@/tools/stager/components/CalculatorForm'
import { RestoredNotice } from '@/tools/stager/components/RestoredNotice'
import { ResultPanel } from '@/tools/stager/components/ResultPanel'
import { useCalculator } from '@/tools/stager/useCalculator'
import type { Calculator } from '@/tools/stager/types'
import { getSuiteCalculator, type CalculatorSuite } from '../types'
import { SuiteIndex } from './SuiteIndex'

/** Sem `calculatorId` na URL mostra o índice; com ele, a calculadora. */
export function SuitePage({ suite }: { suite: CalculatorSuite }) {
  const { calculatorId } = useParams()
  if (!calculatorId) return <SuiteIndex suite={suite} />
  const calc = getSuiteCalculator(suite, calculatorId)
  if (!calc) return <NotFound suite={suite} />
  return <CalculatorView key={calc.id} suite={suite} calc={calc} />
}

function CalculatorView({ suite, calc }: { suite: CalculatorSuite; calc: Calculator }) {
  const { t } = useTranslation()
  const { values, setValue, reset, visibleFields, result, restored } = useCalculator(calc, suite.id)

  return (
    <div className="shell py-10">
      <nav className="flex flex-wrap items-center gap-2 text-sm">
        <Link
          to={suite.basePath}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {t(`tools.${suite.toolKey}.name`)}
        </Link>
        <span className="text-xs text-ink-faint">{calc.section}</span>
      </nav>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{calc.name}</h1>
          {calc.summary && <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">{calc.summary}</p>}
        </div>
        <span className="inline-flex rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-muted">{calc.system}</span>
      </header>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="space-y-3">
          {restored && <RestoredNotice onReset={reset} />}
          <CalculatorForm fields={visibleFields} values={values} onChange={setValue} />
        </div>
        <div className="lg:sticky lg:top-20">
          <ResultPanel result={result} onReset={reset} />
        </div>
      </div>

      <p className="mt-12 flex items-start gap-2 border-t border-line pt-6 text-xs leading-relaxed text-ink-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {calc.reference ? `${calc.reference} · ` : ''}
        {t(`suites.${suite.i18nKey}.disclaimer`)}
      </p>
    </div>
  )
}

function NotFound({ suite }: { suite: CalculatorSuite }) {
  const { t } = useTranslation()
  return (
    <div className="shell py-16">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">{t('stager.notFound')}</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">{t('stager.notFoundBody')}</p>
      <ButtonLink to={suite.basePath} className="mt-6" variant="secondary">
        <ChevronLeft className="size-4" aria-hidden />
        {t('stager.backToList')}
      </ButtonLink>
    </div>
  )
}
