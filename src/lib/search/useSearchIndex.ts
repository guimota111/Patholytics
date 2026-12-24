import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { SearchIndex } from './types'

/** Um índice por idioma: os nomes das ferramentas vêm das traduções. */
const cache = new Map<string, Promise<SearchIndex>>()

export function loadSearchIndex(language: string, t: TFunction): Promise<SearchIndex> {
  let pending = cache.get(language)
  if (!pending) {
    pending = import('./buildIndex').then(({ buildEntries, createIndex }) => createIndex(buildEntries(t)))
    cache.set(language, pending)
  }
  return pending
}

/**
 * O índice da busca global, carregado na primeira vez que alguém precisa
 * dele (a home, a paleta). Devolve `null` enquanto o pedaço do bundle com o
 * conteúdo das ferramentas ainda está chegando.
 */
export function useSearchIndex(): SearchIndex | null {
  const { t, i18n } = useTranslation()
  const [index, setIndex] = useState<SearchIndex | null>(null)

  useEffect(() => {
    let alive = true
    loadSearchIndex(i18n.language, t).then((loaded) => {
      if (alive) setIndex(loaded)
    })
    return () => {
      alive = false
    }
  }, [i18n.language, t])

  return index
}
