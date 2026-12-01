/* ==========================================================================
   CommandPalette.tsx — a busca global. Um campo só que acha qualquer coisa
   do app: ferramentas, calculadoras, roteiros, verbetes, tumores, cistos,
   dermatoses. Sem texto, mostra os fixados e os recentes, então também
   serve de atalho para voltar ao que se estava fazendo.
   ========================================================================== */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'
import { Spinner } from '@/components/ui/Spinner'
import { useSearchIndex } from '@/lib/search/useSearchIndex'
import { useUsage } from '@/lib/usage'
import { relativeTime } from '@/lib/relativeTime'
import { describePath, iconForTool, type PathInfo } from './describe'
import { EntryRow } from './EntryRow'

interface Row extends PathInfo {
  meta?: string
}

interface Group {
  id: string
  label: string
  rows: Row[]
}

export function CommandPalette({ initialQuery, onClose }: { initialQuery: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const index = useSearchIndex()
  const { recents, pins } = useUsage()
  const [query, setQuery] = useState(initialQuery)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const groups: Group[] = useMemo(() => {
    if (query.trim()) {
      if (!index) return []
      // O que a pessoa fixou ou abriu há pouco sobe na lista.
      const used = new Map<string, number>()
      recents.forEach((r, i) => used.set(r.path, 20 - i))
      pins.forEach((p) => used.set(p.path, 25))
      const rows = index.search(query, { boost: (path) => used.get(path) ?? 0 }).map((entry) => ({
        path: entry.path,
        title: entry.title,
        context: entry.kind === 'tool' ? t('search.kindTool') : entry.context,
        icon: iconForTool(entry.toolId),
      }))
      return [{ id: 'results', label: t('search.results'), rows }]
    }
    const pinned = pins.map((p) => describePath(p.path, index, t))
    const pinnedPaths = new Set(pins.map((p) => p.path))
    const recent = recents
      .filter((r) => !pinnedPaths.has(r.path))
      .slice(0, 6)
      .map((r) => ({ ...describePath(r.path, index, t), meta: relativeTime(r.at, i18n.language) }))
    // Primeiro uso, sem fixados nem recentes: sugere as ferramentas principais,
    // para a busca nunca abrir como uma tela em branco.
    if (pinned.length === 0 && recent.length === 0) {
      const suggested = ['/tools/stager', '/tools/marcadores', '/tools/macroscopia', '/tools/billing', '/tools/archive', '/tools/congelacao']
      return [{ id: 'suggestions', label: t('search.suggestionsTitle'), rows: suggested.map((p) => describePath(p, index, t)) }]
    }
    return [
      { id: 'pins', label: t('home.pinnedTitle'), rows: pinned },
      { id: 'recents', label: t('home.recentTitle'), rows: recent },
    ].filter((g) => g.rows.length > 0)
  }, [query, index, pins, recents, t, i18n.language])

  const flat = groups.flatMap((g) => g.rows)
  const safeActive = Math.min(active, Math.max(0, flat.length - 1))

  useEffect(() => {
    inputRef.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    listRef.current?.querySelector(`[data-row="${safeActive}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [safeActive])

  const go = (path: string) => {
    onClose()
    navigate(path)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive(Math.min(flat.length - 1, safeActive + 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive(Math.max(0, safeActive - 1))
        break
      case 'Enter':
        if (flat[safeActive]) {
          event.preventDefault()
          go(flat[safeActive].path)
        }
        break
      case 'Escape':
        event.preventDefault()
        onClose()
        break
    }
  }

  const searching = query.trim() !== ''
  let rowNumber = -1

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[min(12vh,6rem)] sm:px-4">
      <div onClick={onClose} aria-hidden className="absolute inset-0 bg-ground/70 backdrop-blur-[2px]" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('search.title')}
        className="relative flex max-h-[min(36rem,80dvh)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-elevated shadow-pop"
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="size-4 shrink-0 text-ink-faint" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder={t('search.placeholder')}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat[safeActive] ? `palette-row-${safeActive}` : undefined}
            aria-autocomplete="list"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-faint focus:outline-none"
          />
          {searching && !index && <Spinner className="size-4" />}
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="-mr-2 flex size-9 items-center justify-center rounded-md text-ink-faint hover:bg-raised hover:text-ink">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div ref={listRef} id="palette-list" role="listbox" aria-label={t('search.results')} className="flex-1 overflow-y-auto p-2">
          {groups.map((group) => (
            <div key={group.id} role="group" aria-label={group.label} className="mb-2 last:mb-0">
              <p className="px-3 pt-2 pb-1 text-[0.6875rem] font-semibold tracking-wider text-ink-faint uppercase">{group.label}</p>
              {group.rows.map((row) => {
                rowNumber += 1
                const n = rowNumber
                return (
                  <div key={row.path} data-row={n}>
                    <EntryRow
                      {...row}
                      optionId={`palette-row-${n}`}
                      active={n === safeActive}
                      onPointerEnter={() => setActive(n)}
                      onNavigate={onClose}
                    />
                  </div>
                )
              })}
            </div>
          ))}

          {searching && index && flat.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-ink-muted">{t('search.empty', { query: query.trim() })}</p>
          )}
          {!searching && flat.length === 0 && <p className="px-3 py-8 text-center text-sm text-ink-muted">{t('search.hint')}</p>}
        </div>

      </div>
    </div>,
    document.body,
  )
}
