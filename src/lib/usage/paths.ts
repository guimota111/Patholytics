/* ==========================================================================
   usage/paths.ts — como um endereço do app vira chave de uso: o caminho
   canônico de uma tela (o que é guardado nos recentes e fixados), a
   ferramenta a que ele pertence e a forma segura para servir de nome de
   campo no Firestore.
   ========================================================================== */

import { TOOLS, isShipped, type Tool } from '@/data/tools'

/**
 * O caminho que identifica a tela. A única parte da query que importa é
 * `item` (o verbete aberto por link direto); filtros e estado de formulário
 * ficam de fora, para que a mesma tela não vire dois recentes.
 */
export function canonicalPath(pathname: string, search = ''): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const item = new URLSearchParams(search).get('item')
  return item ? `${path}?item=${item}` : path
}

/** Cada prefixo de caminho com a ferramenta dona, do mais longo ao mais curto. */
const PREFIXES = TOOLS.filter(isShipped)
  .flatMap((tool) => [tool.path, ...(tool.aliases ?? [])].map((prefix) => ({ prefix, tool })))
  .sort((a, b) => b.prefix.length - a.prefix.length)

/** A ferramenta dona do caminho (o prefixo mais longo que casa, apelidos incluídos). */
export function toolForPath(path: string): (Tool & { path: string }) | null {
  const bare = path.split('?')[0]
  return PREFIXES.find(({ prefix }) => bare === prefix || bare.startsWith(`${prefix}/`))?.tool ?? null
}

/** É uma tela de ferramenta (e não a home, o perfil…)? */
export const isToolPath = (path: string) => toolForPath(path) !== null

/**
 * Nome de campo para o mapa `items` do documento mensal. Barras e pontos têm
 * significado nos caminhos de campo do Firestore, então viram `|` e `_`.
 *   /tools/stager/lung           → stager|lung
 *   /tools/cistos?item=ranula    → cistos#ranula
 */
export function usageKey(path: string): string {
  return path
    .replace(/^\/tools\//, '')
    .replace('?item=', '#')
    .replace(/\//g, '|')
    .replace(/\./g, '_')
}

export function pathFromUsageKey(key: string): string {
  return `/tools/${key.replace('#', '?item=').replace(/\|/g, '/')}`
}
