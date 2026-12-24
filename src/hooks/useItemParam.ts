import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Link direto para um verbete: `?item=<id>` na URL (é o que a busca global,
 * os recentes e os fixados usam). A página recebe o id em `onItem` — para
 * filtrar a lista pelo nome e abrir o cartão — e o hook rola até o elemento
 * marcado com `data-item="<id>"`. Roda de novo se o id mudar com a página
 * já aberta.
 */
export function useItemParam(onItem: (id: string) => void) {
  const [params] = useSearchParams()
  const item = params.get('item')
  const callback = useRef(onItem)
  callback.current = onItem

  useEffect(() => {
    if (!item) return
    callback.current(item)
    const timer = setTimeout(() => {
      document.querySelector(`[data-item="${CSS.escape(item)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 200)
    return () => clearTimeout(timer)
  }, [item])
}
