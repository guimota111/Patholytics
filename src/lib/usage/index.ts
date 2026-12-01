import { useSyncExternalStore } from 'react'
import { getSnapshot, subscribe } from './store'

export { canonicalPath, isToolPath, toolForPath, pathFromUsageKey } from './paths'
export { recordAction, recordVisit, togglePin, forgetRecent, setUser as setUsageUser, flush as flushUsage, type Recent, type UsageAction } from './store'

/** Recentes e fixados da pessoa logada, reativos. */
export function useUsage() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return {
    recents: snapshot.recents,
    pins: snapshot.pins,
    isPinned: (path: string) => snapshot.pins.some((p) => p.path === path),
  }
}
