import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { PinToggle } from './PinToggle'

interface EntryRowProps {
  path: string
  title: string
  context: string
  icon: LucideIcon
  /** Texto pequeno à direita (ex.: "há 2 h", "34×"). */
  meta?: ReactNode
  active?: boolean
  onNavigate?: () => void
  /** Id para `aria-activedescendant` quando a linha é opção de uma lista. */
  optionId?: string
  onPointerEnter?: () => void
}

/** Uma linha de destino: ícone da ferramenta, título, contexto e estrela. */
export function EntryRow({ path, title, context, icon: Icon, meta, active = false, onNavigate, optionId, onPointerEnter }: EntryRowProps) {
  return (
    <div
      id={optionId}
      role={optionId ? 'option' : undefined}
      aria-selected={optionId ? active : undefined}
      onPointerEnter={onPointerEnter}
      className={cn('group flex items-center gap-1 rounded-md pr-1 transition-colors', active ? 'bg-accent-soft' : 'hover:bg-raised')}
    >
      <Link to={path} onClick={onNavigate} tabIndex={optionId ? -1 : undefined} className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink-muted">
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-sm font-medium', active ? 'text-accent-ink' : 'text-ink')}>{title}</span>
          {context && <span className="block truncate text-xs text-ink-faint">{context}</span>}
        </span>
        {meta && <span className="shrink-0 whitespace-nowrap text-xs text-ink-faint">{meta}</span>}
      </Link>
      <PinToggle path={path} />
    </div>
  )
}
