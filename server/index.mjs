import { dailyLesson } from './daily.mjs'
import { teachbackPrompt } from './teachback.mjs'
import { createServer } from 'node:http'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
loadEnv(join(root, '.env'))

const DIST = join(root, 'dist')
const DATA_DIR = join(root, 'server', 'data')
const RECORDS_FILE = join(DATA_DIR, 'records.jsonl')
const PORT = Number(process.env.PORT || 5181)
const BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '')
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-flash'

function loadEnv(file) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const match = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/)
    if (!match) continue
    let value = match[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!process.env[match[1]]) process.env[match[1]] = value
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(data))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 65536) { const e = new Error('请求体太大'); e.status = 413; throw e }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/* ------------------------------ 数据持久化 ------------------------------ */

let records = []
let loading = null

async function ensureData() {
  if (!loading) {
    loading = (async () => {
      await mkdir(DATA_DIR, { recursive: true })
      try {
        const raw = await readFile(RECORDS_FILE, 'utf8')
        const map = new Map()
        for (const line of raw.split(/\r?\n/)) {
          if (!line.trim()) continue
          try {
            const rec = JSON.parse(line)
            if (rec && typeof rec.id === 'string') map.set(rec.id, rec)
          } catch {
            /* 跳过损坏的行 */
          }
        }
        records = [...map.values()]
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
        records = []
      }
    })().catch(error => { loading = null; throw error })
  }
  return loading
}

let saveChain = Promise.resolve()

async function persistRecords() {
  const body = records.map((rec) => JSON.stringify(rec)).join('\n')
  const next = body ? `${body}\n` : ''
  const tmp = `${RECORDS_FILE}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    await mkdir(DATA_DIR, { recursive: true })
    // 唯一临时文件 + 原子替换：并发请求不会写坏同一个文件
    await writeFile(tmp, next, 'utf8')
    await rename(tmp, RECORDS_FILE)
    return true
  } catch (error) {
    // 只读目录 / 文件被占用等环境下，持久化失败不能让整个课堂服务挂掉
    console.warn(`[collect] 战报落盘失败，本次跳过持久化：${error?.code || error?.message || error}`)
    try {
      await rm(tmp, { force: true })
    } catch {
      /* 清理失败可忽略 */
    }
    return false
  }
}

/** 串行写入队列：同一时刻只跑一个落盘任务，避免 /api/collect 并发时互相覆盖 */
function saveRecords() {
  const task = saveChain.then(() => persistRecords())
  saveChain = task.catch(() => undefined)
  return task
}

const str = (value, max) => String(value ?? '').trim().slice(0, max)
const num = (value, min, max) => {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

function sanitizeRecord(body) {
  if (!body || typeof body !== 'object') return null
  const allow = body.allowCollect !== false
  const points = Array.isArray(body.points)
    ? body.points.slice(0, 3).map((point) => ({
        text: str(point?.text, 120) || '未命名考点',
        unlockTurn: num(point?.unlockTurn, 0, 99),
      }))
    : []
  const unlockTurns = Array.isArray(body.unlockTurns)
    ? body.unlockTurns.slice(0, 3).map((turn) => num(turn, 0, 99))
    : points.map((point) => point.unlockTurn)

  return {
    id: str(body.id, 64) || `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    topicId: str(body.topicId, 80) || 'unknown',
    topicTitle: str(body.topicTitle, 80) || '未命名课题',
    subject: str(body.subject, 40) || '自定义课题',
    topicKind: body.topicKind === 'custom' ? 'custom' : 'preset',
    personaId: str(body.personaId, 24),
    personaName: str(body.personaName, 24),
    won: body.won === true,
    turns: num(body.turns, 0, 99),
    unlockTurns,
    points,
    usedTool: body.usedTool === true,
    // 未授权匿名收录时，不落库任何金句与复述原文
    bestQuote: allow ? str(body.bestQuote, 400) : '',
    recap: allow ? str(body.recap, 600) : '',
    grade: ['S', 'A', 'B'].includes(body.grade) ? body.grade : 'B',
    rating: body.rating === 'up' || body.rating === 'down' ? body.rating : null,
    allowCollect: allow,
    collectedAt: new Date().toISOString(),
  }
}

async function handleCollect(req, res) {
  let body
  try {
    body = JSON.parse(await readBody(req))
  } catch (error) {
    sendJson(res, error.status || 400, { error: error.status ? error.message : '请求体不是合法 JSON' })
    return
  }

  const record = sanitizeRecord(body)
  if (!record) {
    sendJson(res, 400, { error: '缺少有效的上报数据' })
    return
  }

  await ensureData()
  const index = records.findIndex((item) => item.id === record.id)
  if (index >= 0) records[index] = { ...records[index], ...record }
  else records.push(record)
  if (records.length > 5000) records = records.slice(-5000)
  const persisted = await saveRecords()

  sendJson(res, 200, { ok: true, total: records.length, persisted })
}

