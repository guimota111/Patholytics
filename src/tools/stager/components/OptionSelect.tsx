import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown } from 'lucide-react'
import type { FieldOption } from '../types'
import { cn } from '@/lib/cn'

interface OptionSelectProps {
  id: string
  value: string
  options: FieldOption[]
  onChange: (value: string) => void
  describedBy?: string
  labelledBy?: string
}

/**
 * Seleção com lista própria no lugar do `<select>` nativo. Os rótulos das
 * categorias TNM chegam a 300+ caracteres (pT3/pT4 de pulmão) e o menu nativo
 * não quebra linha: abre da largura da opção mais longa e atravessa a tela.
 * Aqui a lista tem a largura do campo e cada opção quebra em quantas linhas
 * precisar.
 */
export function OptionSelect({ id, value, options, onChange, describedBy, labelledBy }: OptionSelectProps) {
  const { t } = useTranslation()
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value))
  const [active, setActive] = useState(selectedIndex)
  const selected = options.find((o) => o.value === value)

  // Fecha ao clicar fora.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  // Mantém a opção ativa visível e a lista inteira dentro da janela.
  useEffect(() => {
    if (!open) return
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`)
    item?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  useEffect(() => {
    if (open) listRef.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  const openList = () => {
    setActive(selectedIndex)
    setOpen(true)
  }

  const choose = (index: number) => {
    const option = options[index]
    if (option) onChange(option.value)
    setOpen(false)
    buttonRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
        openList()
      }
      return
    }
    const last = options.length - 1
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive((i) => Math.min(last, i + 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((i) => Math.max(0, i - 1))
        break
      case 'Home':
        event.preventDefault()
        setActive(0)
        break
      case 'End':
        event.preventDefault()
        setActive(last)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        choose(active)
        break
      case 'Escape':
        event.preventDefault()
        setOpen(false)
        break
      case 'Tab':
        setOpen(false)
        break
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        aria-labelledby={labelledBy}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          'flex min-h-10 w-full items-start gap-2 rounded-md border bg-surface px-3 py-2 text-left text-sm text-ink transition-colors',
          open ? 'border-accent/60' : 'border-line hover:border-line-strong',
        )}
      >
        <span className={cn('min-w-0 flex-1 break-words leading-snug', !selected && 'text-ink-faint')}>
          {selected?.label ?? t('stager.selectPlaceholder')}
        </span>
        <ChevronDown
          className={cn('mt-0.5 size-4 shrink-0 text-ink-faint transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={labelledBy}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-[min(24rem,60vh)] overflow-y-auto rounded-md border border-line bg-elevated py-1 shadow-card"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            return (
              <li
                key={option.value}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setActive(index)}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                className={cn(
                  'flex cursor-pointer items-start gap-2 px-3 py-2 text-sm leading-snug',
                  index === active ? 'bg-accent-soft text-accent-ink' : 'text-ink',
                )}
              >
                <Check
                  className={cn('mt-0.5 size-3.5 shrink-0', isSelected ? 'opacity-100' : 'opacity-0')}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 break-words">{option.label}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
