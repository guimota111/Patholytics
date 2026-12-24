import { createContext, useContext } from 'react'

export interface SearchContextValue {
  /** Abre a paleta, opcionalmente já com um texto digitado. */
  openSearch: (query?: string) => void
}

export const SearchContext = createContext<SearchContextValue | null>(null)

/** Fora do provedor (harness, testes) devolve uma função inerte. */
export function useSearch(): SearchContextValue {
  return useContext(SearchContext) ?? { openSearch: () => {} }
}

/** "Ctrl K" ou "⌘ K", conforme o sistema. */
export const shortcutLabel = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
