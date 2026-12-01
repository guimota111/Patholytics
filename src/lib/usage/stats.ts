/* ==========================================================================
   usage/stats.ts — as contas da aba de estatísticas, sem React: a partir
   dos documentos mensais, o mapa dia → atividade, as sequências, os totais
   de um período e os rankings. Puro, para dar para testar com tsx.
   ========================================================================== */

import type { Counters, MonthUsage } from '@/services/usage'

export type Period = 'month' | 'year' | 'all'

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** `AAAA-MM-DD` → atividade (aberturas + ações) daquele dia. */
export function dailyActivity(months: MonthUsage[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const m of months) for (const [day, n] of Object.entries(m.days)) map.set(`${m.month}-${day}`, n)
  return map
}

/** Os meses que caem no período, contando a partir de `today`. */
export function monthsIn(months: MonthUsage[], period: Period, today = new Date()): MonthUsage[] {
  if (period === 'all') return months
  if (period === 'month') return months.filter((m) => m.month === monthKey(today))
  const start = monthKey(new Date(today.getFullYear(), today.getMonth() - 11, 1))
  return months.filter((m) => m.month >= start)
}

export function sumCounters(list: Counters[]): Counters {
  const total: Counters = {}
  for (const c of list) for (const [k, n] of Object.entries(c)) total[k] = (total[k] ?? 0) + n
  return total
}

export const ranked = (counters: Counters, limit: number) =>
  Object.entries(counters)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)

export interface Totals {
  activeDays: number
  opens: number
  copies: number
  exports: number
  tools: Counters
  items: Counters
}

export function totals(months: MonthUsage[]): Totals {
  const tools = sumCounters(months.map((m) => m.tools))
  const actions = sumCounters(months.map((m) => m.actions))
  return {
    activeDays: months.reduce((acc, m) => acc + Object.values(m.days).filter((n) => n > 0).length, 0),
    opens: Object.values(tools).reduce((a, b) => a + b, 0),
    copies: actions.copy ?? 0,
    exports: actions.export ?? 0,
    tools,
    items: sumCounters(months.map((m) => m.items)),
  }
}

/**
 * Sequência atual: dias seguidos com atividade terminando hoje — ou ontem,
 * para não zerar de manhã, antes do primeiro uso do dia. E a maior de todas.
 */
export function streaks(daily: Map<string, number>, today = new Date()): { current: number; longest: number } {
  const active = (d: Date) => (daily.get(dayKey(d)) ?? 0) > 0
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!active(cursor)) cursor.setDate(cursor.getDate() - 1)
  let current = 0
  while (active(cursor)) {
    current += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  const days = [...daily.entries()].filter(([, n]) => n > 0).map(([k]) => k).sort()
  let longest = 0
  let run = 0
  let previous: Date | null = null
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    const gap: number = previous ? Math.round((date.getTime() - previous.getTime()) / 86_400_000) : 0
    run = gap === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = date
  }
  return { current, longest: Math.max(longest, current) }
}

export interface HeatCell {
  key: string
  date: Date
  value: number
  /** 0 (nada) a 4 (o dia mais intenso do ano). */
  level: 0 | 1 | 2 | 3 | 4
  /** Depois de hoje: célula vazia, só para completar a semana. */
  future: boolean
}

/**
 * Calendário estilo GitHub: colunas são semanas (domingo em cima), as 53
 * últimas, terminando na semana de hoje. O nível é relativo ao dia mais
 * movimentado do período, em quartos.
 */
export function heatmap(daily: Map<string, number>, today = new Date(), weeks = 53): HeatCell[][] {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const start = new Date(end)
  start.setDate(start.getDate() - end.getDay() - (weeks - 1) * 7)

  let max = 0
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) max = Math.max(max, daily.get(dayKey(d)) ?? 0)

  const columns: HeatCell[][] = []
  const cursor = new Date(start)
  for (let w = 0; w < weeks; w++) {
    const column: HeatCell[] = []
    for (let i = 0; i < 7; i++) {
      const date = new Date(cursor)
      const key = dayKey(date)
      const value = daily.get(key) ?? 0
      const ratio = max ? value / max : 0
      const level = value === 0 ? 0 : ratio <= 0.25 ? 1 : ratio <= 0.5 ? 2 : ratio <= 0.75 ? 3 : 4
      column.push({ key, date, value, level, future: date > end })
      cursor.setDate(cursor.getDate() + 1)
    }
    columns.push(column)
  }
  return columns
}
