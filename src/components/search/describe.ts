import type { TFunction } from 'i18next'
import { Compass, type LucideIcon } from 'lucide-react'
import { TOOLS } from '@/data/tools'
import { toolForPath } from '@/lib/usage'
import type { SearchIndex } from '@/lib/search/types'

export interface PathInfo {
  path: string
  title: string
  context: string
  icon: LucideIcon
}

/**
 * Título e contexto de um caminho salvo (recente, fixado, mais usado). O
 * índice da busca sabe o nome de cada calculadora e verbete; enquanto ele
 * não chegou, ou para uma tela que ele não conhece, vale o nome da
 * ferramenta.
 */
export function describePath(path: string, index: SearchIndex | null, t: TFunction): PathInfo {
  const entry = index?.byPath.get(path)
  const tool = entry ? TOOLS.find((x) => x.id === entry.toolId) : toolForPath(path)
  const toolName = tool ? t(`tools.${tool.i18nKey}.name`) : path
  if (entry) {
    return {
      path,
      title: entry.title,
      context: entry.kind === 'tool' ? t('search.kindTool') : entry.context,
      icon: tool?.icon ?? Compass,
    }
  }
  return { path, title: toolName, context: tool ? t('search.kindTool') : '', icon: tool?.icon ?? Compass }
}

export const iconForTool = (toolId: string): LucideIcon => TOOLS.find((x) => x.id === toolId)?.icon ?? Compass
