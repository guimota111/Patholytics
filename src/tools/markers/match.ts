/* ==========================================================================
   match.ts — das escolhas (sítio, morfologia, idade e sexo, resultados de
   imuno) à lista ordenada de diagnósticos. Funções puras: recebem o
   conteúdo e as escolhas, devolvem cada tumor com a pontuação e, marcador a
   marcador, o que bateu, o que não bateu e o que bateu por exceção, para a
   tela mostrar por que ele apareceu ali.

   A pontuação é uma soma de log-verossimilhanças: para cada marcador
   informado, ln(p) se foi positivo e ln(1 − p) se foi negativo, onde p é a
   porcentagem de positividade daquele marcador naquele tumor. Positivo num
   marcador que só 10% marcam custa ln(0,10) = −2,3; negativo num marcador
   que 95% marcam custa ln(0,05) = −3,0; positivo num que 95% marcam custa
   quase nada. Um tumor sem dado para o marcador recebe ln(0,5), para não
   ganhar vantagem por ignorância. Sítio, morfologia e demografia entram como
   prior e como ajustes menores.
   ========================================================================== */

import {
  AGE_BANDS,
  bandOf,
  findCellFamily,
  findMarker,
  neighborsOf,
  pctMid,
  type AgeBand,
  type Band,
  type MarkerResult,
  type Pattern,
  type Sex,
  type SiteRole,
  type Tumor,
  type TumorSite,
} from './types'

export type Result = 'pos' | 'neg'

export interface MarkerInput {
  result: Result
  /** Padrão observado, quando o patologista quis informar. */
  pattern?: Pattern
}

export interface Choice {
  site: string | null
  /**
   * O patologista marcou "sítio incerto / primário desconhecido": só a UI usa,
   * para explicar que a lista passa a ser do corpo inteiro (site fica null).
   */
  siteUnknown: boolean
  /**
   * "Pode ser metástase" (nódulos múltiplos, neoplasia prévia conhecida):
   * tira a penalidade de metástase e deixa tumores de outros sítios com
   * capacidade metastática entrar no "considere também" com corte mais frouxo.
   */
  metastasis: boolean
  /**
   * Famílias de tipo celular (nível 1: "epitelioide", "pequenas redondas e
   * azuis"…). É a escolha principal da morfologia: larga o bastante para dois
   * patologistas concordarem.
   */
  cellFamilies: Set<string>
  /** Tipos celulares exatos (nível 2, refino opcional dentro das famílias). */
  cells: Set<string>
  architecture: Set<string>
  features: Set<string>
  age: AgeBand | null
  sex: Sex | null
  markers: Map<string, MarkerInput>
  query: string
}

export const emptyChoice = (): Choice => ({
  site: null,
  siteUnknown: false,
  metastasis: false,
  cellFamilies: new Set(),
  cells: new Set(),
  architecture: new Set(),
  features: new Set(),
  age: null,
  sex: null,
  markers: new Map(),
  query: '',
})

/**
 * Veredito de um marcador informado, para um tumor:
 * - bate: o resultado é o esperado (positivo em ≥ 70%, negativo em ≤ 30%);
 * - compativel: o marcador é variável nesse tumor (30 a 70%);
 * - excecao: o resultado ocorre, mas é exceção (positivo em < 30% ou
 *   negativo em > 70%: "só 10% marcam S100");
 * - nao-bate: positivo num marcador quase nunca positivo (< 10%) ou negativo
 *   num quase sempre positivo (≥ 90%);
 * - padrao: positivo num marcador esperado, mas com padrão diferente do
 *   esperado (ex.: β-catenina só membranosa quando o tumor a tem nuclear);
 * - sem-dados: o conteúdo não tem esse marcador para esse tumor.
 */
export type SiteVia = 'sitio' | 'vizinho' | 'imuno'

export type Verdict = 'bate' | 'compativel' | 'excecao' | 'nao-bate' | 'padrao' | 'sem-dados'

export interface MarkerVerdict {
  marker: string
  input: MarkerInput
  entry?: MarkerResult
  verdict: Verdict
  /** Porcentagem (ponto médio) usada no cálculo. */
  pct?: number
  band?: Band
  ll: number
}

