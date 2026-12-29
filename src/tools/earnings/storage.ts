import {
  PAY_MODELS,
  SOURCE_KINDS,
  type Company,
  type EarningsState,
  type Person,
  type ProductionItem,
  type Source,
  type SourceKind,
} from './types'

/* Salário é dado sensível: fica só no navegador, por usuário, e nunca vai
   para o servidor. */

const PREFIX = 'patholytics.earnings.v1'
const keyFor = (uid: string | null) => `${PREFIX}:${uid ?? 'anon'}`

let seq = 0
const newId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`

export const DEFAULT_COMPANY: Company = {
  regime: 'simples',
  proLabore: 1621,
  payroll: null,
  accountant: null,
  otherCosts: null,
  revenue12: null,
  issRate: 3,
  issFixed: null,
  hospital: false,
  customRate: null,
  dependentsHere: false,
}

export const DEFAULT_PERSON: Person = {
  dependents: null,
  alimony: null,
  health: null,
  education: null,
  pgbl: null,
  inssDeclared: false,
}

export const EMPTY_STATE: EarningsState = { sources: [], company: DEFAULT_COMPANY, person: DEFAULT_PERSON }

export const makeItem = (partial: Partial<ProductionItem> = {}): ProductionItem => ({
  id: newId(),
  label: '',
  qty: null,
  value: null,
  share: 100,
  slides: 1,
  ...partial,
})

export function makeSource(kind: SourceKind, partial: Partial<Source> = {}): Source {
  return {
    id: newId(),
    name: '',
    kind,
    pay: kind === 'pj' || kind === 'rpa' || kind === 'pf' ? 'production' : 'fixed',
    fixed: null,
    items: [makeItem()],
    extraSlides: null,
    hoursPerWeek: null,
    start: 1,
    end: 12,
    extras: null,
    insalubrity: 0,
    benefits: null,
    otherDiscounts: null,
    thirteenth: true,
    vacation: true,
    rppsRate: 14,
    rppsCapped: false,
    issRate: null,
    expenses: null,
    pfInss: 'full',
    dependentsHere: false,
    actualInss: null,
    actualIrrf: null,
    ...partial,
  }
}

const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** Fica com o que tem o mesmo tipo do padrão; número ou vazio nos campos numéricos. */
function merge<T extends object>(base: T, raw: unknown): T {
  const src = record(raw)
  const out = { ...base } as Record<string, unknown>
  for (const [k, def] of Object.entries(base)) {
    const v = src[k]
    if (def === null || typeof def === 'number') {
      if (v === null || (typeof v === 'number' && Number.isFinite(v))) out[k] = v
    } else if (typeof v === typeof def && !Array.isArray(def)) out[k] = v
  }
  return out as T
}

function readSource(raw: unknown): Source | null {
  const r = record(raw)
  if (!SOURCE_KINDS.includes(r.kind as SourceKind)) return null
  const s = merge(makeSource(r.kind as SourceKind), raw)
  if (!PAY_MODELS.includes(s.pay)) s.pay = 'fixed'
  if (!['full', 'minimum', 'none'].includes(s.pfInss)) s.pfInss = 'full'
  s.insalubrity = s.insalubrity ?? 0
  const month = (v: number | null, d: number) => (v !== null && v >= 1 && v <= 12 ? Math.round(v) : d)
  s.start = month(s.start, 1)
  s.end = Math.max(s.start, month(s.end, 12))
  s.items = Array.isArray(r.items) ? r.items.map((it) => merge(makeItem(), it)) : s.items
  return s
}

export function loadState(uid: string | null): EarningsState {
  try {
    const raw = record(JSON.parse(localStorage.getItem(keyFor(uid)) ?? '{}'))
    const company = merge(DEFAULT_COMPANY, raw.company)
    if (!['simples', 'presumido', 'custom'].includes(company.regime)) company.regime = 'simples'
    return {
      sources: Array.isArray(raw.sources) ? raw.sources.map(readSource).filter((s) => s !== null) : [],
      company,
      person: merge(DEFAULT_PERSON, raw.person),
    }
  } catch {
    return EMPTY_STATE
  }
}

export function saveState(uid: string | null, state: EarningsState) {
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(state))
  } catch {
    // Navegador sem armazenamento: a conta segue valendo na tela.
  }
}
