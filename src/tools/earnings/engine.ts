/* ==========================================================================
   engine.ts — do contrato ao líquido. Puro, sem React: roda mês a mês (cada
   fonte desconta como se fosse a única, que é o que acontece na vida real) e
   depois refaz a conta do ano com tudo somado, como a Receita faz na
   declaração. A diferença entre as duas é o que volta ou o que falta pagar.

   Os imports levam `.ts` para o arquivo rodar direto no Node, nos testes.
   ========================================================================== */

import {
  CURRENT_TAX_YEAR,
  FATOR_R,
  SIMPLES_III,
  SIMPLES_LIMIT,
  SIMPLES_V,
  type Bracket,
  type Reduction,
  type TaxYear,
} from './tables.ts'
import type { EarningsState, ProductionItem, Source } from './types.ts'

const n = (v: number | null | undefined): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)
const ratio = (part: number, whole: number): number => (whole > 0 ? part / whole : 0)

/* ---------- Peças da lei ---------- */

export function bracketTax(base: number, table: readonly Bracket[]): number {
  if (base <= 0) return 0
  const [, rate, deduct] = table.find(([upTo]) => base <= upTo) ?? table[table.length - 1]
  return Math.max(0, base * rate - deduct)
}

export function reductionFor(gross: number, tax: number, r: Reduction): number {
  if (gross <= r.full) return Math.min(tax, r.max)
  if (gross >= r.end) return 0
  return Math.min(tax, Math.max(0, r.a - r.b * gross))
}

/** IR do mês em uma fonte: usa a maior entre as deduções legais e o desconto simplificado. */
export function monthlyIncomeTax(gross: number, deductions: number, y: TaxYear = CURRENT_TAX_YEAR): number {
  if (gross <= 0) return 0
  const tax = bracketTax(gross - Math.max(deductions, y.monthlySimplified), y.monthly)
  return tax - reductionFor(gross, tax, y.monthlyReduction)
}

/** INSS do empregado, faixa a faixa, até o teto. */
export function employeeInss(base: number, y: TaxYear = CURRENT_TAX_YEAR): number {
  let total = 0
  let floor = 0
  for (const [upTo, rate] of y.inss) {
    if (base <= floor) break
    total += (Math.min(base, upTo) - floor) * rate
    floor = upTo
  }
  return total
}

export function simplesRate(revenue12: number, annex: 'III' | 'V'): number {
  const table = annex === 'III' ? SIMPLES_III : SIMPLES_V
  const [, rate, deduct] = table.find(([upTo]) => revenue12 <= upTo) ?? table[table.length - 1]
  return revenue12 > 0 ? (revenue12 * rate - deduct) / revenue12 : table[0][1]
}

/* ---------- Contrato ---------- */

export const itemGross = (it: ProductionItem): number => n(it.qty) * n(it.value) * (it.share === null ? 1 : n(it.share) / 100)

const usesItems = (s: Source): boolean => s.pay !== 'fixed'
const isEmployment = (s: Source): boolean => s.kind === 'clt' || s.kind === 'servidor'

/** Bruto do mês combinado no contrato, sem adicionais. */
export function contractGross(s: Source): number {
  const production = sum(s.items.map(itemGross))
  switch (s.pay) {
    case 'fixed':
      return n(s.fixed)
    case 'production':
      return production
    case 'both':
      return n(s.fixed) + production
    case 'guaranteed':
      return Math.max(n(s.fixed), production)
  }
}

export function monthlySlides(s: Source): number {
  return n(s.extraSlides) + (usesItems(s) ? sum(s.items.map((it) => n(it.qty) * n(it.slides))) : 0)
}

const activeIn = (s: Source, month: number): boolean => month >= s.start && month <= s.end
const activeMonths = (s: Source): number => Math.max(0, s.end - s.start + 1)

/* ---------- Resultado ---------- */

export interface ItemResult {
  id: string
  label: string
  /** Bruto e líquido real de cada unidade e, se informado, de cada lâmina. */
  grossPerUnit: number
  netPerUnit: number
  netPerSlide: number | null
}

