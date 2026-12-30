import mysql from 'mysql2/promise'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * MySQL 数据库：每节课结束的战报收录到 lessons 表。
 * 连接信息全部来自环境变量（MYSQL_HOST / MYSQL_PORT / MYSQL_USER / MYSQL_PASSWORD / MYSQL_DATABASE），
 * 密码只存在服务器 .env，不进代码仓库。旧版 records.jsonl 首次启动时自动迁移。
 */
export async function openDatabase(dataDir) {
  // 本地开发没配 MySQL 时降级为内存统计，课堂照常跑；服务器上配了密码走真库
  if (!process.env.MYSQL_PASSWORD) {
    console.warn('[db] 未配置 MYSQL_PASSWORD，本地模式：战报只记内存，不入库')
    const memory = []
    return {
      saveLesson: async record => { memory.push(record) },
      stats: async () => ({
        engine: 'MySQL（本地未连接）', lessons: memory.length,
        wins: memory.filter(r => r.won).length,
        winRate: memory.length ? Math.round(memory.filter(r => r.won).length / memory.length * 100) : 0,
        avgTurnsToWin: null, byTopic: [],
      }),
      close: async () => {},
    }
  }
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'student',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'student',
    waitForConnections: true,
    connectionLimit: 5,
    charset: 'utf8mb4',
    // Docker 内网连接，允许取回 RSA 公钥完成 caching_sha2_password 认证
    allowPublicKeyRetrieval: true,
  })

  // MySQL 容器冷启动需要几秒，连接失败就重试，最多等约 60 秒
  let lastError
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      await pool.query('SELECT 1')
      lastError = null
      break
    } catch (error) {
      lastError = error
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
  }
  if (lastError) throw lastError

  await pool.query(`
    CREATE TABLE IF NOT EXISTS lessons (
      id VARCHAR(64) PRIMARY KEY,
      topic_id VARCHAR(80) NOT NULL,
      topic_title VARCHAR(80) NOT NULL,
      subject VARCHAR(40) NOT NULL,
      topic_kind VARCHAR(16) NOT NULL,
      persona_id VARCHAR(24) NOT NULL DEFAULT '',
      persona_name VARCHAR(24) NOT NULL DEFAULT '',
      won TINYINT(1) NOT NULL DEFAULT 0,
      turns INT NOT NULL DEFAULT 0,
      unlock_turns JSON NOT NULL,
      points JSON NOT NULL,
      used_tool TINYINT(1) NOT NULL DEFAULT 0,
      best_quote VARCHAR(400) NOT NULL DEFAULT '',
      recap VARCHAR(600) NOT NULL DEFAULT '',
      grade VARCHAR(4) NOT NULL DEFAULT 'B',
      rating VARCHAR(8) NULL,
      allow_collect TINYINT(1) NOT NULL DEFAULT 1,
      collected_at DATETIME NOT NULL,
      INDEX idx_lessons_topic (topic_id),
      INDEX idx_lessons_collected (collected_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)

  async function saveLesson(record) {
    await pool.query(`
      INSERT INTO lessons (id, topic_id, topic_title, subject, topic_kind, persona_id, persona_name,
        won, turns, unlock_turns, points, used_tool, best_quote, recap, grade, rating, allow_collect, collected_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        topic_id = VALUES(topic_id), topic_title = VALUES(topic_title), subject = VALUES(subject),
        topic_kind = VALUES(topic_kind), persona_id = VALUES(persona_id), persona_name = VALUES(persona_name),
        won = VALUES(won), turns = VALUES(turns), unlock_turns = VALUES(unlock_turns),
        points = VALUES(points), used_tool = VALUES(used_tool), best_quote = VALUES(best_quote),
        recap = VALUES(recap), grade = VALUES(grade), rating = VALUES(rating),
        allow_collect = VALUES(allow_collect), collected_at = VALUES(collected_at)
    `, [
      record.id, record.topicId, record.topicTitle, record.subject, record.topicKind,
      record.personaId || '', record.personaName || '', record.won ? 1 : 0, record.turns,
      JSON.stringify(record.unlockTurns || []), JSON.stringify(record.points || []),
      record.usedTool ? 1 : 0, record.bestQuote || '', record.recap || '', record.grade,
      record.rating || null, record.allowCollect ? 1 : 0,
      new Date(record.collectedAt || Date.now()).toISOString().slice(0, 19).replace('T', ' '),
    ])
  }

  // 旧版 JSONL 数据迁移：只在表为空且旧文件存在时执行一次
  const legacy = join(dataDir, 'records.jsonl')
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM lessons')
  if (n === 0 && existsSync(legacy)) {
    let migrated = 0
    for (const line of readFileSync(legacy, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue
      try {
        const rec = JSON.parse(line)
        if (rec && typeof rec.id === 'string') {
          await saveLesson({ collectedAt: new Date().toISOString(), ...rec })
          migrated += 1
        }
      } catch { /* 跳过损坏的行 */ }
    }
    if (migrated) console.log(`[db] 已从 records.jsonl 迁移 ${migrated} 条课堂记录到 MySQL`)
  }

  async function stats() {
    const [[row]] = await pool.query(`
      SELECT COUNT(*) AS lessons, COALESCE(SUM(won), 0) AS wins,
             AVG(CASE WHEN won = 1 THEN turns END) AS avg_turns
      FROM lessons
    `)
    const [byTopic] = await pool.query(`
      SELECT topic_title AS title, COUNT(*) AS games, COALESCE(SUM(won), 0) AS wins
      FROM lessons GROUP BY topic_id, topic_title ORDER BY games DESC LIMIT 10
    `)
    const lessons = Number(row.lessons)
    const wins = Number(row.wins)
    return {
      engine: 'MySQL',
      lessons,
      wins,
      winRate: lessons ? Math.round((wins / lessons) * 100) : 0,
      avgTurnsToWin: row.avg_turns ? Math.round(Number(row.avg_turns) * 10) / 10 : null,
      byTopic: byTopic.map(item => ({ title: item.title, games: Number(item.games), wins: Number(item.wins) })),
    }
  }

  return { pool, saveLesson, stats, close: () => pool.end() }
}
