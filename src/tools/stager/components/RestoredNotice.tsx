import { useTranslation } from 'react-i18next'
import { History } from 'lucide-react'

/** Avisa, com destaque, que a calculadora reabriu com os valores do último caso. */
export function RestoredNotice({ onReset }: { onReset: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-accent/40 bg-accent-soft px-3.5 py-2.5 text-sm text-accent-ink">
      <History className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{t('stager.restored')}</span>
      <button
        type="button"
        onClick={onReset}
        className="rounded-md border border-accent/50 bg-surface px-3 py-1.5 text-sm font-medium text-accent-ink transition-colors hover:bg-elevated"
      >
        {t('stager.restoredReset')}
      </button>
    </div>
  )
}