/** Tudo por ano. */
export interface SourceResult {
  id: string
  kind: Source['kind']
  months: number
  /** Tudo que a fonte paga: salário, produção, 13º, 1/3 de férias, benefícios. */
  gross: number
  /** Parte que entra na declaração como rendimento tributável. */
  taxable: number
  inss: number
  /** IR do mês: retido pela fonte ou, em pessoa física, carnê-leão. */
  incomeTax: number
  /** IR do 13º: definitivo, não entra no ajuste. */
  thirteenthTax: number
  iss: number
  companyTax: number
  /** INSS patronal, contador, despesas do livro-caixa e descontos em folha. */
  costs: number
  dividendTax: number
  fgts: number
  /** O que cai na conta ao longo do ano. */
  cashNet: number
  /** Parte desta fonte no acerto anual: negativa = ainda falta pagar. */
  adjustment: number
  /** O que sobra depois do acerto do IR e do INSS. */
  realNet: number
  slides: number
  hours: number
  items: ItemResult[]
}

export interface CompanyResult {
  revenue: number
  revenue12: number
  annex: 'III' | 'V' | null
  fatorR: number
  /** Imposto da empresa ÷ faturamento. */
  effectiveRate: number
  tax: number
  employerInss: number
  proLabore: number
  proLaboreInss: number
  proLaboreIrrf: number
  dividends: number
  dividendTax: number
  /** Lucro negativo em algum mês: o pró-labore não cabe no faturamento. */
  negative: boolean
  overSimplesLimit: boolean
  /** Lucro presumido: adiantamento de imposto descontado na nota. */
  withheldOnInvoice: number
}

export interface AnnualResult {
  taxable: number
  /** Modelo que dá menos imposto. */
  model: 'simplified' | 'full'
  deductions: number
  simplifiedDeduction: number
  fullDeduction: number
  tax: number
  /** IR já pago no ano que conta na declaração (sem o do 13º). */
  paid: number
  /** Complemento da tributação mínima de altas rendas. */
  minimumTax: number
  dividendTax: number
  /** Positivo: restituição. Negativo: imposto a pagar. */
  balance: number
}

export interface EarningsResult {
  sources: SourceResult[]
  company: CompanyResult | null
  annual: AnnualResult
  /** INSS pago acima do teto único: recuperável por pedido à Receita. */
  inssExcess: number
  gross: number
  cashNet: number
  realNet: number
  inss: number
  fgts: number
  slides: number
}

interface Ledger extends Omit<SourceResult, 'cashNet' | 'adjustment' | 'realNet' | 'items'> {
  /** INSS que abate na declaração (fora o do 13º e o da bolsa isenta). */
  deductibleInss: number
  inssExcess: number
  expenses: number
}

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

