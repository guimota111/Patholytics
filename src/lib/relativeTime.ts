const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['minute', 60],
  ['hour', 60],
  ['day', 24],
  ['week', 7],
  ['month', 4.35],
  ['year', 12],
]

/** "há 2 horas", "ontem", "agora" — no idioma da interface. */
export function relativeTime(timestamp: number, language: string, now = Date.now()): string {
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' })
  let value = (timestamp - now) / 1000
  if (Math.abs(value) < 60) return format.format(0, 'second')
  value /= 60
  for (let i = 0; i < STEPS.length; i++) {
    const [unit] = STEPS[i]
    const next = STEPS[i + 1]
    if (!next || Math.abs(value) < next[1]) return format.format(Math.round(value), unit)
    value /= next[1]
  }
  return format.format(Math.round(value), 'year')
}
