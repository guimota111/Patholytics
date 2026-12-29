export type SourceKind = 'clt' | 'servidor' | 'rpa' | 'pf' | 'pj' | 'bolsa'
export const SOURCE_KINDS: readonly SourceKind[] = ['clt', 'servidor', 'pj', 'rpa', 'pf', 'bolsa']

/** Fixo, por produção, fixo + produção, ou produção com piso garantido. */
export type PayModel = 'fixed' | 'production' | 'both' | 'guaranteed'
export const PAY_MODELS: readonly PayModel[] = ['fixed', 'production', 'both', 'guaranteed']

/** INSS de quem atende pessoa física: 20% até o teto, 11% do mínimo, nada. */
export type PfInss = 'full' | 'minimum' | 'none'

export interface ProductionItem {
  id: string
  label: string
  /** Unidades por mês (casos, lâminas, plantões…). */
  qty: number | null
  /** Valor de tabela de cada unidade. */
  value: number | null
  /** Parte que fica com o patologista, em %. 100 quando `value` já é o repasse. */
  share: number | null
  /** Lâminas por unidade, para o ganho por lâmina. */
  slides: number | null
}

export interface Source {
  id: string
  name: string
  kind: SourceKind
  pay: PayModel
  fixed: number | null
  items: ProductionItem[]
  /** Lâminas por mês que não estão nos itens (quem ganha fixo). */
  extraSlides: number | null
  hoursPerWeek: number | null
  /** Meses do ano em que recebe, 1 a 12, inclusive. */
  start: number
  end: number

  /** Outras verbas tributáveis no mês: adicionais, horas extras. */
  extras: number | null
  /** % do salário mínimo. */
  insalubrity: number
  /** Benefícios que não são tributados (VR, VA…). */
  benefits: number | null
  /** Descontos que não são imposto (plano de saúde, sindicato…). */
  otherDiscounts: number | null
  thirteenth: boolean
  vacation: boolean

  rppsRate: number | null
  rppsCapped: boolean

  issRate: number | null
  /** Despesas dedutíveis no livro-caixa, por mês. */
  expenses: number | null
  pfInss: PfInss

  /** Esta fonte já desconta dependentes e pensão no IR do mês. */
  dependentsHere: boolean
  /** Valores reais do holerite; quando preenchidos, valem no lugar do cálculo. */
  actualInss: number | null
  actualIrrf: number | null
}

export type CompanyRegime = 'simples' | 'presumido' | 'custom'

export interface Company {
  regime: CompanyRegime
  proLabore: number | null
  /** Folha além do pró-labore (salários de funcionários), só para o fator R. */
  payroll: number | null
  accountant: number | null
  otherCosts: number | null
  /** Faturamento de 12 meses da empresa inteira, se maior que os contratos daqui. */
  revenue12: number | null
  issRate: number | null
  issFixed: number | null
  /** Presunção reduzida de serviço hospitalar/diagnóstico (8% e 12%). */
  hospital: boolean
  /** Alíquota total informada pelo contador. */
  customRate: number | null
  dependentsHere: boolean
}

export interface Person {
  dependents: number | null
  /** Por mês, pensão alimentícia judicial. */
  alimony: number | null
  /** Por ano. */
  health: number | null
  education: number | null
  pgbl: number | null
  /** Avisou cada fonte dos outros vínculos, para o INSS respeitar um teto só. */
  inssDeclared: boolean
}

export interface EarningsState {
  sources: Source[]
  company: Company
  person: Person
}
