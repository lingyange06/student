import { readFileSync } from 'node:fs'

const assignments = JSON.parse(readFileSync(new URL('../src/data/daily.json', import.meta.url), 'utf8'))

export function dailyLesson(now = new Date()) {
  const schoolDay = new Date(now.getTime() + 8 * 3600_000)
  const day = Math.floor(schoolDay.getTime() / 86400_000)
  return { ...assignments[day % assignments.length], date: schoolDay.toISOString().slice(0, 10), limit: 6 }
}
