import examples from '../data/insight-examples.json'
import type {
  CollectPayload,
  InsightBlindSpot,
  InsightQuote,
  InsightTopic,
  Insights,
} from '../types'

const STORAGE_KEY = 'dumb-student-collect-v1'

export type CollectResult = 'server' | 'local'

/* ------------------------------ 种子数据 ------------------------------ */

const SEED_QUOTES: InsightQuote[] = examples.quotes
const SEED_BLINDS: InsightBlindSpot[] = examples.blindSpots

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
  // 始终在本地留一份，保证离线演示也能在「教研洞察」里看到数据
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

/* ------------------------------ 本地聚合 ------------------------------ */

function quoteScore(record: CollectPayload) {
  return (
    (record.rating === 'up' ? 100 : record.rating === 'down' ? -20 : 0) +
    (record.grade === 'S' ? 30 : record.grade === 'A' ? 20 : 10)
  )
}

function buildLocalCorpusPairs(list: CollectPayload[]) {
  const pairs = new Map<string, { instruction: string; output: string }>()
  for (const rec of list) {
    if (!rec.allowCollect) continue
    if (rec.bestQuote) {
      pairs.set(`q:${rec.bestQuote}`, {
        instruction: `用通俗大白话和比喻解释「${rec.topicTitle}」中的关键考点，让完全不懂的学生也能听懂。`,
        output: rec.bestQuote,
      })
    }
    if (rec.won && rec.recap) {
      pairs.set(`r:${rec.recap}`, {
        instruction: `用通俗大白话和比喻解释「${rec.topicTitle}」，并用学生能听懂的方式复述一遍。`,
        output: rec.recap,
      })
    }
  }
  return [...pairs.values()]
}

export function buildLocalInsights(): Insights {
  const list = readLocal()
  const updatedAt = new Date().toISOString()

  if (!list.length) {
    return {
      totals: { games: 0, wins: 0, winRate: 0, quotes: 0, corpus: 0, ratingsUp: 0 },
      blindSpots: SEED_BLINDS,
      quotes: SEED_QUOTES,
      topics: [],
      seeded: true,
      updatedAt,
    }
  }

  const totals = {
    games: list.length,
    wins: 0,
    winRate: 0,
    quotes: 0,
    corpus: buildLocalCorpusPairs(list).length,
    ratingsUp: 0,
  }
  const quoteSet = new Set<string>()
  const blindMap = new Map<string, InsightBlindSpot & { unlocked: number; turnSum: number; stalls: number }>()
  const topicMap = new Map<string, InsightTopic & { score: number }>()

  for (const rec of list) {
    if (rec.won) totals.wins += 1
    if (rec.rating === 'up') totals.ratingsUp += 1

    const topic: InsightTopic & { score: number } =
      topicMap.get(rec.topicId) ?? {
        topicId: rec.topicId,
        topicTitle: rec.topicTitle,
        subject: rec.subject,
        topicKind: rec.topicKind,
        games: 0,
        wins: 0,
        winRate: 0,
        quoteCount: 0,
        topQuote: null,
        score: -1,
      }
    topic.games += 1
    if (rec.won) topic.wins += 1

    const points = rec.points?.length
      ? rec.points
      : (rec.unlockTurns ?? []).map((turn, i) => ({ text: `考点 ${i + 1}`, unlockTurn: turn }))
    for (const point of points) {
      const key = `${rec.topicId}::${point.text}`
      const blind =
        blindMap.get(key) ?? {
          topicId: rec.topicId,
          topicTitle: rec.topicTitle,
          subject: rec.subject,
          pointText: point.text,
          avgTurn: 0,
          stallRate: 0,
          samples: 0,
          unlocked: 0,
          turnSum: 0,
          stalls: 0,
        }
      const turn = Number(point.unlockTurn) || 0
      blind.samples += 1
      if (turn > 0) {
        blind.unlocked += 1
        blind.turnSum += turn
      } else {
        blind.stalls += 1
      }
      blindMap.set(key, blind)
    }

    if (rec.allowCollect && rec.bestQuote) {
      quoteSet.add(rec.bestQuote)
      topic.quoteCount += 1
      const score = quoteScore(rec)
      if (score > topic.score) {
        topic.score = score
        topic.topQuote = {
          topicId: rec.topicId,
          topicTitle: rec.topicTitle,
          subject: rec.subject,
          personaName: rec.personaName,
          grade: rec.grade,
          quote: rec.bestQuote,
        }
      }
    }
    topicMap.set(rec.topicId, topic)
  }

  totals.quotes = quoteSet.size
  totals.winRate = Math.round((totals.wins / totals.games) * 100)

  const blindSpots: InsightBlindSpot[] = [...blindMap.values()]
    .map((b) => ({
      topicId: b.topicId,
      topicTitle: b.topicTitle,
      subject: b.subject,
      pointText: b.pointText,
      avgTurn: b.unlocked ? Math.round((b.turnSum / b.unlocked) * 10) / 10 : 0,
      stallRate: Math.round((b.stalls / b.samples) * 100),
      samples: b.samples,
    }))
    .sort((a, b) => b.stallRate - a.stallRate || b.avgTurn - a.avgTurn)
    .slice(0, 30)

  const quotes: InsightQuote[] = list
    .filter((r) => r.allowCollect && r.bestQuote)
    .sort((a, b) => quoteScore(b) - quoteScore(a))
    .slice(0, 30)
    .map((r) => ({
      topicId: r.topicId,
      topicTitle: r.topicTitle,
      subject: r.subject,
      personaName: r.personaName,
      grade: r.grade,
      quote: r.bestQuote,
    }))

  const topics: InsightTopic[] = [...topicMap.values()]
    .sort((a, b) => b.games - a.games)
    .map((t) => ({
      topicId: t.topicId,
      topicTitle: t.topicTitle,
      subject: t.subject,
      topicKind: t.topicKind,
      games: t.games,
      wins: t.wins,
      winRate: t.games ? Math.round((t.wins / t.games) * 100) : 0,
      quoteCount: t.quoteCount,
      topQuote: t.topQuote,
    }))

  return { totals, blindSpots, quotes, topics, seeded: false, updatedAt }
}

/* ------------------------------ 看板数据 ------------------------------ */

export async function fetchInsights(): Promise<Insights> {
  try {
    const res = await fetch('/api/insights', { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as Insights
      if (data && data.totals && Array.isArray(data.quotes)) return data
    }
  } catch {
    /* 无后端 */
  }
  return buildLocalInsights()
}

/* ------------------------------ 导出语料 ------------------------------ */

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadCorpus(): Promise<CollectResult> {
  const filename = `dumb-student-sft-${new Date().toISOString().slice(0, 10)}.jsonl`

  try {
    const res = await fetch('/api/export-corpus')
    if (res.ok) {
      saveBlob(await res.blob(), filename)
      return 'server'
    }
  } catch {
    /* 无后端 */
  }

  let pairs = buildLocalCorpusPairs(readLocal())
  if (!pairs.length) {
    pairs = SEED_QUOTES.map((seed) => ({
      instruction: `用通俗大白话和比喻解释「${seed.topicTitle}」中的关键考点，让完全不懂的学生也能听懂。`,
      output: seed.quote,
    }))
  }
  const jsonl = pairs.map((pair) => JSON.stringify(pair)).join('\n') + '\n'
  saveBlob(new Blob([jsonl], { type: 'application/x-ndjson;charset=utf-8' }), filename)
  return 'local'
}
