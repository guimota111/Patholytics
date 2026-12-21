/* ==========================================================================
   model3d/mama.ts — da máscara de mama da congelação ao mapa do modelo 3D
   do mapeador de mama. A máscara mede em centímetros (comprimento × largura
   × espessura) e dá a distância de cada achado a cada margem; o mapa quer
   milímetros, a tinta de cada margem e o centro de cada lesão. O centro sai
   das distâncias: com as duas margens de um eixo, a lesão fica entre elas;
   com uma só, encostada à distância medida; sem nenhuma, no meio.
   ========================================================================== */

import { containCenter } from '@/tools/breast/geometry'
import { DEFAULT_MACRO, DEFAULT_SPECIMEN, NO_MEASURED, makeLesion } from '@/tools/breast/storage'
import { AXIS_COORD, AXIS_MARGINS, type Axis, type InkColor, type Lesion, type LesionShape, type MacroState, type Margin, type Side } from '@/tools/breast/types'
import type { MamaAchado, MamaData } from '../masks/mama'
import { cmToMm, inkFromText } from './ink'

/** A máscara diz "profunda" onde o mapeador diz "posterior". */
const MASK_MARGIN: Record<Margin, string> = {
  superior: 'superior',
  inferior: 'inferior',
  medial: 'medial',
  lateral: 'lateral',
  anterior: 'anterior',
  posterior: 'profunda',
}

const MARGINS_ALL = Object.keys(MASK_MARGIN) as Margin[]

/** Peça sem medidas ainda: um segmento típico, para o modelo já aparecer. */
const FALLBACK: Record<Axis, number> = { ml: 80, si: 60, ap: 30 }
/** Achado sem medidas: um nódulo de 1,5 cm. */
const LESION_FALLBACK = 15

function shapeOf(a: MamaAchado): LesionShape {
  const s = a.desc.toLowerCase()
  if (/mal delimitad|imprecis|mal definid|difus/.test(s) || a.tipo === 'area') return 'illDefined'
  if (/espicul|estrelad/.test(s)) return 'spiculated'
  return 'rounded'
}

/** Lado da mama pelo nome da peça ("Segmento mamário esquerdo"); sem lado, direita. */
export function sideFromName(nome: string): Side {
  return /esquerd/i.test(nome) ? 'left' : 'right'
}

export function mamaToMacro(d: MamaData, side: Side): MacroState {
  const dims: Record<Axis, number> = {
    ml: cmToMm(d.medidas.c) ?? FALLBACK.ml,
    si: cmToMm(d.medidas.l) ?? FALLBACK.si,
    ap: cmToMm(d.medidas.ap) ?? FALLBACK.ap,
  }
  const specimen = { ...DEFAULT_SPECIMEN, type: 'segmentectomy' as const, side, dims }
  const inks = Object.fromEntries(MARGINS_ALL.map((m) => [m, inkFromText(d.tintas[MASK_MARGIN[m]])])) as Record<Margin, InkColor>

  const lesions: Lesion[] = d.achados.map((a, i) => {
    const size: Record<Axis, number> = {
      ml: cmToMm(a.med.c) ?? LESION_FALLBACK,
      si: cmToMm(a.med.l) ?? LESION_FALLBACK,
      ap: cmToMm(a.med.ap) ?? Math.min(LESION_FALLBACK, dims.ap * 0.6),
    }
    const measured = { ...NO_MEASURED }
    for (const m of MARGINS_ALL) measured[m] = cmToMm(a.dist[MASK_MARGIN[m]])
    const center = { x: 0, y: 0, z: 0 }
    for (const axis of ['ml', 'si', 'ap'] as Axis[]) {
      const h = dims[axis] / 2
      const s = size[axis]
      const [neg, pos] = AXIS_MARGINS[axis]
      const dn = measured[neg]
      const dp = measured[pos]
      let c = 0
      if (dn !== null && dp !== null) c = (dn - dp) / 2
      else if (dp !== null) c = h - dp - s / 2
      else if (dn !== null) c = -h + dn + s / 2
      // Sem distância nenhuma, os achados se espalham para não se sobrepor.
      else if (axis === 'ml' && d.achados.length > 1) c = ((i + 0.5) / d.achados.length - 0.5) * h
      center[AXIS_COORD[axis]] = c
    }
    const l = makeLesion({
      id: `cong-${a.id}`,
      label: String(i + 1),
      kind: 'mass',
      shape: shapeOf(a),
      size,
      center,
      measured,
      color: 'white',
      consistency: 'hard',
    })
    return { ...l, center: containCenter(l, specimen) }
  })

  return {
    ...DEFAULT_MACRO,
    specimen,
    inks,
    // Na congelação a peça ainda não foi fatiada: sem linhas de corte.
    slicing: { axis: 'ml', from: 'lateral', count: 1 },
    lesions,
    extraCassettes: [],
    units: 'cm',
  }
}
