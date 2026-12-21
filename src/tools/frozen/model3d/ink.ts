/* Tinta digitada à mão na máscara ("azul", "Preto", "verde-escuro") → a cor do 3D. */

import type { InkColor } from '@/tools/breast/types'

const INK_WORDS: [RegExp, InkColor][] = [
  [/preto|preta|negr|nanquim/, 'black'],
  [/azul/, 'blue'],
  [/verde/, 'green'],
  [/amarel/, 'yellow'],
  [/vermelh|rubr/, 'red'],
  [/laranja|alaranjad/, 'orange'],
  [/violet|roxo|roxa|lilas|purpur/, 'violet'],
]

/** Primeira cor reconhecida no texto; 'none' quando não há tinta ou o nome é outro. */
export function inkFromText(text: string | undefined): InkColor {
  const s = (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  for (const [re, ink] of INK_WORDS) if (re.test(s)) return ink
  return 'none'
}

/** "1,5" / "1.5" / "≈ 2" → número; vazio ou ilegível → null. */
export function parseNum(text: string | undefined): number | null {
  const m = (text ?? '').replace(',', '.').match(/\d+(\.\d+)?|\.\d+/)
  if (!m) return null
  const v = parseFloat(m[0])
  return Number.isFinite(v) ? v : null
}

/** Centímetros digitados → milímetros, ou null. */
export const cmToMm = (text: string | undefined): number | null => {
  const v = parseNum(text)
  return v === null ? null : v * 10
}