export interface Suggestion {
  tumor: Tumor
  score: number
  /** Como o tumor aparece no sítio escolhido; null quando não ocorre lá. */
  siteRole: SiteRole | null
  siteFreq: 1 | 2 | 3 | null
  /**
   * Por onde o tumor entrou na lista principal: ocorre no sítio ('sitio'),
   * ocorre num sítio vizinho ('vizinho'), ou está fora do sítio mas a imuno
   * o sustenta melhor do que qualquer tumor do sítio ('imuno'). null quando
   * não há sítio escolhido ou quando ele só aparece no "considere também".
   */
  via: SiteVia | null
  morphHits: string[]
  /** Subconjunto de morphHits: caras que o tumor só tem como variante (posição ≥ 2 na lista). */
  morphVariants: string[]
  morphMisses: string[]
  ageHit: boolean | null
  sexMismatch: boolean
  markers: MarkerVerdict[]
  /** Soma das log-verossimilhanças dos marcadores (antes do peso). */
  markerScore: number
  /** Quantos marcadores informados têm dado neste tumor. */
  covered: number
}

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const PRIOR_BY_FREQ: Record<1 | 2 | 3, number> = { 3: 1.2, 2: 0.4, 1: -0.4 }
/**
 * Ganho por uma cara celular escolhida, pela posição em que o tumor a lista:
 * habitual (1ª e 2ª) vale cheio; a partir da 3ª é variante e vale pouco.
 */
const CELL_HIT_BY_POSITION = [1.2, 0.9, 0.4]
const CELL_VARIANT_FROM = 2
/**
 * Errar a família é informação (o tumor não tem aquela cara em nenhuma
 * variante); errar o tipo exato é quase ruído entre observadores — por isso
 * o refino ganha menos quando bate e quase não perde quando não bate.
 */
const FAMILY_MISS = 0.8
const CELL_REFINE_HIT = [0.6, 0.45, 0.2]
const CELL_REFINE_MISS = 0.3
const METASTASIS_PENALTY = 0.6
/** Tumor que só ocorre num sítio vizinho entra como "raro aqui". */
const NEIGHBOR_PRIOR = PRIOR_BY_FREQ[1]
/**
 * Um tumor fora do sítio sobe para a lista principal quando a soma dos seus
 * marcadores supera a do melhor tumor do sítio por esta margem (em ln; com o
 * peso 1,5 dá uma razão de verossimilhança de cerca de 2 para 1).
 */
const PROMOTION_MARGIN = 0.5
const MARKER_WEIGHT = 1.5
const LN_HALF = Math.log(0.5)

/** Padrões compatíveis entre si (o observado pode ser um subconjunto do esperado). */
const patternCompatible = (observed: Pattern | undefined, expected: Pattern | undefined) => {
  if (!observed || !expected || expected === 'var' || observed === 'var') return true
  if (observed === expected) return true
  const pairs: Record<string, Pattern[]> = {
    NC: ['N', 'C'],
    CM: ['C', 'M'],
    dot: ['C'],
    C: ['dot', 'CM', 'NC'],
    N: ['NC'],
    M: ['CM'],
  }
  return pairs[expected]?.includes(observed) ?? false
}

export function judgeMarker(tumor: Tumor, id: string, input: MarkerInput): MarkerVerdict {
  const entry = tumor.markers.find((m) => m.marker === id)
  if (!entry) return { marker: id, input, verdict: 'sem-dados', ll: LN_HALF }
  const pct = pctMid(entry.pct)
  const p = clamp(pct / 100, 0.03, 0.97)
  const band = bandOf(entry.pct)
  const expected = entry.pattern ?? findMarker(id)?.pattern

  if (input.result === 'pos') {
    if (!patternCompatible(input.pattern, expected) && pct >= 30) {
      // Marcou, mas não do jeito esperado: conta como meio positivo.
      return { marker: id, input, entry, verdict: 'padrao', pct, band, ll: Math.log(Math.min(p, 0.5)) }
    }
    const verdict: Verdict = pct >= 70 ? 'bate' : pct >= 30 ? 'compativel' : pct >= 10 ? 'excecao' : 'nao-bate'
    return { marker: id, input, entry, verdict, pct, band, ll: Math.log(p) }
  }
  const verdict: Verdict = pct <= 30 ? 'bate' : pct < 70 ? 'compativel' : pct < 90 ? 'excecao' : 'nao-bate'
  return { marker: id, input, entry, verdict, pct, band, ll: Math.log(1 - p) }
}

const byFreqThenPrimary = (a: TumorSite, b: TumorSite) => b.freq - a.freq || (a.role === 'primario' ? -1 : 1)

