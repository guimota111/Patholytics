import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, MessageSquareWarning, Search, Star, X, type LucideIcon } from 'lucide-react'

const KEY = 'patholytics.tips.v1'

function readDismissed(): boolean {
  try {
    return localStorage.getItem(KEY) === 'dismissed'
  } catch {
    return false
  }
}

/** Os quatro atalhos que mudam o uso do site, até a pessoa dispensar. */
export function WelcomeTips() {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState(readDismissed)
  if (dismissed) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(KEY, 'dismissed')
    } catch {
      // sem armazenamento, volta na próxima visita
    }
  }

  const tips: { icon: LucideIcon; text: string }[] = [
    { icon: Search, text: t('tips.search') },
    { icon: Star, text: t('tips.pin') },
    { icon: Copy, text: t('tips.copy') },
    { icon: MessageSquareWarning, text: t('tips.report') },
  ]

  return (
    <section className="relative mt-6 rounded-lg border border-accent/30 bg-accent-soft/50 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{t('tips.title')}</h2>
        <button type="button" onClick={dismiss} aria-label={t('tips.dismiss')} title={t('tips.dismiss')} className="-mt-1 -mr-2 flex size-8 items-center justify-center rounded-md text-ink-faint hover:bg-elevated hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <ul className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {tips.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2 text-sm text-ink-muted">
            <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </section>
  )
}
