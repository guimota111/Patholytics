/* ==========================================================================
   match.ts — das escolhas (local, revestimento, achados, texto) à lista
   ordenada de sugestões. Função pura: recebe o conteúdo e as escolhas,
   devolve cada cisto com a pontuação e o que combinou, para a tela mostrar
   por que ele apareceu ali.

   O revestimento tem dois níveis: a família ("escamoso", "glandular"…) é a
   escolha principal e basta para pontuar; o revestimento exato é um refino
   opcional que dá um empurrão a mais quando bate e quase não pune quando não
   bate — achados finos variam de patologista para patologista, e errar um
   detalhe não pode jogar o diagnóstico certo para longe.
   ========================================================================== */

import { findLining, type Cyst, type LiningGroup } from './types'

export interface Choice {
  site: string | null
  /** Famílias de revestimento escolhidas (nível 1: "escamoso", "glandular"…). */
  liningGroups: Set<LiningGroup>
  /** Revestimentos exatos (nível 2, opcional). */
  linings: Set<string>
  features: Set<string>
  query: string
}

export interface Suggestion {
  cyst: Cyst
  score: number
  siteMatch: boolean
  liningMatch: boolean
  /** Quantos revestimentos exatos escolhidos este cisto tem. */
  liningExact: number
  /** Quantos revestimentos exatos escolhidos este cisto não tem. */
  liningMisses: number
  featureHits: string[]
  /** Quantos achados escolhidos este cisto não tem. */
  featureMisses: number
}

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/**
 * Pontuação: a família do revestimento é o que mais pesa, depois o local,
 * depois cada achado. O revestimento exato só acrescenta: bate, sobe mais;
 * não bate, desce pouco. Um cisto sem o local escolhido só entra quando
 * também combina no revestimento — é o "considere também", que evita
 * esquecer uma lesão que ocorre em mais de um lugar.
 */
export function suggest(cysts: Cyst[], choice: Choice): Suggestion[] {
  const q = normalize(choice.query.trim())
  const anyLining = choice.liningGroups.size > 0 || choice.linings.size > 0
  const anyFeature = choice.features.size > 0
  const out: Suggestion[] = []

  for (const cyst of cysts) {
    if (q) {
      const hay = normalize([cyst.name, ...(cyst.aka ?? [])].join(' '))
      if (!hay.includes(q)) continue
    }
    const siteMatch = choice.site !== null && cyst.sites.includes(choice.site)
    const cystGroups = new Set<LiningGroup>()
    for (const id of cyst.linings) {
      const g = findLining(id)?.group
      if (g) cystGroups.add(g)
    }
    const groupMatch = [...choice.liningGroups].some((g) => cystGroups.has(g))
    const liningExact = cyst.linings.filter((l) => choice.linings.has(l)).length
    const liningMisses = choice.linings.size - liningExact
    const liningMatch = anyLining && (groupMatch || liningExact > 0)
    const featureHits = [...choice.features].filter((f) => cyst.features?.includes(f))
    const featureMisses = choice.features.size - featureHits.length

    // Sem texto de busca, algo precisa combinar para o cisto aparecer.
    if (!q) {
      if (choice.site !== null && !siteMatch && !liningMatch) continue
      if (choice.site === null && anyLining && !liningMatch) continue
      if (choice.site === null && !anyLining && !anyFeature) continue
    }

    let score = 0
    if (siteMatch) score += 3
    if (liningMatch) score += 4
    // Refino opcional: o exato que bate sobe bem, o que não bate desce pouco.
    score += liningExact * 1.5
    score -= liningMisses * 0.3
    // O primeiro revestimento listado é o típico do cisto: desempata a favor dele.
    if (liningExact > 0 && choice.linings.has(cyst.linings[0])) score += 0.5
    score += featureHits.length * 1.5
    score -= featureMisses * 0.5
    // Comum sobe, raro desce: só desempata entre cistos que combinam igual.
    score += ((cyst.frequency ?? 2) - 2) * 1
    out.push({ cyst, score, siteMatch, liningMatch, liningExact, liningMisses, featureHits, featureMisses })
  }

  return out.sort((a, b) => b.score - a.score || (b.cyst.frequency ?? 2) - (a.cyst.frequency ?? 2) || a.cyst.name.localeCompare(b.cyst.name, 'pt-BR'))
}