export function scoreTumor(tumor: Tumor, choice: Choice): Suggestion {
  // Sítio: prior pela frequência; metástase vale menos que primário, a não
  // ser que o patologista tenha dito que pode ser metástase. Se o tumor não
  // ocorre no sítio, mas ocorre num vizinho anatômico (adrenal para "rim",
  // peritônio para "ovário"), entra com o prior de "raro aqui".
  let score = 0
  let siteRole: SiteRole | null = null
  let siteFreq: 1 | 2 | 3 | null = null
  let via: SiteVia | null = null
  if (choice.site) {
    const penalty = choice.metastasis ? 0 : METASTASIS_PENALTY
    const pick = (site: string) => tumor.sites.filter((s) => s.site === site).sort(byFreqThenPrimary)[0]
    const at = pick(choice.site)
    if (at) {
      siteRole = at.role
      siteFreq = at.freq
      via = 'sitio'
      score += PRIOR_BY_FREQ[at.freq] - (at.role === 'metastase' ? penalty : 0)
    } else {
      const near = neighborsOf(choice.site)
        .map(pick)
        .filter((s): s is TumorSite => Boolean(s))
        .sort(byFreqThenPrimary)[0]
      if (near) {
        siteRole = near.role
        siteFreq = near.freq
        via = 'vizinho'
        score += NEIGHBOR_PRIOR - (near.role === 'metastase' ? penalty : 0)
      }
    }
  } else {
    const best = Math.max(...tumor.sites.map((s) => s.freq)) as 1 | 2 | 3
    score += PRIOR_BY_FREQ[best] * 0.5
  }

  // Morfologia: cada escolha que o tumor tem sobe, cada uma que não tem desce.
  // Em `cells` a ordem importa: a primeira cara é a habitual, as seguintes
  // são variantes cada vez mais raras. Um carcinoma que lista "fusocelular"
  // em terceiro lugar não pode empatar com um leiomiossarcoma, para quem a
  // célula fusiforme é a regra; por isso o ganho cai com a posição.
  const morphHits: string[] = []
  const morphVariants: string[] = []
  const morphMisses: string[] = []

  // Famílias de tipo celular: a família bate pelo melhor membro que o tumor
  // tem, com o mesmo ganho por posição dos tipos exatos.
  for (const fid of choice.cellFamilies) {
    const members = findCellFamily(fid)?.members ?? []
    const positions = members.map((m) => tumor.cells?.indexOf(m) ?? -1).filter((at) => at >= 0)
    if (positions.length > 0) {
      const at = Math.min(...positions)
      morphHits.push(fid)
      score += CELL_HIT_BY_POSITION[Math.min(at, CELL_HIT_BY_POSITION.length - 1)]
      if (at >= CELL_VARIANT_FROM) morphVariants.push(fid)
    } else {
      morphMisses.push(fid)
      score -= FAMILY_MISS
    }
  }
  const check = (chosen: Set<string>, have: string[] | undefined, hit: number | number[], miss: number) => {
    for (const id of chosen) {
      const at = have?.indexOf(id) ?? -1
      if (at >= 0) {
        morphHits.push(id)
        if (Array.isArray(hit)) {
          score += hit[Math.min(at, hit.length - 1)]
          if (at >= CELL_VARIANT_FROM) morphVariants.push(id)
        } else {
          score += hit
        }
      } else {
        morphMisses.push(id)
        score -= miss
      }
    }
  }
  check(choice.cells, tumor.cells, CELL_REFINE_HIT, CELL_REFINE_MISS)
  check(choice.architecture, tumor.architecture, 0.8, 0.4)
  check(choice.features, tumor.features, 0.8, 0.5)

  // Idade e sexo.
  let ageHit: boolean | null = null
  if (choice.age && tumor.ages && tumor.ages.length > 0) {
    ageHit = tumor.ages.includes(choice.age)
    score += ageHit ? 0.5 : -0.7
  }
  const sexMismatch = choice.sex !== null && tumor.sex !== undefined && tumor.sex !== choice.sex
  if (sexMismatch) score -= 1.5

  // Marcadores.
  const markers: MarkerVerdict[] = []
  let markerScore = 0
  let covered = 0
  for (const [id, input] of choice.markers) {
    const v = judgeMarker(tumor, id, input)
    markers.push(v)
    markerScore += v.ll
    if (v.entry) covered++
  }
  score += MARKER_WEIGHT * markerScore

  return { tumor, score, siteRole, siteFreq, via, morphHits, morphVariants, morphMisses, ageHit, sexMismatch, markers, markerScore, covered }
}

