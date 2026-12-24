import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { Crumbs, MANUAL_PATH, ManualNotice, MissingNote } from '@/tools/macroscopy/components/ManualChrome'
import { StepViewer } from '@/tools/macroscopy/components/StepViewer'
import { findProtocol, findSystem } from '@/tools/macroscopy/content'

/** O roteiro de uma peça, passo a passo. */
export default function MacroscopyProtocolPage() {
  const { t } = useTranslation()
  const { systemId, protocolId } = useParams()
  const system = findSystem(systemId)
  const protocol = findProtocol(system, protocolId)

  if (!system || !protocol) return <MissingNote />

  return (
    <div className="shell py-10">
      <Crumbs
        items={[
          { label: t('macroscopy.manual'), to: MANUAL_PATH },
          { label: system.name, to: `${MANUAL_PATH}/${system.id}` },
          { label: protocol.name },
        ]}
      />

      <div className="mt-3">
        <Link
          to={`${MANUAL_PATH}/${system.id}`}
          className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-sm text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {t('macroscopy.backToSystem', { name: system.name })}
        </Link>
      </div>

      <header className="mt-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{protocol.name}</h1>
        {protocol.summary && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">{protocol.summary}</p>
        )}
        <ManualNotice compact />
      </header>

      <div className="mx-auto mt-6 max-w-3xl">
        <StepViewer protocol={protocol} />
      </div>
    </div>
  )
}
