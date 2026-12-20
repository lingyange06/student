import { personaMap } from '../data/personas'
import type { GameState, Report } from '../types'
import { buildReport } from './engine'

const STORAGE_KEY = 'dumb-student-reports-v1'

export function makeReport(state: GameState, homeworkCaught = false): Report {
  const { grade, blindSpots } = buildReport(state)
  return {
    id: `r-${Date.now()}`,
    personaName: state.seats ? state.seats.map(s => personaMap[s.personaId].name).join(' × ') : personaMap[state.personaId].name,
    topicTitle: state.topic.title,
    grade,
    turns: state.turns,
    patienceLeft: state.patience,
    bestQuote: state.bestQuote,
    blindSpots,
    recap: state.recap,
    homeworkCaught,
    date: new Date().toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
  }
}

export function loadReports(): Report[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Report[]) : []
  } catch {
    return []
  }
}

export function saveReport(report: Report): boolean {
  try {
    const list = loadReports()
    localStorage.setItem(STORAGE_KEY, JSON.stringify([report, ...list.filter(item => item.id !== report.id)].slice(0, 20)))
    return true
  } catch {
    return false
  }
}