/* ------------------------------ 种子 / 聚合 ------------------------------ */

const { quotes: SEED_QUOTES, blindSpots: SEED_BLINDS } = JSON.parse(
  readFileSync(new URL('../src/data/insight-examples.json', import.meta.url), 'utf8'),
)

function quoteScore(record) {
  return (
    (record.rating === 'up' ? 100 : record.rating === 'down' ? -20 : 0) +
    (record.grade === 'S' ? 30 : record.grade === 'A' ? 20 : 10)
  )
}

function buildCorpusPairs() {
  const pairs = new Map()
  for (const record of records) {
    if (record.allowCollect === false) continue
    if (record.bestQuote) {
      pairs.set(`q:${record.bestQuote}`, {
        instruction: `用通俗大白话和比喻解释「${record.topicTitle}」中的关键考点，让完全不懂的学生也能听懂。`,
        output: record.bestQuote,
      })
    }
    if (record.won && record.recap) {
      pairs.set(`r:${record.recap}`, {
        instruction: `用通俗大白话和比喻解释「${record.topicTitle}」，并用学生能听懂的方式复述一遍。`,
        output: record.recap,
      })
    }
  }
  return [...pairs.values()]
}

function buildInsights() {
  const totals = {
    games: records.length,
    wins: 0,
    winRate: 0,
    quotes: 0,
    corpus: 0,
    ratingsUp: 0,
  }

  if (!records.length) {
    return {
      totals,
      blindSpots: SEED_BLINDS,
      quotes: SEED_QUOTES,
      topics: [],
      seeded: true,
      updatedAt: new Date().toISOString(),
    }
  }

  const quoteSet = new Set()
  const blindMap = new Map()
  const topicMap = new Map()

  for (const record of records) {
    if (record.won) totals.wins += 1
    if (record.rating === 'up') totals.ratingsUp += 1

    const topic = topicMap.get(record.topicId) ?? {
      topicId: record.topicId,
      topicTitle: record.topicTitle,
      subject: record.subject,
      topicKind: record.topicKind,
      games: 0,
      wins: 0,
      quoteCount: 0,
      score: -1,
      topQuote: null,
    }
    topic.games += 1
    if (record.won) topic.wins += 1

    const points =
      Array.isArray(record.points) && record.points.length
        ? record.points
        : (record.unlockTurns ?? []).map((turn, index) => ({
            text: `考点 ${index + 1}`,
            unlockTurn: turn,
          }))

    for (const point of points) {
      const text = str(point?.text, 120) || '未命名考点'
      const key = `${record.topicId}::${text}`
      const blind = blindMap.get(key) ?? {
        topicId: record.topicId,
        topicTitle: record.topicTitle,
        subject: record.subject,
        pointText: text,
        samples: 0,
        unlocked: 0,
        turnSum: 0,
        stalls: 0,
      }
      const turn = Number(point?.unlockTurn) || 0
      blind.samples += 1
      if (turn > 0) {
        blind.unlocked += 1
        blind.turnSum += turn
      } else {
        blind.stalls += 1
      }
      blindMap.set(key, blind)
    }

    if (record.allowCollect !== false && record.bestQuote) {
      quoteSet.add(record.bestQuote)
      topic.quoteCount += 1
      const score = quoteScore(record)
      if (score > topic.score) {
        topic.score = score
        topic.topQuote = {
          topicId: record.topicId,
          topicTitle: record.topicTitle,
          subject: record.subject,
          personaName: record.personaName,
          grade: record.grade,
          quote: record.bestQuote,
        }
      }
    }

    topicMap.set(record.topicId, topic)
  }

  totals.quotes = quoteSet.size
  totals.corpus = buildCorpusPairs().length
  totals.winRate = Math.round((totals.wins / totals.games) * 100)

  const blindSpots = [...blindMap.values()]
    .map((blind) => ({
      topicId: blind.topicId,
      topicTitle: blind.topicTitle,
      subject: blind.subject,
      pointText: blind.pointText,
      avgTurn: blind.unlocked ? Math.round((blind.turnSum / blind.unlocked) * 10) / 10 : 0,
      stallRate: Math.round((blind.stalls / blind.samples) * 100),
      samples: blind.samples,
    }))
    .sort((a, b) => b.stallRate - a.stallRate || b.avgTurn - a.avgTurn)
    .slice(0, 30)

  const quotes = records
    .filter((record) => record.allowCollect !== false && record.bestQuote)
    .sort(
      (a, b) =>
        quoteScore(b) - quoteScore(a) ||
        String(b.collectedAt).localeCompare(String(a.collectedAt)),
    )
    .slice(0, 30)
    .map((record) => ({
      topicId: record.topicId,
      topicTitle: record.topicTitle,
      subject: record.subject,
      personaName: record.personaName,
      grade: record.grade,
      quote: record.bestQuote,
    }))

  const topics = [...topicMap.values()]
    .sort((a, b) => b.games - a.games)
    .map((topic) => ({
      topicId: topic.topicId,
      topicTitle: topic.topicTitle,
      subject: topic.subject,
      topicKind: topic.topicKind,
      games: topic.games,
      wins: topic.wins,
      winRate: topic.games ? Math.round((topic.wins / topic.games) * 100) : 0,
      quoteCount: topic.quoteCount,
      topQuote: topic.topQuote,
    }))

  return {
    totals,
    blindSpots,
    quotes,
    topics,
    seeded: false,
    updatedAt: new Date().toISOString(),
  }
}