const hasEvidence = (c: Choice) => c.cellFamilies.size + c.cells.size + c.architecture.size + c.features.size + c.markers.size > 0

export interface Suggestions {
  primary: Suggestion[]
  secondary: Suggestion[]
  /**
   * Marcadores informados que nenhum tumor do sítio explica (todo tumor do
   * sítio com dado para ele dá "não bate"). Sinal para olhar outros sítios ou
   * pensar em metástase.
   */
  unexplained: string[]
}

const canMetastasize = (t: Tumor) => t.behavior !== 'benigno' && t.sites.some((s) => s.role === 'metastase')

/**
 * Lista ordenada. Com sítio escolhido, os tumores que ocorrem lá (ou num
 * vizinho anatômico) formam a lista principal; os de outros sítios entram no
 * "considere também" quando a morfologia ou a imuno os sustenta, e sobem para
 * a principal quando a imuno os sustenta melhor do que qualquer tumor do
 * sítio — para que a massa "renal" que é adrenal, ou a metástase que ninguém
 * esperava, não fique escondida.
 */
export function suggest(tumors: Tumor[], choice: Choice): Suggestions {
  const q = normalize(choice.query.trim())
  const primary: Suggestion[] = []
  let secondary: Suggestion[] = []
  const evidence = hasEvidence(choice)

  for (const tumor of tumors) {
    if (q) {
      const hay = normalize([tumor.name, ...(tumor.aka ?? [])].join(' '))
      if (!hay.includes(q)) continue
    }
    const s = scoreTumor(tumor, choice)
    if (q) {
      primary.push(s)
      continue
    }
    if (choice.site === null) {
      if (!evidence) continue
      primary.push(s)
      continue
    }
    if (s.siteRole) {
      primary.push(s)
    } else if (evidence) {
      // Só morfologia: precisa bater em tudo. Com imuno: a soma dos marcadores
      // tem de estar acima do "não sei" (ln 0,5 por marcador) com folga — ou
      // sem folga, quando o patologista disse que pode ser metástase e o
      // tumor é um que metastatiza.
      const margin = choice.metastasis && canMetastasize(s.tumor) ? 0 : 0.5
      const fits =
        s.markers.length === 0
          ? s.morphHits.length > 0 && s.morphMisses.length === 0
          : s.covered > 0 && s.markerScore > LN_HALF * s.markers.length + margin && s.morphMisses.length <= s.morphHits.length
      if (fits) secondary.push(s)
    }
  }

  // Promoção por imuno: quem está fora do sítio mas explica os marcadores
  // melhor do que o melhor tumor do sítio sobe para a lista principal.
  if (!q && choice.site && choice.markers.size > 0 && secondary.length > 0) {
    const bestOnSite = primary.length ? Math.max(...primary.map((s) => s.markerScore)) : -Infinity
    const promoted = new Set(secondary.filter((s) => s.covered > 0 && s.markerScore > bestOnSite + PROMOTION_MARGIN))
    for (const s of promoted) {
      s.via = 'imuno'
      primary.push(s)
    }
    if (promoted.size) secondary = secondary.filter((s) => !promoted.has(s))
  }

  // Marcadores que nenhum tumor do sítio explica.
  const unexplained: string[] = []
  if (!q && choice.site) {
    const onSite = primary.filter((s) => s.via === 'sitio')
    for (const id of choice.markers.keys()) {
      const verdicts = onSite.map((s) => s.markers.find((m) => m.marker === id)?.verdict).filter((v): v is Verdict => Boolean(v) && v !== 'sem-dados')
      if (verdicts.length > 0 && verdicts.every((v) => v === 'nao-bate')) unexplained.push(id)
    }
  }

  const byScore = (a: Suggestion, b: Suggestion) => b.score - a.score || (b.siteFreq ?? 0) - (a.siteFreq ?? 0) || a.tumor.name.localeCompare(b.tumor.name, 'pt-BR')
  primary.sort(byScore)
  secondary.sort(byScore)
  return { primary, secondary: secondary.slice(0, choice.metastasis ? 20 : 12), unexplained }
}

/* ---- Próximos marcadores ------------------------------------------------------ */

