import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Calculator, CalculatorResult, CalculatorValues, Field, FieldValue } from './types'

/** Valor inicial de um campo — espelha o que o formulario mostraria vazio. */
function initialValue(field: Field): FieldValue {
  if (field.type === 'select' || field.type === 'radio') {
    return field.default ?? field.options?.[0]?.value ?? null
  }
  if (field.type === 'number') return field.default ?? null
  return field.default ?? ''
}

function initialValues(calc: Calculator): CalculatorValues {
  const values: CalculatorValues = {}
  for (const field of calc.fields) values[field.id] = initialValue(field)
  return values
}

const storageKey = (scope: string, calc: Calculator) => `patholytics.calc.v1:${scope}:${calc.id}`

/**
 * O que ficou preenchido da última vez, por cima dos valores iniciais. Só
 * entram campos que ainda existem e opções que ainda são válidas: uma
 * calculadora revisada não herda uma resposta que deixou de existir.
 */
function restoredValues(calc: Calculator, scope: string | undefined): { values: CalculatorValues; restored: boolean } {
  const values = initialValues(calc)
  if (!scope) return { values, restored: false }
  let saved: Record<string, unknown> = {}
  try {
    saved = JSON.parse(localStorage.getItem(storageKey(scope, calc)) ?? '{}') as Record<string, unknown>
  } catch {
    return { values, restored: false }
  }
  let restored = false
  for (const field of calc.fields) {
    const value = saved[field.id]
    if (value === undefined) continue
    const valid =
      field.type === 'select' || field.type === 'radio'
        ? field.options?.some((option) => option.value === value)
        : field.type === 'number'
          ? value === null || typeof value === 'number'
          : typeof value === 'string'
    if (!valid || value === values[field.id]) continue
    values[field.id] = value as FieldValue
    restored = true
  }
  return { values, restored }
}

/**
 * Estado de uma calculadora: valores, campos visiveis e resultado derivado.
 *
 * Campos ocultos por `when` continuam no estado — igual ao motor de origem,
 * onde o input escondido seguia no DOM e seu valor ainda era lido. Esconder um
 * campo nunca muda silenciosamente o calculo.
 */
export function useCalculator(calc: Calculator, persistScope?: string) {
  const { t } = useTranslation()
  const [state, setState] = useState(() => restoredValues(calc, persistScope))
  const { values, restored } = state

  useEffect(() => {
    setState(restoredValues(calc, persistScope))
  }, [calc, persistScope])

  // Guarda a cada mudança: voltar à calculadora reabre o caso como ficou.
  useEffect(() => {
    if (!persistScope) return
    try {
      localStorage.setItem(storageKey(persistScope, calc), JSON.stringify(values))
    } catch {
      // sem armazenamento, vale só para esta visita
    }
  }, [calc, persistScope, values])

  const setValue = useCallback((id: string, value: FieldValue) => {
    setState((current) => ({ ...current, values: { ...current.values, [id]: value } }))
  }, [])

  const reset = useCallback(() => setState({ values: initialValues(calc), restored: false }), [calc])

  const visibleFields = useMemo(
    () => calc.fields.filter((field) => !field.when || field.when(values)),
    [calc, values],
  )

  const result = useMemo<CalculatorResult>(() => {
    try {
      return calc.compute(values) ?? {}
    } catch (error) {
      // Uma regra com defeito nao pode derrubar a pagina inteira.
      const message = error instanceof Error ? error.message : String(error)
      return { warnings: [t('stager.computeError', { message })], report: '' }
    }
  }, [calc, values, t])

  return { values, setValue, reset, visibleFields, result, restored }
}
