/* ==========================================================================
   usage/store.ts — a memória de uso da pessoa logada.

   - Recentes: as últimas telas de ferramenta abertas, só neste aparelho
     (localStorage). "Continuar de onde parou" é, por natureza, do aparelho.
   - Fixados: as telas marcadas com estrela. Ficam no localStorage para
     aparecer na hora e são espelhados em `users/{uid}/prefs/home`, para
     acompanhar a pessoa em outro computador.
   - Contadores: aberturas de tela (no máximo uma por tela a cada 30 min),
     textos copiados e imagens exportadas. Acumulam em memória e vão ao
     Firestore em lote, alguns segundos depois ou quando a aba é escondida.

   Nada aqui guarda conteúdo de caso: só caminhos e contagens.
   ========================================================================== */

import type { MonthDelta, StoredPin } from '@/services/usage'
import { isToolPath, toolForPath, usageKey } from './paths'

export interface Recent {
  path: string
  at: number
}

export type UsageAction = 'copy' | 'export'

interface Snapshot {
  uid: string | null
  recents: Recent[]
  pins: StoredPin[]
}

const MAX_RECENTS = 12
const MAX_PINS = 24
/** Reabrir a mesma tela dentro desta janela não conta de novo. */
const REVISIT_WINDOW = 30 * 60 * 1000
const FLUSH_DELAY = 5000

const service = () => import('@/services/usage')

const recentsKey = (uid: string) => `patholytics.recents.v1:${uid}`
const pinsKey = (uid: string) => `patholytics.pins.v1:${uid}`

function readList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function writeList(key: string, list: unknown[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // Sem armazenamento (aba anônima, cota cheia): vale só para esta sessão.
  }
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Mês e dia no fuso de quem usa: um plantão das 23 h conta no dia certo. */
function localStamp(date = new Date()) {
  return { month: `${date.getFullYear()}-${pad(date.getMonth() + 1)}`, day: pad(date.getDate()) }
}

const emptyDelta = (): MonthDelta => ({ days: {}, tools: {}, items: {}, actions: {} })
const bump = (counters: Record<string, number>, key: string) => {
  counters[key] = (counters[key] ?? 0) + 1
}

let snapshot: Snapshot = { uid: null, recents: [], pins: [] }
const listeners = new Set<() => void>()
const lastCounted = new Map<string, number>()
let pending = new Map<string, MonthDelta>()
let flushTimer: ReturnType<typeof setTimeout> | null = null
let currentPath: string | null = null
let warned = false

function emit(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next }
  for (const listener of listeners) listener()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const getSnapshot = () => snapshot

function report(error: unknown) {
  // Estatística nunca vale um erro na tela; avisa uma vez no console.
  if (warned) return
  warned = true
  console.warn('Usage tracking unavailable', error)
}

/** Troca de conta (ou saída): recarrega recentes e fixados do dono certo. */
export function setUser(uid: string | null) {
  if (uid === snapshot.uid) return
  void flush()
  lastCounted.clear()
  if (!uid) {
    emit({ uid: null, recents: [], pins: [] })
    return
  }
  emit({ uid, recents: readList<Recent>(recentsKey(uid)), pins: readList<StoredPin>(pinsKey(uid)) })

  service()
    .then(({ loadPins, savePins }) =>
      loadPins(uid).then((remote) => {
        if (snapshot.uid !== uid) return
        if (remote === null) {
          // Primeira vez com sincronização: sobe o que este aparelho já tinha.
          if (snapshot.pins.length) return savePins(uid, snapshot.pins)
          return
        }
        writeList(pinsKey(uid), remote)
        emit({ pins: remote })
      }),
    )
    .catch(report)
}

function queue(update: (delta: MonthDelta, day: string) => void) {
  if (!snapshot.uid) return
  const { month, day } = localStamp()
  const delta = pending.get(month) ?? emptyDelta()
  update(delta, day)
  pending.set(month, delta)
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = setTimeout(() => void flush(), FLUSH_DELAY)
}

export async function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  const uid = snapshot.uid
  if (!uid || pending.size === 0) return
  const batch = pending
  pending = new Map()
  try {
    const { addUsage } = await service()
    await Promise.all([...batch].map(([month, delta]) => addUsage(uid, month, delta)))
  } catch (error) {
    report(error)
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
  })
}

/** Chamado pelo layout a cada troca de tela. */
export function recordVisit(path: string) {
  currentPath = path
  const uid = snapshot.uid
  if (!uid || !isToolPath(path)) return

  const now = Date.now()
  const recents = [{ path, at: now }, ...snapshot.recents.filter((r) => r.path !== path)].slice(0, MAX_RECENTS)
  writeList(recentsKey(uid), recents)
  emit({ recents })

  const last = lastCounted.get(path)
  if (last && now - last < REVISIT_WINDOW) return
  lastCounted.set(path, now)

  const tool = toolForPath(path)
  queue((delta, day) => {
    bump(delta.days, day)
    if (tool) bump(delta.tools, tool.id)
    // A página de entrada da ferramenta já está em `tools`; `items` é o que há dentro.
    if (tool && path !== tool.path) bump(delta.items, usageKey(path))
  })
}

/** Copiar um texto (laudo, resumo, tabela) ou exportar uma imagem. */
export function recordAction(action: UsageAction) {
  const tool = currentPath ? toolForPath(currentPath) : null
  queue((delta, day) => {
    bump(delta.actions, action)
    if (tool) bump(delta.actions, `${action}:${tool.id}`)
    // Uma ação também é atividade do dia, mesmo sem trocar de tela.
    bump(delta.days, day)
  })
}

export function isPinned(path: string) {
  return snapshot.pins.some((p) => p.path === path)
}

export function togglePin(path: string) {
  const uid = snapshot.uid
  if (!uid) return
  const pins = isPinned(path)
    ? snapshot.pins.filter((p) => p.path !== path)
    : [{ path, at: Date.now() }, ...snapshot.pins].slice(0, MAX_PINS)
  writeList(pinsKey(uid), pins)
  emit({ pins })
  service()
    .then(({ savePins }) => savePins(uid, pins))
    .catch(report)
}

export function forgetRecent(path: string) {
  const uid = snapshot.uid
  if (!uid) return
  const recents = snapshot.recents.filter((r) => r.path !== path)
  writeList(recentsKey(uid), recents)
  emit({ recents })
}
