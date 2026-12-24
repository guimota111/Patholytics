import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CommandPalette } from './CommandPalette'
import { SearchContext } from './search-context'

/**
 * Dono da paleta de busca do app logado: guarda se ela está aberta, escuta o
 * atalho Ctrl/⌘ K em qualquer tela e oferece `openSearch` para a home e o
 * botão da barra superior.
 */
export function SearchProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; query: string; session: number }>({ open: false, query: '', session: 0 })

  const openSearch = useCallback((query = '') => setState((s) => ({ open: true, query, session: s.session + 1 })), [])
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setState((s) => (s.open ? { ...s, open: false } : { open: true, query: '', session: s.session + 1 }))
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const value = useMemo(() => ({ openSearch }), [openSearch])

  return (
    <SearchContext.Provider value={value}>
      {children}
      {state.open && <CommandPalette key={state.session} initialQuery={state.query} onClose={close} />}
    </SearchContext.Provider>
  )
}