export function computeEarnings(state: EarningsState, y: TaxYear = CURRENT_TAX_YEAR): EarningsResult {
  const { person, company } = state
  const sources = state.sources
  const payrollDeductions = n(person.dependents) * y.monthlyDependent + n(person.alimony)

  const ledgers = new Map<string, Ledger>()
  for (const s of sources) {
    const months = activeMonths(s)
    // Um mês de férias por ano trabalhado: recebe, mas não lê lâmina.
    const worked = isEmployment(s) && s.vacation ? months - months / 12 : months
    ledgers.set(s.id, {
      id: s.id,
      kind: s.kind,
      months,
      gross: 0,
      taxable: 0,
      inss: 0,
      incomeTax: 0,
      thirteenthTax: 0,
      iss: 0,
      companyTax: 0,
      costs: 0,
      dividendTax: 0,
      fgts: 0,
      slides: monthlySlides(s) * worked,
      hours: ((n(s.hoursPerWeek) * 52) / 12) * worked,
      deductibleInss: 0,
      inssExcess: 0,
      expenses: 0,
    })
  }
  const led = (s: Source): Ledger => ledgers.get(s.id)!

  const grossOf = (s: Source): number =>
    contractGross(s) +
    (isEmployment(s) ? n(s.extras) : 0) +
    (s.kind === 'clt' ? (n(s.insalubrity) / 100) * y.minimumWage : 0)

  /* ---------- Empresa: alíquotas valem para o ano ---------- */

  const contracts = sources.filter((s) => s.kind === 'pj')
  const ownRevenue = sum(contracts.map((s) => contractGross(s) * activeMonths(s)))
  const companyMonths = MONTHS.filter((m) => contracts.some((s) => activeIn(s, m))).length
  const hasCompany = ownRevenue > 0
  const annualized = companyMonths > 0 ? (ownRevenue / companyMonths) * 12 : 0
  const revenue12 = Math.max(n(company.revenue12), annualized)
  const fatorR = ratio((n(company.proLabore) + n(company.payroll)) * 12, revenue12)
  const annex: 'III' | 'V' | null = company.regime === 'simples' ? (fatorR >= FATOR_R ? 'III' : 'V') : null

  const companyTaxFor = (revenue: number): number => {
    if (company.regime === 'simples') return revenue * simplesRate(revenue12, annex!)
    if (company.regime === 'custom') return revenue * (n(company.customRate) / 100)
    const irBase = revenue * (company.hospital ? 0.08 : 0.32)
    const csllBase = revenue * (company.hospital ? 0.12 : 0.32)
    return (
      revenue * 0.0365 +
      irBase * 0.15 +
      Math.max(0, irBase - 20000) * 0.1 +
      csllBase * 0.09 +
      revenue * (n(company.issRate) / 100) +
      n(company.issFixed)
    )
  }

  const co: CompanyResult = {
    revenue: ownRevenue,
    revenue12,
    annex,
    fatorR,
    effectiveRate: 0,
    tax: 0,
    employerInss: 0,
    proLabore: 0,
    proLaboreInss: 0,
    proLaboreIrrf: 0,
    dividends: 0,
    dividendTax: 0,
    negative: false,
    overSimplesLimit: company.regime === 'simples' && revenue12 > SIMPLES_LIMIT,
    withheldOnInvoice: company.regime === 'presumido' ? ownRevenue * 0.0615 : 0,
  }

  /* ---------- INSS de um mês, com e sem o teto único ---------- */

  type InssEntry = { source: Source | null; kind: Source['kind']; base: number; regular: boolean }

  /** INSS descontado em cada fonte e o quanto passou do que a lei pede. */
  const monthInss = (entries: InssEntry[]): { paid: number[]; excess: number } => {
    const clt = entries.map((e) => (e.kind === 'clt' ? e.base : 0))
    const cltTotal = sum(clt)
    const cltDue = employeeInss(cltTotal, y)

    let room = Math.max(0, y.inssCeiling - cltTotal)
    const due = entries.map((e, i) => {
      if (e.kind === 'clt') return cltDue * ratio(clt[i], cltTotal)
      if (e.kind === 'pf' || e.kind === 'servidor') return 0
      const base = Math.min(e.base, room)
      room -= base
      return base * 0.11
    })
    // Pessoa física: a guia é a própria pessoa que preenche, só sobre o que falta para o teto.
    entries.forEach((e, i) => {
      if (e.kind !== 'pf' || !e.source || e.source.pfInss === 'none') return
      if (e.source.pfInss === 'minimum') {
        due[i] = e.base > 0 ? Math.min(y.minimumWage, room) * 0.11 : 0
        room = Math.max(0, room - y.minimumWage)
        return
      }
      const base = Math.min(e.base, room)
      room -= base
      due[i] = base * 0.2
    })

    const paid = entries.map((e, i) => {
      if (e.regular && e.source && e.source.actualInss !== null) return n(e.source.actualInss)
      if (person.inssDeclared || e.kind === 'pf') return due[i]
      if (e.kind === 'clt') return employeeInss(e.base, y)
      return Math.min(e.base, y.inssCeiling) * 0.11
    })
    return { paid, excess: Math.max(0, sum(paid) - sum(due)) }
  }

  // O INSS a recuperar não abate no IR: abatido agora, seria tributado ao voltar.
  let nonDeductible = 0
  const spreadExcess = (entries: InssEntry[], paid: number[], excess: number) => {
    if (excess <= 0) return
    const total = sum(paid)
    const toCompany = { value: 0 }
    entries.forEach((e, i) => {
      const part = excess * ratio(paid[i], total)
      if (e.source) led(e.source).inssExcess += part
      else toCompany.value += part
    })
    if (toCompany.value > 0) for (const s of contracts) led(s).inssExcess += toCompany.value * ratio(contractGross(s) * activeMonths(s), ownRevenue)
  }

  /* ---------- Mês a mês ---------- */

  for (const m of MONTHS) {
    const active = sources.filter((s) => activeIn(s, m))
    const pjActive = active.filter((s) => s.kind === 'pj')
    const revenue = sum(pjActive.map(contractGross))
    const proLabore = revenue > 0 ? n(company.proLabore) : 0

    const entries: InssEntry[] = []
    const grossByEntry: number[] = []
    for (const s of active) {
      if (s.kind === 'pj') continue
      const base = grossOf(s)
      // Férias num mês só: salário + 1/3, tributados juntos.
      const vacationMonth = isEmployment(s) && s.vacation && m === Math.min(s.end, Math.max(s.start, 7))
      const gross = vacationMonth ? base * (1 + activeMonths(s) / 12 / 3) : base
      entries.push({ source: s, kind: s.kind, base: s.kind === 'servidor' ? 0 : gross, regular: !vacationMonth })
      grossByEntry.push(gross)
    }
    if (proLabore > 0) {
      entries.push({ source: null, kind: 'pj', base: proLabore, regular: true })
      grossByEntry.push(proLabore)
    }

    const { paid, excess } = monthInss(entries)
    spreadExcess(entries, paid, excess)
    nonDeductible += excess

    let companyInss = 0
    let companyIrrf = 0
    const pf: { s: Source; gross: number; inss: number }[] = []

    entries.forEach((e, i) => {
      const gross = grossByEntry[i]
      if (!e.source) {
        companyInss = paid[i]
        companyIrrf = monthlyIncomeTax(gross, companyInss + (company.dependentsHere ? payrollDeductions : 0), y)
        return
      }
      const s = e.source
      const L = led(s)
      let inss = paid[i]
      if (s.kind === 'servidor') {
        const base = s.rppsCapped ? Math.min(contractGross(s), y.inssCeiling) : contractGross(s)
        inss = e.regular && s.actualInss !== null ? n(s.actualInss) : base * (n(s.rppsRate) / 100)
      }
      L.gross += gross
      L.inss += inss
      if (s.kind === 'bolsa') return

      L.taxable += gross
      L.deductibleInss += inss
      if (s.kind === 'pf') {
        pf.push({ s, gross, inss })
        L.expenses += n(s.expenses)
        L.costs += n(s.expenses)
        return
      }
      const deductions = inss + (s.dependentsHere ? payrollDeductions : 0)
      L.incomeTax += e.regular && s.actualIrrf !== null ? n(s.actualIrrf) : monthlyIncomeTax(gross, deductions, y)
      if (s.kind === 'rpa') {
        L.iss += gross * (n(s.issRate) / 100)
        L.expenses += n(s.expenses)
        L.costs += n(s.expenses)
      }
      if (s.kind === 'clt') L.fgts += gross * 0.08
    })

    for (const s of active) {
      if (!isEmployment(s) && s.kind !== 'bolsa') continue
      led(s).gross += n(s.benefits)
      led(s).costs += n(s.otherDiscounts)
    }

    // Carnê-leão: uma conta só para tudo que veio de pessoa física no mês.
    if (pf.length > 0) {
      const gross = sum(pf.map((p) => p.gross))
      const deductions =
        sum(pf.map((p) => p.inss + n(p.s.expenses))) + (pf.some((p) => p.s.dependentsHere) ? payrollDeductions : 0)
      const tax = monthlyIncomeTax(gross, deductions, y)
      for (const p of pf) led(p.s).incomeTax += tax * ratio(p.gross, gross)
    }

    if (revenue > 0) {
      const tax = companyTaxFor(revenue)
      const employer = company.regime === 'presumido' ? proLabore * 0.2 : 0
      const costs = n(company.accountant) + n(company.otherCosts)
      const profit = revenue - tax - employer - costs - proLabore
      if (profit < -0.005) co.negative = true
      const dividends = Math.max(0, profit)
      const dividendTax = dividends > y.dividendThreshold ? dividends * y.dividendRate : 0
      co.tax += tax
      co.employerInss += employer
      co.proLabore += proLabore
      co.proLaboreInss += companyInss
      co.proLaboreIrrf += companyIrrf
      co.dividends += dividends
      co.dividendTax += dividendTax
      for (const s of pjActive) {
        const part = ratio(contractGross(s), revenue)
        const L = led(s)
        L.gross += contractGross(s)
        L.companyTax += tax * part
        L.costs += (employer + costs) * part
        L.taxable += proLabore * part
        L.inss += companyInss * part
        L.deductibleInss += companyInss * part
        L.incomeTax += companyIrrf * part
        L.dividendTax += dividendTax * part
      }
    }
  }

  /* ---------- 13º: conta separada e definitiva ---------- */

  const with13 = sources.filter((s) => isEmployment(s) && s.thirteenth && activeMonths(s) > 0)
  if (with13.length > 0) {
    const gross13 = with13.map((s) => (grossOf(s) * activeMonths(s)) / 12)
    const entries: InssEntry[] = with13.map((s, i) => ({
      source: s,
      kind: s.kind,
      base: s.kind === 'servidor' ? 0 : gross13[i],
      regular: false,
    }))
    const { paid, excess } = monthInss(entries)
    spreadExcess(entries, paid, excess)
    with13.forEach((s, i) => {
      const L = led(s)
      let inss = paid[i]
      if (s.kind === 'servidor') {
        const base = (contractGross(s) * activeMonths(s)) / 12
        inss = (s.rppsCapped ? Math.min(base, y.inssCeiling) : base) * (n(s.rppsRate) / 100)
      }
      L.gross += gross13[i]
      L.inss += inss
      L.thirteenthTax += monthlyIncomeTax(gross13[i], inss + (s.dependentsHere ? payrollDeductions : 0), y)
      if (s.kind === 'clt') L.fgts += gross13[i] * 0.08
    })
  }

  /* ---------- Declaração: tudo somado ---------- */

  const all = sources.map(led)
  const taxable = sum(all.map((l) => l.taxable))
  const simplifiedDeduction = Math.min(taxable * 0.2, y.annualSimplifiedCap)
  const selfEmployed = sum(all.filter((l) => l.kind === 'pf' || l.kind === 'rpa').map((l) => l.taxable))
  const fullDeduction = Math.min(
    taxable,
    Math.max(0, sum(all.map((l) => l.deductibleInss)) - nonDeductible) +
      Math.min(sum(all.map((l) => l.expenses)), selfEmployed) +
      n(person.dependents) * y.annualDependent +
      n(person.alimony) * 12 +
      n(person.health) +
      Math.min(n(person.education), (1 + n(person.dependents)) * y.educationCap) +
      Math.min(n(person.pgbl), taxable * 0.12),
  )
  const model = fullDeduction > simplifiedDeduction ? 'full' : 'simplified'
  const deductions = Math.max(fullDeduction, simplifiedDeduction)
  const beforeReduction = bracketTax(taxable - deductions, y.annual)
  const tax = beforeReduction - reductionFor(taxable, beforeReduction, y.annualReduction)

  const paid = sum(all.map((l) => l.incomeTax))
  const dividendTax = sum(all.map((l) => l.dividendTax))

  // Tributação mínima (Lei 15.270/2025, art. 16-A): soma também o que é isento.
  // Um contrato PJ entra pelo que chega à pessoa: pró-labore + lucro.
  const personalIncome = sum(all.filter((l) => l.kind !== 'pj').map((l) => l.gross)) + co.proLabore + co.dividends
  let minimumTax = 0
  if (personalIncome > y.minTaxFrom) {
    const rate = Math.min(0.1, (personalIncome - y.minTaxFrom) / (y.minTaxFull - y.minTaxFrom) / 10)
    minimumTax = Math.max(0, rate * personalIncome - tax - sum(all.map((l) => l.thirteenthTax)))
  }
  const balance = paid + dividendTax - tax - minimumTax

  /* ---------- Cada fonte com a sua parte do acerto ---------- */

  const results = sources.map((s): SourceResult => {
    const { deductibleInss: _d, inssExcess: excess, expenses: _e, ...l } = led(s)
    void _d
    void _e
    const cashNet = l.gross - l.inss - l.incomeTax - l.thirteenthTax - l.iss - l.companyTax - l.costs - l.dividendTax
    const personal = l.kind === 'pj' ? (co.proLabore + co.dividends) * ratio(l.gross, ownRevenue) : l.gross
    const adjustment =
      l.incomeTax + l.dividendTax - tax * ratio(l.taxable, taxable) - minimumTax * ratio(personal, personalIncome)
    const realNet = cashNet + adjustment + excess
    const keep = ratio(realNet, l.gross)
    const production = sum(s.items.map(itemGross))
    // No piso garantido, o que passa da produção é pago pelas mesmas unidades.
    const topUp = s.pay === 'guaranteed' && production > 0 ? contractGross(s) / production : 1
    // 13º, férias e adicionais também são pagos por esse trabalho.
    const workedMonths = isEmployment(s) && s.vacation ? l.months - l.months / 12 : l.months
    const spread = ratio(l.gross, grossOf(s) * workedMonths)
    const items = usesItems(s)
      ? s.items
          .filter((it) => itemGross(it) > 0)
          .map((it): ItemResult => {
            const grossPerUnit = (itemGross(it) / n(it.qty)) * topUp
            const netPerUnit = grossPerUnit * spread * keep
            return {
              id: it.id,
              label: it.label,
              grossPerUnit,
              netPerUnit,
              netPerSlide: n(it.slides) > 0 ? netPerUnit / n(it.slides) : null,
            }
          })
      : []
    return { ...l, cashNet, adjustment, realNet, items }
  })

  co.effectiveRate = ratio(co.tax, ownRevenue)

  return {
    sources: results,
    company: hasCompany ? co : null,
    annual: {
      taxable,
      model,
      deductions,
      simplifiedDeduction,
      fullDeduction,
      tax,
      paid,
      minimumTax,
      dividendTax,
      balance,
    },
    inssExcess: sum(all.map((l) => l.inssExcess)),
    gross: sum(all.map((l) => l.gross)),
    cashNet: sum(results.map((r) => r.cashNet)),
    realNet: sum(results.map((r) => r.realNet)),
    inss: sum(all.map((l) => l.inss)),
    fgts: sum(all.map((l) => l.fgts)),
    slides: sum(all.map((l) => l.slides)),
  }
}

/** Simples: o pró-labore que leva a empresa ao Anexo III, e quanto isso rende por ano. */
export function fatorRSuggestion(state: EarningsState, current: EarningsResult): { proLabore: number; gain: number } | null {
  const co = current.company
  if (!co || state.company.regime !== 'simples' || co.annex !== 'V') return null
  const proLabore = Math.ceil((co.revenue12 * FATOR_R) / 12 - n(state.company.payroll))
  const next = computeEarnings({ ...state, company: { ...state.company, proLabore } })
  if (next.company?.negative) return null
  return { proLabore, gain: next.realNet - current.realNet }
}
