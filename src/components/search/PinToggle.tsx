import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'
import { togglePin, useUsage } from '@/lib/usage'
import { cn } from '@/lib/cn'

/** Estrela de fixar/desafixar uma tela na home. */
export function PinToggle({ path, className, label = false }: { path: string; className?: string; label?: boolean }) {
  const { t } = useTranslation()
  const { isPinned } = useUsage()
  const pinned = isPinned(path)
  const text = t(pinned ? 'pins.unpin' : 'pins.pin')

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        togglePin(path)
      }}
      onPointerDown={(event) => event.preventDefault()}
      aria-pressed={pinned}
      aria-label={label ? undefined : text}
      title={text}
      className={cn(
        'flex shrink-0 items-center justify-center gap-1.5 rounded-md text-sm transition-colors',
        pinned ? 'text-accent hover:text-accent-hover' : 'text-ink-faint hover:bg-raised hover:text-ink',
        label ? 'px-2.5 py-2' : 'size-8',
        className,
      )}
    >
      <Star className={cn('size-4', pinned && 'fill-current')} aria-hidden />
      {label && <span className="hidden sm:inline">{t(pinned ? 'pins.pinned' : 'pins.pin')}</span>}
    </button>
  )
}