async function handleInsights(res) {
  await ensureData()
  sendJson(res, 200, buildInsights())
}

async function handleExport(res) {
  await ensureData()
  let pairs = buildCorpusPairs()
  if (!pairs.length) {
    pairs = SEED_QUOTES.map((seed) => ({
      instruction: `用通俗大白话和比喻解释「${seed.topicTitle}」中的关键考点，让完全不懂的学生也能听懂。`,
      output: seed.quote,
    }))
  }

  const jsonl = `${pairs.map((pair) => JSON.stringify(pair)).join('\n')}\n`
  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Content-Disposition': `attachment; filename="dumb-student-sft-${new Date()
      .toISOString()
      .slice(0, 10)}.jsonl"`,
  })
  res.end(jsonl)
}

/* ------------------------------ AI 代理 ------------------------------ */

// 公网部署时防止陌生人刷接口烧掉 AI 余额：单 IP 每分钟最多 60 次课堂请求，
// 正常上课一轮一次请求，远低于上限，不会影响演示。
const chatHits = new Map()
function rateLimited(req) {
  const ip = req.socket?.remoteAddress || 'unknown'
  const now = Date.now()
  const hits = (chatHits.get(ip) || []).filter((t) => now - t < 60000)
  hits.push(now)
  chatHits.set(ip, hits)
  if (chatHits.size > 1000) chatHits.clear()
  return hits.length > 60
}

async function handleHealth(res) {
  sendJson(res, 200, {
    ok: Boolean(process.env.DEEPSEEK_API_KEY),
    uptimeSec: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1048576),
    version: '0.1.0',
    model: MODEL,
    baseUrl: BASE_URL,
  })
}

async function handleChat(req, res, teachback = false) {
  if (rateLimited(req)) {
    sendJson(res, 429, { error: '请求太频繁，请稍后再试' })
    return
  }
  const apiKey = process.env.DEEPSEEK_API_KEY
  if (!apiKey) {
    sendJson(res, 503, { error: '服务端没有配置 DEEPSEEK_API_KEY，已回退离线模式' })
    return
  }

  let body
  try {
    body = JSON.parse(await readBody(req))
  } catch {
    sendJson(res, 400, { error: '请求体不是合法 JSON' })
    return
  }

  if (teachback) {
    body = teachbackPrompt(body)
    if (!body) return sendJson(res, 400, { error: '抽问需要课题和三个要点' })
  }

  const messages = Array.isArray(body?.messages)
    ? body.messages
        .filter((m) => m && typeof m.content === 'string')
        .slice(-16)
        .map((m) => ({
          role: m.role === 'system' || m.role === 'assistant' ? m.role : 'user',
          content: m.content.slice(0, 6000),
        }))
    : []
  if (!messages.length) {
    sendJson(res, 400, { error: 'messages 不能为空' })
    return
  }

  // 兜底输出契约：部分模型在 response_format=json_object 下会返回纯空白正文，
  // 改为纯文本 + 末尾强约束，客户端解析时取首尾花括号即可。
  const OUTPUT_RULE =
    '\n\n【输出格式】只输出一个 JSON 对象：第一个字符必须是 {，最后一个字符必须是 }；不要任何解释，不要 markdown 代码块。'
  const lastIndex = messages.length - 1
  if (messages[lastIndex].role === 'user') {
    messages[lastIndex] = {
      ...messages[lastIndex],
      content: `${messages[lastIndex].content}${OUTPUT_RULE}`,
    }
  } else {
    messages.push({ role: 'user', content: OUTPUT_RULE.trim() })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 60000)
  const requestedMax = Math.min(Math.max(Number(body.maxTokens) || 3000, 256), 8000)

  const callUpstream = async (maxTokens) => {
    const upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.7,
        max_tokens: maxTokens,
        stream: false,
        ...(MODEL.includes('deepseek') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: controller.signal,
    })
    const data = await upstream.json().catch(() => null)
    return { upstream, data }
  }

  try {
    const first = await callUpstream(requestedMax)
    if (!first.upstream.ok) {
      const message = String(first.data?.error?.message || `上游返回 HTTP ${first.upstream.status}`)
      sendJson(res, 502, { error: message.slice(0, 240) })
      return
    }

    let choice = first.data?.choices?.[0]
    let content = String(choice?.message?.content ?? '').trim()

    // 思考型模型有时会把 token 全花在 reasoning 上、正文为空；自动加倍预算重试一次
    if (!content && requestedMax < 8000) {
      const retry = await callUpstream(Math.min(requestedMax * 2, 8000))
      if (retry.upstream.ok) {
        choice = retry.data?.choices?.[0]
        content = String(choice?.message?.content ?? '').trim()
      }
    }

    if (!content) {
      const finish = choice?.finish_reason ? `finish_reason=${choice.finish_reason}` : '上游未返回 choices'
      sendJson(res, 502, { error: `模型没有返回正文（${finish}），已重试仍为空` })
      return
    }
    sendJson(res, 200, { content, model: MODEL })
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'AI 响应超时' : '连不上 DeepSeek 接口'
    sendJson(res, 502, { error: message })
  } finally {
    clearTimeout(timer)
  }
}