export interface NextMarker {
  marker: string
  /** Ganho de informação esperado (bits) sobre os candidatos considerados. */
  gain: number
  /** Porcentagem em cada candidato (null = sem dado). */
  perCandidate: { tumor: Tumor; pct: number | null }[]
}

const entropy = (ws: number[]) => {
  let h = 0
  for (const w of ws) if (w > 0) h -= w * Math.log2(w)
  return h
}

/**
 * Entre os candidatos do topo (pesos por softmax da pontuação), qual
 * marcador ainda não pedido mais separa uns dos outros? Ganho de informação
 * esperado do resultado binário, descontado quando faltam dados em parte
 * dos candidatos.
 */
export function nextMarkers(candidates: Suggestion[], tested: Set<string>, limit = 8, topN = 6): NextMarker[] {
  const top = candidates.slice(0, topN)
  if (top.length < 2) return []
  const max = top[0].score
  const raw = top.map((s) => Math.exp(s.score - max))
  const sum = raw.reduce((a, b) => a + b, 0)
  const w = raw.map((r) => r / sum)
  const h0 = entropy(w)
  if (h0 < 0.05) return []

  const ids = new Set<string>()
  for (const s of top) for (const m of s.tumor.markers) if (!tested.has(m.marker)) ids.add(m.marker)

  const out: NextMarker[] = []
  for (const id of ids) {
    const ps = top.map((s) => {
      const e = s.tumor.markers.find((m) => m.marker === id)
      return e ? clamp(pctMid(e.pct) / 100, 0.03, 0.97) : null
    })
    const withData = ps.filter((p) => p !== null).length
    if (withData < 2) continue
    const pFilled = ps.map((p) => p ?? 0.5)
    const pPos = w.reduce((acc, wi, i) => acc + wi * pFilled[i], 0)
    const postPos = w.map((wi, i) => (wi * pFilled[i]) / pPos)
    const postNeg = w.map((wi, i) => (wi * (1 - pFilled[i])) / (1 - pPos))
    const gain = h0 - (pPos * entropy(postPos) + (1 - pPos) * entropy(postNeg))
    const coverage = w.reduce((acc, wi, i) => acc + (ps[i] === null ? 0 : wi), 0)
    out.push({
      marker: id,
      gain: gain * coverage,
      perCandidate: top.map((s, i) => ({ tumor: s.tumor, pct: ps[i] === null ? null : pctMid(s.tumor.markers.find((m) => m.marker === id)!.pct) })),
    })
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, limit)
}

/* ---- Comparação --------------------------------------------------------------- */

export interface CompareRow {
  marker: string
  pcts: (MarkerResult | null)[]
  /** Diferença máxima de porcentagem entre os tumores comparados. */
  spread: number
}

export function compareTumors(tumors: Tumor[]): CompareRow[] {
  const ids = new Set<string>()
  for (const t of tumors) for (const m of t.markers) ids.add(m.marker)
  const rows: CompareRow[] = []
  for (const id of ids) {
    const pcts = tumors.map((t) => t.markers.find((m) => m.marker === id) ?? null)
    const vals = pcts.filter((p): p is MarkerResult => p !== null).map((p) => pctMid(p.pct))
    const spread = vals.length >= 2 ? Math.max(...vals) - Math.min(...vals) : -1
    rows.push({ marker: id, pcts, spread })
  }
  return rows.sort((a, b) => b.spread - a.spread || a.marker.localeCompare(b.marker))
}

export const ageLabel = (id: AgeBand) => AGE_BANDS.find((a) => a.id === id)?.label ?? id

/**
 * Quanto este candidato vale em relação ao primeiro colocado, de 0 a 1.
 *
 * Como a pontuação é uma soma de log-verossimilhanças, exp(pontuação − melhor)
 * é a razão de verossimilhança contra o topo: 1 para o primeiro, e uma queda
 * multiplicativa para quem contradiz o que foi informado. Um único "não bate"
 * forte já derruba a barra — CD45 positivo num carcinoma vale ln(0,03) × 1,5,
 * o que sobra em torno de 0,5%.
 *
 * É diferente da barra relativa que havia antes (posição entre o pior e o
 * melhor da lista), que dava quase cheio ao segundo colocado mesmo quando ele
 * estava excluído pela imuno.
 */
export const plausibility = (score: number, best: number) => Math.exp(score - best)
