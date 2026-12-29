import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { computeEarnings, fatorRSuggestion } from './engine'
import { EMPTY_STATE, loadState, makeItem, makeSource, saveState } from './storage'
import type { Company, EarningsState, Person, Source, SourceKind } from './types'

/** Fontes, empresa e declaração, guardadas no navegador por usuário. */
export function useEarnings() {
  const { user } = useAuth()
  const uid = user?.uid ?? null
  // `owner` diz de quem é o estado: nunca gravar o de um usuário na chave de outro.
  const [store, setStore] = useState<{ owner: string | null | undefined; state: EarningsState }>({ owner: undefined, state: EMPTY_STATE })
  const hydrated = store.owner === uid
  const { state } = store

  useEffect(() => setStore({ owner: uid, state: loadState(uid) }), [uid])
  useEffect(() => {
    if (hydrated) saveState(uid, state)
  }, [hydrated, uid, state])

  const update = useCallback((fn: (s: EarningsState) => EarningsState) => setStore((p) => ({ ...p, state: fn(p.state) })), [])

  const addSource = useCallback((kind: SourceKind) => update((s) => ({ ...s, sources: [...s.sources, makeSource(kind)] })), [update])
  const patchSource = useCallback(
    (id: string, patch: Partial<Source>) =>
      update((s) => ({ ...s, sources: s.sources.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
    [update],
  )
  const removeSource = useCallback((id: string) => update((s) => ({ ...s, sources: s.sources.filter((x) => x.id !== id) })), [update])
  const patchCompany = useCallback((patch: Partial<Company>) => update((s) => ({ ...s, company: { ...s.company, ...patch } })), [update])
  const patchPerson = useCallback((patch: Partial<Person>) => update((s) => ({ ...s, person: { ...s.person, ...patch } })), [update])
  const clear = useCallback(() => update(() => EMPTY_STATE), [update])

  /** Um CLT fixo e um contrato por produção: o caso típico de quem tem duas fontes. */
  const loadExample = useCallback(
    (labels: { hospital: string; lab: string; biopsy: string; specimen: string }) =>
      update((s) => ({
        ...s,
        sources: [
          makeSource('clt', { name: labels.hospital, fixed: 9000, extraSlides: 600, hoursPerWeek: 20 }),
          makeSource('rpa', {
            name: labels.lab,
            issRate: 5,
            items: [
              makeItem({ label: labels.biopsy, qty: 250, value: 22, slides: 1 }),
              makeItem({ label: labels.specimen, qty: 30, value: 90, slides: 8 }),
            ],
          }),
        ],
      })),
    [update],
  )

  const result = useMemo(() => computeEarnings(state), [state])
  const suggestion = useMemo(() => fatorRSuggestion(state, result), [state, result])

  return { state, result, suggestion, hydrated, addSource, patchSource, removeSource, patchCompany, patchPerson, clear, loadExample }
}
