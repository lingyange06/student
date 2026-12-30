import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dailyLesson } from '../server/daily.mjs'
import { teachbackPrompt } from '../server/teachback.mjs'

test('dailyLesson 返回带日期与轮次上限的每日课题', () => {
  const lesson = dailyLesson(new Date('2026-12-20T12:00:00Z'))
  assert.equal(lesson.limit, 6)
  assert.match(lesson.date, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(lesson.title)
})

test('dailyLesson 同一天结果稳定', () => {
  const a = dailyLesson(new Date('2026-12-20T01:00:00Z'))
  const b = dailyLesson(new Date('2026-12-20T10:00:00Z'))
  assert.equal(a.topic, b.topic)
})

test('teachbackPrompt 拒绝不合法的抽问请求', () => {
  assert.equal(teachbackPrompt(null), null)
  assert.equal(teachbackPrompt({ title: '分数', points: [] }), null)
  assert.equal(teachbackPrompt({ title: '', points: [{text:'a',mastery:1},{text:'b',mastery:2},{text:'c',mastery:3}] }), null)
})

test('teachbackPrompt 按掌握度标记 learned / partial', () => {
  const out = teachbackPrompt({ title: '分数', student: '阿呆', points: [
    { text: '分子', mastery: 80 }, { text: '分母', mastery: 10 }, { text: '通分', mastery: 0 }] })
  const data = JSON.parse(out.messages[1].content)
  assert.deepEqual(data.points.map(p => [p.learned, p.partial]),
    [[true, false], [false, true], [false, false]])
})

import { readFileSync } from 'node:fs'

test('每日课题数据完整且字段齐全', () => {
  const daily = JSON.parse(readFileSync(new URL('../src/data/daily.json', import.meta.url), 'utf8'))
  assert.ok(Array.isArray(daily) && daily.length >= 7)
  for (const item of daily) {
    assert.ok(item.topic && item.title && item.opening, JSON.stringify(item))
  }
})


test('teachbackPrompt 截断过长输入且只保留最近例子', () => {
  const out = teachbackPrompt({ title: 'x'.repeat(200), student: 'y'.repeat(50),
    points: [{text:'a'.repeat(300),mastery:25},{text:'b',mastery:24},{text:'c',mastery:100}],
    examples: ['1','2','3','4'] })
  const data = JSON.parse(out.messages[1].content)
  assert.equal(data.subject.length, 80)
  assert.equal(data.student.length, 20)
  assert.equal(data.points[0].idea.length, 180)
  assert.equal(data.points[0].learned, true)
  assert.equal(data.points[1].partial, true)
  assert.deepEqual(data.examples, ['2','3','4'])
})

test('dailyLesson 按北京时间划分日期', () => {
  // UTC 16:30 = 北京时间次日 00:30，应已切换到新一天
  const lesson = dailyLesson(new Date('2026-12-20T16:30:00Z'))
  assert.equal(lesson.date, '2026-12-21')
})

test('每日课题标题不重复（topic 可在一周内复现）', () => {
  const daily = JSON.parse(readFileSync(new URL('../src/data/daily.json', import.meta.url), 'utf8'))
  const titles = daily.map((d) => d.title)
  assert.equal(new Set(titles).size, titles.length)
})

test('SQLite 数据库：入库、统计与旧 JSONL 迁移', async () => {
  const { openDatabase } = await import('../server/db.mjs')
  const { mkdtempSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'student-db-'))
  writeFileSync(join(dir, 'records.jsonl'), JSON.stringify({
    id: 'old-1', topicId: 'make-ten', topicTitle: '凑十法', subject: '一年级数学',
    topicKind: 'preset', personaName: '阿呆', won: true, turns: 4, grade: 'A',
  }) + '\n')
  const db = openDatabase(dir)
  assert.equal(db.stats().lessons, 1)
  db.saveLesson({
    id: 'new-1', topicId: 'compare-two-digits', topicTitle: '比较两位数', subject: '一年级数学',
    topicKind: 'preset', personaName: '阿杠', won: false, turns: 6, grade: 'B',
    collectedAt: new Date().toISOString(),
  })
  const stats = db.stats()
  assert.equal(stats.engine, 'SQLite')
  assert.equal(stats.lessons, 2)
  assert.equal(stats.wins, 1)
  assert.equal(stats.winRate, 50)
  db.close()
})
