import type { CollectPayload } from '../types'

const STORAGE_KEY = 'dumb-student-collect-v1'

export type CollectResult = 'server' | 'local'

/* ------------------------------ 本地存储 ------------------------------ */

function readLocal(): CollectPayload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return (parsed as CollectPayload[]).filter((r) => r && typeof r.id === 'string')
  } catch {
    return []
  }
}

function writeLocal(list: CollectPayload[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    /* 浏览器禁用 localStorage 时静默降级 */
  }
}

/* ------------------------------ 上报 ------------------------------ */

export async function postCollect(payload: CollectPayload): Promise<CollectResult> {
  // 始终在本地留一份，保证离线时战报不丢失
  const list = readLocal().filter((r) => r.id !== payload.id)
  writeLocal([{ ...payload, savedAt: new Date().toISOString() }, ...list].slice(0, 200))

  try {
    const res = await fetch('/api/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok && (await res.json()).persisted !== false) return 'server'
  } catch {
    /* 无后端时静默降级到 localStorage */
  }
  return 'local'
}
