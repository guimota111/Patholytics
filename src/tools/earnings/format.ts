const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlRound = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

/** Valores são sempre em reais, com a grafia brasileira nos dois idiomas. */
export const money = (v: number): string => brl.format(Math.abs(v) < 0.005 ? 0 : v)
export const moneyRound = (v: number): string => brlRound.format(Math.abs(v) < 0.5 ? 0 : v)
export const percent = (v: number): string => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
