import assignments from '../data/daily.json'
import { personaMap } from '../data/personas'
import type { GameState, HomeworkQuiz, PersonaId, SessionConfig } from '../types'

export interface Assignment {
  topic: string
  student: string
  title: string
  opening: string
  date: string
  limit: number
}

export function localAssignment(now = Date.now()): Assignment {
  const day = new Date(now + 8 * 3600_000)
  return { ...assignments[Math.floor(day.getTime() / 86400_000) % assignments.length], date: day.toISOString().slice(0, 10), limit: 6 }
}

export interface LessonBookmark {
  id: string
  session: SessionConfig
  game: GameState
  draft: string
  homework?: HomeworkQuiz | null
}

const singleKey = 'student-classroom-bookmark-v1'
const pairKey = 'student-classroom-pair-bookmark-v1'

function parseBookmark(raw: string | null): LessonBookmark | null {
  try {
    const b = JSON.parse(raw || 'null') as LessonBookmark | null
    if (!b || !b.id || !b.session || !b.game || !Object.prototype.hasOwnProperty.call(personaMap, b.session.personaId as PersonaId)) return null
    const g = b.game
    if (!['playing','won'].includes(g.status) || g.personaId !== b.session.personaId || !Array.isArray(g.messages) ||
        !g.topic || g.topic.points?.length !== 3 || g.pointMastery?.length !== 3 || !g.toolsUsed || !Array.isArray(g.unlocked) ||
        !Array.isArray(g.unlockTurns) || typeof b.draft !== 'string') return null
    return b
  } catch { return null }
}

function readSlot(key: string): LessonBookmark | null {
  try { return parseBookmark(localStorage.getItem(key)) }
  catch { return null }
}

export function deleteBookmark(bookmark: LessonBookmark): 'deleted' | 'changed' | 'error' {
  try {
    // An older pair lesson may still occupy the original single slot.
    const pair = Boolean(bookmark.session.mix)
    let deleted = false
    for (const key of pair ? [singleKey, pairKey] : [singleKey]) {
      const current = parseBookmark(localStorage.getItem(key))
      if (current?.id !== bookmark.id || Boolean(current.session.mix) !== pair) continue
      localStorage.removeItem(key)
      deleted = true
    }
    return deleted ? 'deleted' : 'changed'
  } catch { return 'error' }
}

export function readBookmarks(): LessonBookmark[] {
  const old = readSlot(singleKey)
  const pair = readSlot(pairKey) ?? (old?.session.mix ? old : null)
  return [old?.session.mix ? null : old, pair].filter((b): b is LessonBookmark => b !== null)
}

export function writeBookmark(value: LessonBookmark | null, pair: boolean) {
  try {
    // Older releases stored both lesson types in singleKey. Copy a legacy pair before reusing its slot.
    const legacy = readSlot(singleKey)
    if (legacy?.session.mix) {
      if (!localStorage.getItem(pairKey)) localStorage.setItem(pairKey, JSON.stringify(legacy))
      localStorage.removeItem(singleKey)
    }
    const key = pair ? pairKey : singleKey
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
    return true
  } catch { return false }
}
