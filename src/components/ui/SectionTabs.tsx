import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/cn'

export interface SectionTab {
  to: string
  /** Chave i18n do rótulo. */
  labelKey: string
}

/**
 * Abas de uma ferramenta que reúne várias páginas sob uma entrada só do menu
 * (Calculadoras do laudo, Catálogos). Cada aba é uma rota de verdade, então
 * links antigos e a busca continuam caindo na aba certa.
 */
export function SectionTabs({ tabs, labelKey }: { tabs: SectionTab[]; labelKey: string }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t(labelKey)} className="mb-8 flex gap-1 overflow-x-auto rounded-lg border border-line bg-surface p-1 sm:w-fit">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={false}
          className={({ isActive }) =>
            cn(
              'shrink-0 rounded-md px-4 py-2 text-sm whitespace-nowrap transition-colors',
              isActive ? 'bg-elevated font-medium text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
            )
          }
        >
          {t(tab.labelKey)}
        </NavLink>
      ))}
    </nav>
  )
}

export const CALCULATOR_TABS: SectionTab[] = [
  { to: '/tools/stager', labelKey: 'tools.stager.name' },
  { to: '/tools/escores', labelKey: 'tools.ihcScores.name' },
  { to: '/tools/graduacoes', labelKey: 'tools.grading.name' },
]

export const CATALOG_TABS: SectionTab[] = [
  { to: '/tools/bichos', labelKey: 'tools.catalogs.bugs' },
  { to: '/tools/corpos-estranhos', labelKey: 'tools.catalogs.foreign' },
]