/* ------------------------------ 静态资源 ------------------------------ */

const gzipCache = new Map()

async function serveStatic(req, res, pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    res.writeHead(400)
    res.end('Bad request')
    return
  }
  let filePath = join(DIST, decoded)
  if (filePath !== DIST && !filePath.startsWith(DIST + sep)) {
    res.writeHead(403)
    res.end('Forbidden')
    return
  }

  try {
    const info = await stat(filePath)
    if (info.isDirectory()) filePath = join(filePath, 'index.html')
  } catch {
    // 带扩展名的资源不存在时返回 404，避免把 index.html 当 JS/CSS 发给浏览器造成白屏；
    // 无扩展名的前端路由才回退到 index.html
    if (extname(decoded)) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    filePath = join(DIST, 'index.html')
  }

  try {
    const file = await readFile(filePath)
    const etag = `W/"${createHash('sha1').update(file).digest('base64url').slice(0, 16)}"`
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag })
      res.end()
      return
    }
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream'
    const compressible = /^(text\/|application\/json|image\/svg)/.test(type)
    const useGzip =
      compressible && file.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
    let body = file
    if (useGzip) {
      body = gzipCache.get(etag)
      if (!body) {
        body = gzipSync(file)
        if (gzipCache.size > 64) gzipCache.clear()
        gzipCache.set(etag, body)
      }
    }
    res.writeHead(200, {
      ETag: etag,
      'Content-Type': type,
      'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      Vary: 'Accept-Encoding',
      ...(useGzip ? { 'Content-Encoding': 'gzip' } : {}),
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}

const server = createServer(async (req, res) => {
  const startedAt = Date.now()
  res.on('finish', () => {
    console.log(`${req.method} ${req.url} ${res.statusCode} ${Date.now() - startedAt}ms`)
  })
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)

    if (url.pathname === '/api/daily' && req.method === 'GET') {
      return sendJson(res, 200, dailyLesson())
    }
    if (url.pathname === '/api/teachback' && req.method === 'POST') {
      return await handleChat(req, res, true)
    }
    if (url.pathname === '/api/health' && req.method === 'GET') {
      await handleHealth(res)
      return
    }
    if (url.pathname === '/api/chat' && req.method === 'POST') {
      await handleChat(req, res)
      return
    }
    if (url.pathname === '/api/collect' && req.method === 'POST') {
      await handleCollect(req, res)
      return
    }
    if (url.pathname === '/api/insights' && req.method === 'GET') {
      await handleInsights(res)
      return
    }
    if (url.pathname === '/api/export-corpus' && req.method === 'GET') {
      await handleExport(res)
      return
    }
    if (url.pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: '接口不存在' })
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405)
      res.end('Method not allowed')
      return
    }
    await serveStatic(req, res, url.pathname)
  } catch (error) {
    // 兜底：任何接口异常都返回错误码，绝不让进程退出
    console.error('[server] 处理请求失败：', error)
    if (!res.headersSent) sendJson(res, 500, { error: '服务器处理失败，请重试' })
    else if (!res.writableEnded) res.end()
  }
})

server.listen(PORT, process.env.HOST || undefined, () => {
  process.send?.({ ready: true })
  console.log(`笨蛋学生开窍了 已启动：http://localhost:${PORT}`)
  console.log(`AI 模式：${process.env.DEEPSEEK_API_KEY ? '已配置 Key' : '未配置 Key（自动离线 Mock）'} · 模型 ${MODEL}`)
  console.log(`数据资产：${RECORDS_FILE}`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`收到 ${signal}，正在优雅停机…`)
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
