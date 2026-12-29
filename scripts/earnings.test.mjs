/* Testes do motor de "Meus ganhos". Rodar: npm test */
import test from 'node:test'
import assert from 'node:assert/strict'
import { bracketTax, computeEarnings, employeeInss, fatorRSuggestion, monthlyIncomeTax, simplesRate } from '../src/tools/earnings/engine.ts'
import { TAX_2026 } from '../src/tools/earnings/tables.ts'

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`)
let id = 0
const src = (kind, o = {}) => ({
  id: `s${id++}`, name: '', kind, pay: 'fixed', fixed: null, items: [], extraSlides: null, hoursPerWeek: null, start: 1, end: 12,
  extras: null, insalubrity: 0, benefits: null, otherDiscounts: null, thirteenth: false, vacation: false, rppsRate: 14, rppsCapped: false,
  issRate: null, expenses: null, pfInss: 'full', dependentsHere: false, actualInss: null, actualIrrf: null, ...o,
})
const item = (o) => ({ id: `i${id++}`, label: '', qty: 0, value: 0, share: 100, slides: 1, ...o })
const run = (sources, company = {}, person = {}) => computeEarnings(state(sources, company, person))
const state = (sources, company = {}, person = {}) => ({
  sources,
  company: { regime: 'simples', proLabore: 1621, payroll: null, accountant: null, otherCosts: null, revenue12: null, issRate: 3, issFixed: null, hospital: false, customRate: null, dependentsHere: false, ...company },
  person: { dependents: null, alimony: null, health: null, education: null, pgbl: null, inssDeclared: false, ...person },
})

test('INSS do empregado: teto de 2026', () => {
  near(employeeInss(8475.55), 988.09)
  near(employeeInss(50000), 988.09)
  near(employeeInss(1621), 121.58)
})

test('tabelas contínuas entre as faixas', () => {
  for (const table of [TAX_2026.monthly, TAX_2026.annual])
    for (const [upTo] of table.slice(0, -1)) near(bracketTax(upTo, table), bracketTax(upTo + 0.01, table), 0.05)
})

test('IR do mês: exemplos publicados', () => {
  near(monthlyIncomeTax(5000, employeeInss(5000)), 0)
  near(monthlyIncomeTax(6000, 0), 394.54) // Receita Federal, R$ 6.000 com desconto simplificado
  near(monthlyIncomeTax(5800, 638), 304.44) // Contabilizei, RPA de R$ 5.800
  near(monthlyIncomeTax(5500, employeeInss(5500)), 190, 1) // Gazeta do Povo, 13º
  near(monthlyIncomeTax(6000, employeeInss(6000)), 385, 1)
})

test('RPA de R$ 5.800 com ISS de 5% deixa R$ 4.567,56', () => {
  const r = run([src('rpa', { fixed: 5800, issRate: 5 })])
  near(r.cashNet / 12, 4567.56)
})

test('duas fontes de R$ 4.000: nada retido, imposto a pagar na declaração', () => {
  const r = run([src('clt', { fixed: 4000 }), src('clt', { fixed: 4000 })])
  near(r.annual.paid, 0)
  // 96.000 − 17.640 = 78.360 × 27,5% − 10.904,66; acima de 88.200 não há redução
  near(r.annual.tax, 10644.34)
  near(r.annual.balance, -10644.34)
})

test('uma fonte só, sem deduções extras: não há surpresa grande e nunca falta pagar', () => {
  const r = run([src('clt', { fixed: 12000 })])
  assert.ok(r.annual.balance >= -0.5, String(r.annual.balance))
})

test('INSS acima do teto em dois empregos', () => {
  const two = [src('clt', { fixed: 10000 }), src('clt', { fixed: 9000 })]
  near(run(two).inssExcess, 988.09 * 12, 0.1)
  const declared = run(two, {}, { inssDeclared: true })
  near(declared.inssExcess, 0)
  near(declared.inss, 988.09 * 12, 0.1)
})

test('empregado no teto + RPA: os 11% do RPA voltam inteiros', () => {
  const r = run([src('clt', { fixed: 9000 }), src('rpa', { fixed: 5000 })])
  near(r.inssExcess, 550 * 12)
})

test('INSS a recuperar não abate no IR', () => {
  const two = [src('clt', { fixed: 10000 }), src('clt', { fixed: 9000 })]
  const health = { health: 20000 }
  near(run(two, {}, health).annual.fullDeduction, 988.09 * 12 + 20000, 0.1)
  near(run(two, {}, health).annual.tax, run(two, {}, { ...health, inssDeclared: true }).annual.tax, 0.1)
})

test('Simples: alíquota efetiva e fator R', () => {
  near(simplesRate(180000, 'III'), 0.06, 1e-9)
  near(simplesRate(360000, 'III'), 0.086, 1e-9)
  near(simplesRate(360000, 'V'), 0.1675, 1e-9)
  const pj = [src('pj', { fixed: 20000 })]
  const v = run(pj)
  assert.equal(v.company.annex, 'V')
  const iii = run(pj, { proLabore: 5600 })
  assert.equal(iii.company.annex, 'III')
  near(iii.company.tax, 240000 * 0.112 - 9360)
  const s = fatorRSuggestion(state(pj), v)
  assert.equal(s.proLabore, 5600)
  near(s.gain, iii.realNet - v.realNet)
})

test('lucro presumido a 32% com ISS de 3%', () => {
  const r = run([src('pj', { fixed: 20000 })], { regime: 'presumido' })
  near(r.company.tax / 12, 20000 * (0.0365 + 0.048 + 0.0288 + 0.03))
  near(r.company.employerInss / 12, 324.2)
})

test('lucros acima de R$ 50 mil no mês retêm 10%', () => {
  const r = run([src('pj', { fixed: 80000 })], { regime: 'custom', customRate: 10 })
  near(r.company.dividendTax, r.company.dividends * 0.1)
  assert.ok(r.annual.minimumTax > 0)
})

test('ganho por lâmina: bruto × fatia que sobra', () => {
  const r = run([src('pj', { pay: 'production', items: [item({ qty: 1000, value: 20, share: 50, slides: 2 })] })], { regime: 'custom', customRate: 10, proLabore: null })
  const s = r.sources[0]
  near(r.gross, 120000)
  near(s.items[0].grossPerUnit, 10)
  near(s.items[0].netPerUnit, 9)
  near(s.items[0].netPerSlide, 4.5)
  near(s.realNet / s.slides, 4.5)
})

test('por item e por fonte dão o mesmo ganho por lâmina, inclusive com 13º e férias', () => {
  const r = run([src('clt', { pay: 'production', thirteenth: true, vacation: true, items: [item({ qty: 800, value: 15 })] })])
  const s = r.sources[0]
  near(s.items[0].netPerSlide, s.realNet / s.slides, 1e-6)
  near(r.gross, 12000 * (12 + 1 + 1 / 3))
})

test('piso garantido vale quando a produção fica abaixo', () => {
  const low = [item({ qty: 100, value: 10 })]
  near(run([src('rpa', { pay: 'guaranteed', fixed: 8000, items: low })]).gross, 96000)
  near(run([src('rpa', { pay: 'guaranteed', fixed: 500, items: low })]).gross, 12000)
})

test('bolsa de residência: isenta de IR, com 11% de INSS', () => {
  const r = run([src('bolsa', { fixed: 4106.09 })])
  near(r.annual.taxable, 0)
  near(r.realNet, 4106.09 * 12 * 0.89)
})

test('valor do holerite substitui o calculado', () => {
  const r = run([src('clt', { fixed: 10000, actualInss: 900, actualIrrf: 1500 })])
  near(r.annual.paid, 18000)
  near(r.inss, 10800)
})

test('o acerto fecha: soma das fontes = total do ano', () => {
  const r = run(
    [
      src('clt', { fixed: 9000, insalubrity: 20, thirteenth: true, vacation: true, benefits: 800, otherDiscounts: 300, dependentsHere: true }),
      src('servidor', { fixed: 11000, thirteenth: true, vacation: true }),
      src('pj', { pay: 'both', fixed: 5000, items: [item({ qty: 900, value: 18 })], start: 4 }),
      src('pj', { fixed: 60000 }),
      src('rpa', { fixed: 3000, issRate: 5, end: 6 }),
      src('pf', { fixed: 4000, expenses: 700 }),
    ],
    { accountant: 500, proLabore: 3000 },
    { dependents: 2, health: 9000, education: 20000, pgbl: 50000, alimony: 500 },
  )
  near(r.realNet, r.cashNet + r.annual.balance + r.inssExcess, 0.05)
  const co = r.company
  near(co.revenue - co.tax - co.employerInss - 6000 - co.proLabore, co.dividends, 0.05)
  for (const v of [r.realNet, r.cashNet, r.annual.tax]) assert.ok(Number.isFinite(v) && v > 0)
})

test('sem fontes, tudo zero', () => {
  const r = run([])
  assert.deepEqual([r.gross, r.realNet, r.annual.balance, r.inssExcess], [0, 0, 0, 0])
})
