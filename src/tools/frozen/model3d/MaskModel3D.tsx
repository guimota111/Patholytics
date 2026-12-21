/* O modelo 3D da máscara aberta: mama (o mesmo do mapeador) ou tireoide. */

import { lazy, Suspense, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Spinner } from '@/components/ui/Spinner'
import { useTheme } from '@/hooks/useTheme'
import type { MamaData } from '../masks/mama'
import type { TireoideData } from '../masks/tireoide'
import { mamaToMacro, sideFromName } from './mama'

const BreastModel = lazy(() => import('@/tools/breast/components/BreastModel'))
const ThyroidModel = lazy(() => import('./ThyroidModel'))

type Props = { kind: 'mama'; data: MamaData; nomePeca: string } | { kind: 'tireoide'; data: TireoideData }

const HEIGHT = 'h-[18rem] sm:h-[22rem]'

export function MaskModel3D(props: Props) {
  const { t } = useTranslation()
  const { resolved: theme } = useTheme()

  return (
    <div>
      <p className="mb-1.5 text-[0.6875rem] font-medium tracking-wider text-ink-faint uppercase">{t('frozen.mask.model3d')}</p>
      <Suspense
        fallback={
          <div className={`${HEIGHT} flex items-center justify-center rounded-md border border-line bg-surface`}>
            <Spinner />
          </div>
        }
      >
        {props.kind === 'mama' ? <MamaModel data={props.data} nomePeca={props.nomePeca} theme={theme} /> : <ThyroidModel data={props.data} theme={theme} heightClass={HEIGHT} />}
      </Suspense>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-faint">{t(props.kind === 'mama' ? 'frozen.mask.hint3dMamaCard' : 'frozen.mask.hint3dTireoideCard')}</p>
    </div>
  )
}

function MamaModel({ data, nomePeca, theme }: { data: MamaData; nomePeca: string; theme: 'light' | 'dark' }) {
  const [selected, setSelected] = useState<string | null>(null)
  const map = useMemo(() => mamaToMacro(data, sideFromName(nomePeca)), [data, nomePeca])
  return <BreastModel map={map} theme={theme} mode="macro" selectedLesion={selected} onSelectLesion={setSelected} />
}
