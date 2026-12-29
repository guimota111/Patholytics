/* ==========================================================================
   tables.ts — as tabelas oficiais de cada ano-calendário. Para um ano novo,
   acrescente uma entrada em TAX_YEARS; o motor não tem número de lei solto.

   2026:
   · IRPF mensal e anual, dependente, instrução, desconto simplificado e
     redução da Lei 15.270/2025: gov.br/receitafederal, "Tributação de 2026".
   · INSS e salário mínimo: Portaria Interministerial MPS/MF nº 13/2026.
   · Simples Nacional: LC 123/2006, Anexos III e V.
   ========================================================================== */

/** [limite superior, alíquota, parcela a deduzir] */
export type Bracket = readonly [upTo: number, rate: number, deduct: number]

/** Redução do IR: zera até `full`, some linearmente até `end`. */
export interface Reduction {
  full: number
  end: number
  max: number
  a: number
  b: number
}

export interface TaxYear {
  year: number
  minimumWage: number
  inssCeiling: number
  /** Empregado: [limite superior, alíquota], progressiva por faixa. */
  inss: readonly (readonly [upTo: number, rate: number])[]
  monthly: readonly Bracket[]
  annual: readonly Bracket[]
  monthlyReduction: Reduction
  annualReduction: Reduction
  monthlySimplified: number
  annualSimplifiedCap: number
  monthlyDependent: number
  annualDependent: number
  educationCap: number
  /** Lucros da mesma empresa acima disto no mês: retenção sobre o total. */
  dividendThreshold: number
  dividendRate: number
  /** Tributação mínima: começa em `minTaxFrom`, chega a 10% em `minTaxFull`. */
  minTaxFrom: number
  minTaxFull: number
}

const INF = Number.POSITIVE_INFINITY

export const TAX_2026: TaxYear = {
  year: 2026,
  minimumWage: 1621,
  inssCeiling: 8475.55,
  inss: [
    [1621, 0.075],
    [2902.84, 0.09],
    [4354.27, 0.12],
    [8475.55, 0.14],
  ],
  monthly: [
    [2428.8, 0, 0],
    [2826.65, 0.075, 182.16],
    [3751.05, 0.15, 394.16],
    [4664.68, 0.225, 675.49],
    [INF, 0.275, 908.73],
  ],
  annual: [
    [29145.6, 0, 0],
    [33919.8, 0.075, 2185.92],
    [45012.6, 0.15, 4729.91],
    [55976.16, 0.225, 8105.85],
    [INF, 0.275, 10904.66],
  ],
  monthlyReduction: { full: 5000, end: 7350, max: 312.89, a: 978.62, b: 0.133145 },
  annualReduction: { full: 60000, end: 88200, max: 2694.15, a: 8429.73, b: 0.095575 },
  monthlySimplified: 607.2,
  annualSimplifiedCap: 17640,
  monthlyDependent: 189.59,
  annualDependent: 2275.08,
  educationCap: 3561.5,
  dividendThreshold: 50000,
  dividendRate: 0.1,
  minTaxFrom: 600000,
  minTaxFull: 1200000,
}

export const CURRENT_TAX_YEAR = TAX_2026

/** Receita em 12 meses → alíquota nominal e parcela a deduzir. */
export const SIMPLES_III: readonly Bracket[] = [
  [180000, 0.06, 0],
  [360000, 0.112, 9360],
  [720000, 0.135, 17640],
  [1800000, 0.16, 35640],
  [3600000, 0.21, 125640],
  [4800000, 0.33, 648000],
]
export const SIMPLES_V: readonly Bracket[] = [
  [180000, 0.155, 0],
  [360000, 0.18, 4500],
  [720000, 0.195, 9900],
  [1800000, 0.205, 17100],
  [3600000, 0.23, 62100],
  [4800000, 0.305, 540000],
]
export const SIMPLES_LIMIT = 4800000
export const FATOR_R = 0.28
