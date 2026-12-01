/* ==========================================================================
   search/buildIndex.ts — junta o conteúdo de todas as ferramentas num índice
   só: as próprias ferramentas, cada calculadora do Estadiador e das suítes,
   os roteiros de macroscopia, os verbetes dos catálogos, cistos, tumores do
   Marker Helper, dermatoses e algoritmos. Tudo já mora em código, então a
   busca roda no navegador, sem servidor.

   Este módulo é pesado (importa o conteúdo inteiro) e só é carregado sob
   demanda, por `loadSearchIndex()`. Uma ferramenta nova entra aqui com um
   bloco `push(...)`; um item novo dentro de uma ferramenta já indexada
   entra sozinho.
   ========================================================================== */

import type { TFunction } from 'i18next'
import { TOOLS, isShipped } from '@/data/tools'
import { calculators as stagerCalculators } from '@/tools/stager/registry'
import { scoresSuite } from '@/tools/scores/registry'
import { gradingSuite } from '@/tools/grading/registry'
import { SYSTEMS } from '@/tools/macroscopy/content'
import { CATALOGS } from '@/tools/catalog/content'
import { ALGORITHMS } from '@/tools/algorithms/content'
import { CYSTS } from '@/tools/cysts/content'
import { TUMORS } from '@/tools/markers/content'
import { DIAGNOSES } from '@/tools/inflammatory-skin/content'
import type { SearchEntry, SearchIndex } from './types'

/** Minúsculas e sem acento: "Pulmão" e "pulmao" são a mesma busca. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

const CATALOG_PATHS = { bugs: '/tools/bichos', foreign: '/tools/corpos-estranhos' } as const
const CATALOG_TAB = { bugs: 'tools.catalogs.bugs', foreign: 'tools.catalogs.foreign' } as const

/** Outros nomes das entradas que juntam várias páginas, para a busca achar pelo nome antigo. */
const TOOL_AKA: Record<string, string[]> = {
  stager: ['Estadiador', 'estadiamento', 'pTNM', 'escores', 'imuno', 'graduação', 'graduações'],
  catalogs: ['bichos', 'fungos', 'parasitas', 'corpos estranhos', 'catálogo'],
}

