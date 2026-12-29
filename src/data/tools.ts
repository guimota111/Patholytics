import {
  Archive,
  BookOpen,
  Bug,
  Calculator,
  CircleDot,
  Fingerprint,
  FlaskConical,
  Gauge,
  Gem,
  GitBranch,
  Grid3x3,
  ListTree,
  Receipt,
  Ribbon,
  Ruler,
  Microscope,
  ScanEye,
  Snowflake,
  TestTubes,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

/** `preview`: já abre, mas está em construção — o cartão e a tela avisam para não usar como referência ainda. */
export type ToolStatus = 'available' | 'preview' | 'coming-soon'
export type ToolCategoryId = 'calculators' | 'staging' | 'differential' | 'imaging' | 'workflow'

export interface Tool {
  id: string
  /** i18n key under `tools.` holding `name` and `description`. */
  i18nKey: string
  icon: LucideIcon
  category: ToolCategoryId
  status: ToolStatus
  /** Set once the tool ships; `undefined` while it is still in the queue. */
  path?: string
}

export interface ToolCategory {
  id: ToolCategoryId
  icon: LucideIcon
  /** i18n key under `tools.categories.` holding `name` and `description`. */
  i18nKey: string
}

/**
 * The dashboard is grouped by these from day one so that shipping a tool is a
 * one-line change here — no layout work, no new route wiring pattern.
 */
export const TOOL_CATEGORIES: ToolCategory[] = [
  { id: 'calculators', icon: Calculator, i18nKey: 'calculators' },
  { id: 'staging', icon: ListTree, i18nKey: 'staging' },
  { id: 'differential', icon: TestTubes, i18nKey: 'differential' },
  { id: 'imaging', icon: Microscope, i18nKey: 'imaging' },
  { id: 'workflow', icon: Grid3x3, i18nKey: 'workflow' },
]

export const TOOLS: Tool[] = [
  {
    id: 'gleason',
    i18nKey: 'gleason',
    icon: Calculator,
    category: 'calculators',
    status: 'available',
    path: '/tools/prostate',
  },
  {
    id: 'breast',
    i18nKey: 'breast',
    icon: Ribbon,
    category: 'calculators',
    status: 'available',
    path: '/tools/breast',
  },
  {
    id: 'stager',
    i18nKey: 'stager',
    icon: ListTree,
    category: 'staging',
    status: 'available',
    path: '/tools/stager',
  },
  {
    id: 'ihc-scores',
    i18nKey: 'ihcScores',
    icon: FlaskConical,
    category: 'calculators',
    status: 'available',
    path: '/tools/escores',
  },
  {
    id: 'grading',
    i18nKey: 'grading',
    icon: Gauge,
    category: 'staging',
    status: 'available',
    path: '/tools/graduacoes',
  },
  {
    id: 'bug-catalog',
    i18nKey: 'bugCatalog',
    icon: Bug,
    category: 'differential',
    status: 'available',
    path: '/tools/bichos',
  },
  {
    id: 'foreign-catalog',
    i18nKey: 'foreignCatalog',
    icon: Gem,
    category: 'differential',
    status: 'available',
    path: '/tools/corpos-estranhos',
  },
  {
    id: 'name-that-cyst',
    i18nKey: 'nameThatCyst',
    icon: CircleDot,
    category: 'differential',
    status: 'available',
    path: '/tools/cistos',
  },
  {
    id: 'marker-helper',
    i18nKey: 'markerHelper',
    icon: TestTubes,
    category: 'differential',
    status: 'available',
    path: '/tools/marcadores',
  },
  {
    id: 'algorithms',
    i18nKey: 'algorithms',
    icon: GitBranch,
    category: 'differential',
    status: 'available',
    path: '/tools/algoritmos',
  },
  {
    id: 'ackerman',
    i18nKey: 'ackerman',
    icon: Fingerprint,
    category: 'differential',
    status: 'available',
    path: '/tools/peles-inflamatorias',
  },
  {
    id: 'ki67',
    i18nKey: 'ki67',
    icon: ScanEye,
    category: 'imaging',
    status: 'coming-soon',
  },
  {
    id: 'bone-marrow',
    i18nKey: 'boneMarrow',
    icon: Microscope,
    category: 'imaging',
    status: 'coming-soon',
  },
  {
    id: 'field-converter',
    i18nKey: 'fieldConverter',
    icon: Ruler,
    category: 'calculators',
    status: 'available',
    path: '/tools/fields',
  },
  {
    id: 'billing',
    i18nKey: 'billing',
    icon: Receipt,
    category: 'workflow',
    status: 'available',
    path: '/tools/billing',
  },
  {
    id: 'earnings',
    i18nKey: 'earnings',
    icon: Wallet,
    category: 'workflow',
    status: 'available',
    path: '/tools/ganhos',
  },
  {
    id: 'report-archive',
    i18nKey: 'reportArchive',
    icon: Archive,
    category: 'workflow',
    status: 'available',
    path: '/tools/archive',
  },
  {
    id: 'tma',
    i18nKey: 'tma',
    icon: Grid3x3,
    category: 'workflow',
    status: 'available',
    path: '/tools/tma',
  },
  {
    id: 'macroscopy',
    i18nKey: 'macroscopy',
    icon: BookOpen,
    category: 'workflow',
    status: 'preview',
    path: '/tools/macroscopia',
  },
  {
    id: 'frozen',
    i18nKey: 'frozen',
    icon: Snowflake,
    category: 'workflow',
    status: 'available',
    path: '/tools/congelacao',
  },
]

export const toolsByCategory = (category: ToolCategoryId): Tool[] =>
  TOOLS.filter((tool) => tool.category === category)

/** Ferramentas que abrem — inclui as em construção. */
export const isShipped = (tool: Tool): tool is Tool & { path: string } => tool.status !== 'coming-soon' && Boolean(tool.path)
export const availableTools = (): Tool[] => TOOLS.filter(isShipped)

export const comingSoonTools = (): Tool[] => TOOLS.filter((tool) => tool.status === 'coming-soon')
