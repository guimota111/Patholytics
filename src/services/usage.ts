/* ==========================================================================
   services/usage.ts — o que vai para o Firestore: um documento por mês em
   `users/{uid}/usage/{AAAA-MM}` com contadores, e as preferências da home
   (os fixados) em `users/{uid}/prefs/home`.

   Só identificadores e contagens. Nada do caso (texto de laudo, medidas,
   achados) passa por aqui: o maior detalhe guardado é "abriu o Estadiador de
   pulmão 12 vezes em novembro".

   Carregado sob demanda pela loja de uso, para o SDK do Firestore não pesar
   em quem ainda não entrou.
   ========================================================================== */

import { collection, doc, getDoc, getDocs, increment, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '@/lib/firestore'

export type Counters = Record<string, number>

export interface MonthDelta {
  days: Counters
  tools: Counters
  items: Counters
  actions: Counters
}

export interface MonthUsage extends MonthDelta {
  /** `AAAA-MM`, o id do documento. */
  month: string
}

export interface StoredPin {
  path: string
  at: number
}

const asIncrements = (counters: Counters) =>
  Object.fromEntries(Object.entries(counters).map(([key, value]) => [key, increment(value)]))

/** Soma o que se acumulou desde o último envio. Uma escrita por mês tocado. */
export async function addUsage(uid: string, month: string, delta: MonthDelta): Promise<void> {
  await setDoc(
    doc(db, 'users', uid, 'usage', month),
    {
      days: asIncrements(delta.days),
      tools: asIncrements(delta.tools),
      items: asIncrements(delta.items),
      actions: asIncrements(delta.actions),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

const counters = (value: unknown): Counters => {
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, n]) => typeof n === 'number')) as Counters
}

/** Todos os meses registrados — um documento por mês, então é pouca coisa. */
export async function loadUsage(uid: string): Promise<MonthUsage[]> {
  const snapshot = await getDocs(collection(db, 'users', uid, 'usage'))
  return snapshot.docs
    .map((d) => {
      const data = d.data()
      return {
        month: d.id,
        days: counters(data.days),
        tools: counters(data.tools),
        items: counters(data.items),
        actions: counters(data.actions),
      }
    })
    .sort((a, b) => a.month.localeCompare(b.month))
}

export async function loadPins(uid: string): Promise<StoredPin[] | null> {
  const snapshot = await getDoc(doc(db, 'users', uid, 'prefs', 'home'))
  if (!snapshot.exists()) return null
  const pins = snapshot.data().pins
  if (!Array.isArray(pins)) return []
  return pins.filter((p): p is StoredPin => typeof p?.path === 'string' && typeof p?.at === 'number')
}

export async function savePins(uid: string, pins: StoredPin[]): Promise<void> {
  await setDoc(doc(db, 'users', uid, 'prefs', 'home'), { pins, updatedAt: serverTimestamp() })
}
