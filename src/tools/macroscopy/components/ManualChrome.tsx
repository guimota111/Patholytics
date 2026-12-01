import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Construction } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'

export const MANUAL_PATH = '/tools/macroscopia'

/** Manual › Sistema › Peça — o caminho até a página atual. */
export function Crumbs({ items }: { items: { label: string; to?: string }[] }) {
  const { t } = useTranslation()

  return (
    <nav aria-label={t('macroscopy.breadcrumbLabel')} className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && <ChevronRight className="size-3.5" aria-hidden />}
          {item.to ? (
            <Link to={item.to} className="transition-colors hover:text-ink">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-ink">{item.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  )
}

/**
 * O manual ainda está em construção: só o sistema digestório tem roteiros e
 * nenhum foi revisado. A versão longa fica só na capa; nas páginas internas
 * entra a etiqueta curta (`compact`), para o aviso não competir com o conteúdo.
 */
export function ManualNotice({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()

  if (compact) {
    return (
      <p role="note" className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning-soft px-3 py-1 text-xs font-medium text-warning">
        <Construction className="size-3.5" aria-hidden />
        {t('macroscopy.wipShort')}
      </p>
    )
  }

  return (
    <div
      role="note"
      className="mt-6 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm leading-relaxed text-ink"
    >
      <Construction className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <p>
        <span className="font-semibold text-warning">{t('macroscopy.wipTitle')}</span> {t('macroscopy.wipBody')}
      </p>
    </div>
  )
}

/** URL de sistema ou peça que não existe no manual. */
export function MissingNote() {
  const { t } = useTranslation()

  return (
    <div className="shell py-10">
      <div className="rounded-lg border border-dashed border-line bg-surface px-6 py-14 text-center">
        <h1 className="text-sm font-semibold text-ink">{t('macroscopy.missingTitle')}</h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{t('macroscopy.missingBody')}</p>
        <div className="mt-5 flex justify-center">
          <ButtonLink to={MANUAL_PATH} variant="secondary">
            {t('macroscopy.backToManual')}
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}