export function buildEntries(t: TFunction): SearchEntry[] {
  const entries: SearchEntry[] = []
  const toolName = (id: string) => {
    const tool = TOOLS.find((x) => x.id === id)
    return tool ? t(`tools.${tool.i18nKey}.name`) : id
  }

  for (const tool of TOOLS.filter(isShipped)) {
    entries.push({
      path: tool.path,
      title: t(`tools.${tool.i18nKey}.name`),
      context: t(`tools.${tool.i18nKey}.description`),
      toolId: tool.id,
      kind: 'tool',
      aka: TOOL_AKA[tool.id] ?? [],
    })
  }

  // As abas de "Calculadoras do laudo" e de "Catálogos" que não são a página de entrada.
  for (const [path, key, toolId] of [
    ['/tools/escores', 'tools.ihcScores', 'stager'],
    ['/tools/graduacoes', 'tools.grading', 'stager'],
    ['/tools/corpos-estranhos', 'tools.foreignCatalog', 'catalogs'],
  ] as const) {
    entries.push({ path, title: t(`${key}.name`), context: toolName(toolId), toolId, kind: 'item', aka: [], weight: 10 })
  }

  for (const calc of stagerCalculators) {
    entries.push({
      path: `/tools/stager/${calc.id}`,
      title: calc.name,
      context: `${t('tools.stager.name')} · ${calc.section}`,
      toolId: 'stager',
      kind: 'item',
      aka: [calc.system],
      weight: 8,
    })
  }

  for (const suite of [scoresSuite, gradingSuite]) {
    for (const calc of suite.calculators) {
      entries.push({
        path: `${suite.basePath}/${calc.id}`,
        title: calc.name,
        context: `${t(`tools.${suite.toolKey}.name`)} · ${calc.section}`,
        toolId: 'stager',
        kind: 'item',
        aka: [],
        weight: 8,
      })
    }
  }

  for (const module of ['macro', 'micro', 'summary'] as const) {
    entries.push({
      path: `/tools/breast/${module}`,
      title: t(`breast.tabs.${module}`),
      context: toolName('breast'),
      toolId: 'breast',
      kind: 'item',
      aka: ['mama'],
      weight: 6,
    })
  }

  // Sistemas ainda sem roteiro ficam fora: a busca não leva a página vazia.
  for (const system of SYSTEMS.filter((s) => s.protocols.length > 0)) {
    entries.push({
      path: `/tools/macroscopia/${system.id}`,
      title: system.name,
      context: toolName('macroscopy'),
      toolId: 'macroscopy',
      kind: 'item',
      aka: [],
    })
    for (const protocol of system.protocols) {
      entries.push({
        path: `/tools/macroscopia/${system.id}/${protocol.id}`,
        title: protocol.name,
        context: `${toolName('macroscopy')} · ${system.name}`,
        toolId: 'macroscopy',
        kind: 'item',
        aka: protocol.summary ? [protocol.summary] : [],
        weight: 6,
      })
    }
  }

  for (const catalog of Object.values(CATALOGS)) {
    const base = CATALOG_PATHS[catalog.id]
    for (const entry of catalog.entries) {
      entries.push({
        path: `${base}/${entry.id}`,
        title: entry.name,
        context: `${toolName('catalogs')} · ${t(CATALOG_TAB[catalog.id])}`,
        toolId: 'catalogs',
        kind: 'item',
        aka: entry.aka ?? [],
      })
    }
  }

  for (const algorithm of ALGORITHMS) {
    entries.push({
      path: `/tools/algoritmos/${algorithm.id}`,
      title: algorithm.name,
      context: `${toolName('algorithms')} · ${algorithm.system}`,
      toolId: 'algorithms',
      kind: 'item',
      aka: [],
      weight: 6,
    })
  }

  for (const cyst of CYSTS) {
    entries.push({
      path: `/tools/cistos?item=${cyst.id}`,
      title: cyst.name,
      context: toolName('name-that-cyst'),
      toolId: 'name-that-cyst',
      kind: 'item',
      aka: cyst.aka ?? [],
    })
  }

  for (const tumor of TUMORS) {
    entries.push({
      path: `/tools/marcadores?item=${tumor.id}`,
      title: tumor.name,
      context: toolName('marker-helper'),
      toolId: 'marker-helper',
      kind: 'item',
      aka: tumor.aka ?? [],
    })
  }

  for (const diagnosis of DIAGNOSES) {
    entries.push({
      path: `/tools/peles-inflamatorias?item=${diagnosis.id}`,
      title: diagnosis.name,
      context: toolName('ackerman'),
      toolId: 'ackerman',
      kind: 'item',
      aka: diagnosis.aka ?? [],
    })
  }

  return entries
}

interface Prepared {
  entry: SearchEntry
  title: string
  titleWords: string[]
  aka: string
  context: string
}

/**
 * Pontuação simples e previsível: toda palavra da busca precisa aparecer em
 * algum lugar (título, outros nomes ou contexto); começar o título vale mais
 * que estar no meio dele, que vale mais que estar só no contexto.
 */
function score(item: Prepared, query: string, tokens: string[]): number {
  let total = 0
  if (item.title === query) total += 200
  else if (item.title.startsWith(query)) total += 100
  else if (item.title.includes(query)) total += 50

  for (const token of tokens) {
    if (item.titleWords.some((word) => word.startsWith(token))) total += 30
    else if (item.title.includes(token)) total += 15
    else if (item.aka.includes(token)) total += 10
    else if (item.context.includes(token)) total += 4
    else return 0
  }

  total += item.entry.kind === 'tool' ? 12 : (item.entry.weight ?? 0)
  // Entre dois empates, o título mais curto é o mais provável.
  return total - item.title.length / 100
}

export function createIndex(entries: SearchEntry[]): SearchIndex {
  const prepared: Prepared[] = entries.map((entry) => {
    const title = normalize(entry.title)
    return {
      entry,
      title,
      titleWords: title.split(/[^a-z0-9]+/).filter(Boolean),
      aka: normalize(entry.aka.join(' | ')),
      context: normalize(entry.context),
    }
  })
  const byPath = new Map(entries.map((entry) => [entry.path, entry]))

  return {
    entries,
    byPath,
    search(raw, { limit = 40, boost } = {}) {
      const query = normalize(raw.trim())
      if (!query) return []
      const tokens = query.split(/\s+/).filter(Boolean)
      return prepared
        .map((item) => {
          const base = score(item, query, tokens)
          return { item, value: base > 0 ? base + (boost?.(item.entry.path) ?? 0) : 0 }
        })
        .filter((x) => x.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, limit)
        .map((x) => x.item.entry)
    },
  }
}
