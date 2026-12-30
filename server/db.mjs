import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * SQLite 数据库（Node 内置 node:sqlite，零第三方依赖）。
 * 每节课结束的战报收录到 lessons 表；旧版 records.jsonl 首次启动时自动迁移进来。
 */
export function openDatabase(dataDir) {
  mkdirSync(dataDir, { recursive: true })
  const file = join(dataDir, 'student.db')
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL,
      topic_title TEXT NOT NULL,
      subject TEXT NOT NULL,
      topic_kind TEXT NOT NULL,
      persona_id TEXT NOT NULL DEFAULT '',
      persona_name TEXT NOT NULL DEFAULT '',
      won INTEGER NOT NULL DEFAULT 0,
      turns INTEGER NOT NULL DEFAULT 0,
      unlock_turns TEXT NOT NULL DEFAULT '[]',
      points TEXT NOT NULL DEFAULT '[]',
      used_tool INTEGER NOT NULL DEFAULT 0,
      best_quote TEXT NOT NULL DEFAULT '',
      recap TEXT NOT NULL DEFAULT '',
      grade TEXT NOT NULL DEFAULT 'B',
      rating TEXT,
      allow_collect INTEGER NOT NULL DEFAULT 1,
      collected_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lessons_topic ON lessons(topic_id);
    CREATE INDEX IF NOT EXISTS idx_lessons_collected ON lessons(collected_at);
  `)

  const upsert = db.prepare(`
    INSERT INTO lessons (id, topic_id, topic_title, subject, topic_kind, persona_id, persona_name,
      won, turns, unlock_turns, points, used_tool, best_quote, recap, grade, rating, allow_collect, collected_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      topic_id = excluded.topic_id, topic_title = excluded.topic_title, subject = excluded.subject,
      topic_kind = excluded.topic_kind, persona_id = excluded.persona_id, persona_name = excluded.persona_name,
      won = excluded.won, turns = excluded.turns, unlock_turns = excluded.unlock_turns,
      points = excluded.points, used_tool = excluded.used_tool, best_quote = excluded.best_quote,
      recap = excluded.recap, grade = excluded.grade, rating = excluded.rating,
      allow_collect = excluded.allow_collect, collected_at = excluded.collected_at
  `)

  function saveLesson(record) {
    upsert.run(
      record.id, record.topicId, record.topicTitle, record.subject, record.topicKind,
      record.personaId || '', record.personaName || '', record.won ? 1 : 0, record.turns,
      JSON.stringify(record.unlockTurns || []), JSON.stringify(record.points || []),
      record.usedTool ? 1 : 0, record.bestQuote || '', record.recap || '', record.grade,
      record.rating || null, record.allowCollect ? 1 : 0, record.collectedAt,
    )
  }

  // 旧版 JSONL 数据迁移：只在表为空且旧文件存在时执行一次
  const legacy = join(dataDir, 'records.jsonl')
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM lessons').get()
  if (n === 0 && existsSync(legacy)) {
    let migrated = 0
    for (const line of readFileSync(legacy, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue
      try {
        const rec = JSON.parse(line)
        if (rec && typeof rec.id === 'string') {
          saveLesson({ collectedAt: new Date().toISOString(), ...rec })
          migrated += 1
        }
      } catch { /* 跳过损坏的行 */ }
    }
    if (migrated) console.log(`[db] 已从 records.jsonl 迁移 ${migrated} 条课堂记录到 SQLite`)
  }

  function stats() {
    const total = db.prepare('SELECT COUNT(*) AS n FROM lessons').get().n
    const wins = db.prepare('SELECT COUNT(*) AS n FROM lessons WHERE won = 1').get().n
    const avg = db.prepare('SELECT AVG(turns) AS a FROM lessons WHERE won = 1').get().a
    const byTopic = db.prepare(`
      SELECT topic_title AS title, COUNT(*) AS games, SUM(won) AS wins
      FROM lessons GROUP BY topic_id, topic_title ORDER BY games DESC LIMIT 10
    `).all().map(row => ({ title: row.title, games: row.games, wins: row.wins || 0 }))
    return {
      engine: 'SQLite',
      lessons: total,
      wins,
      winRate: total ? Math.round((wins / total) * 100) : 0,
      avgTurnsToWin: avg ? Math.round(avg * 10) / 10 : null,
      byTopic,
    }
  }

  return { file, saveLesson, stats, close: () => db.close() }
}
