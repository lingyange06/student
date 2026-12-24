import { elementaryById } from '../data/elementary'
import { personaMap } from '../data/personas'
import type {
  PersonaId,
  AiTagType,
  AiTurnResult,
  GameState,
  FinalQuiz,
  HomeworkQuiz,
  Mood,
  SketchData,
  Topic,
} from '../types'

const MOODS: Mood[] = ['idle', 'confused', 'dizzy', 'thinking', 'sparkle', 'cheer']

function buildSystemPrompt(state: GameState, pupils?: GameState[]): string {
  const persona = personaMap[state.personaId]
  const points = state.topic.points
    .map(
      (point, index) =>
        `${index}. ${state.unlocked[index] ? '【已学会】' : '【未学会】'}（当前掌握度 ${state.pointMastery[index]}/30）考点：${point.text}；可用比喻方向：${point.hint}`,
    )
    .join('\n')

  const lesson = {
    学生: persona.name, 性格: persona.tagline, 课题: state.topic.title,
    备课参考: state.topic.official, 本节要点: points,
    已有掌握度: state.pointMastery, 当前串联分: state.synthesisScore, 耐心: state.patience,
  }
  return [
    '玩家是老师。你是第一次接触这门课的学生，正在认真跟着老师学。另以不显示给学生的字段记录这轮教学结果。',
    elementaryById.has(state.topic.id) ? '这是小学低年级数学课。只学本课三个小要点，小朋友能用常用词、摆实物或一道小算式说清就算掌握。即使老师没有用术语也可以得分，不必另证原理；追问和换例子都保持同样难度。' : '',
    JSON.stringify(pupils ? {
      课题: state.topic.title, 备课参考: state.topic.official, 要点: state.topic.points.map(p => p.text),
      本轮听讲学生: pupils.map(p => ({
        id: p.personaId, 姓名: personaMap[p.personaId].name, 性格: personaMap[p.personaId].tagline,
        已有掌握度: p.pointMastery, 串联分: p.synthesisScore, 耐心: p.patience,
        待改草图错因: p.sketch && !p.sketch.fixed ? p.sketch.bugDesc : null, 本轮可画草图: shouldDrawSketch(p),
      })),
    } : lesson),
    '先读老师刚说的具体内容。初学时可以认错对象或漏掉一个条件；老师纠正后就改口。只追问一个确实没听明白的问题。学生说一至三句，能说明白时就自己换个例子试一试。不要客套、念术语、每次加括号动作或主动把没教过的答案全说出来。',
    '判分逐项进行，已有分只增不减。一句话可以讲透多个要点。只用这三个要点做判据。课外证明、术语的名称和额外原理均不是通关条件。',
    '0 表示没讲到。10~20 表示只讲了一半，你需能说清漏了哪一部分。老师正确解释要点并给出具体情境、计算、因果或反例之一，你就学会该项，给 30 分，在回复中试着复述。比如讲适用条件时，明确指出什么情况能用、换个情况不能用，就足以掌握这个条件。不要因为这是首轮、没有再考一次或需要下一轮对话而压分。',
    '寒暄、重复和纯鼓励没有新证据，不加分。首次出现术语但立刻用例子解释可以正常得分。只堆术语或照抄定义才扣 1 耐心。每轮将三个最新整数写入 pointMastery。',
    '三项都学会后，老师能连起它们或学生已能在新例子里连贯复述，就在本轮完成复述：synthesisScore=10，isGraduated=true，summaryForStudent 用学生口吻写出三点。不要让老师反复讲同一个例子。否则串联分为 0，summaryForStudent 为空。',
    '新学会一项时 tagType=unlock，unlockedPoint 填新学会的第一项下标；部分理解是 metaphor，纯术语是 jargon，照抄是 copy，其他是 neutral。scoreChange 等于本次新增掌握分（最高 30），patienceChange 为 0 或 -1，masteryReason 用一句话写出学会的事或具体缺口。mood 取 confused、thinking、sparkle、dizzy、cheer。',
    pupils ? '你在模拟同桌课堂，只给本轮听讲名单中的学生各一条结果。每人依自己的性格、以往发言和掌握度独立作答与判分。第二位可以接着第一位举的例子追问或指出一个不同的疑点。不能把一个人答对的事算给另一人。' : '',
    pupils ? '每人独立判断待改草图；仅在本轮可画草图时可以提交 sketch。' : shouldDrawSketch(state) ? '用 sketch 交一张有一处可辨认错误的草图：title、steps（3~4 项，每项 label 和 note）、bugIndex、bugDesc。' : 'sketch 填 null。',
    !pupils && state.sketch && !state.sketch.fixed ? '待改草图的错因是「' + state.sketch.bugDesc + '」。老师说清具体错因时 sketchFixed=true。' : '',
    '只返回 JSON 对象。以下展示字段结构，分数和回复根据本轮填写。',
    pupils ? '仅返回 {"students":[...]}。数组中每人一项，id 必须是名单中的原 id，每项还必须含 reply、mood、pointMastery（三个整数）、synthesisScore、isGraduated、summaryForStudent、patienceChange、tagType、unlockedPoint、scoreChange、masteryReason、sketch、sketchFixed。' : '{"reply":"","mood":"thinking","scoreChange":0,"patienceChange":0,"tagType":"neutral","unlockedPoint":null,"pointMastery":[0,0,0],"synthesisScore":0,"masteryReason":"","isGraduated":false,"summaryForStudent":"","sketch":null,"sketchFixed":false}',
  ].filter(Boolean).join('\n')
}

/** 开窍进度 35%~85% 且本局还没画过错图时，邀请学生交一张错图 */
export function shouldDrawSketch(state: GameState): boolean {
  return !state.sketch && state.progress >= 35 && state.progress <= 85
}

function normalizeTagType(value: unknown): AiTagType {
  const text = String(value ?? '')
  if (text.includes('解锁') || text === 'unlock') return 'unlock'
  if (text.includes('比喻') || text.includes('metaphor')) return 'metaphor'
  if (text.includes('黑话') || text.includes('术语') || text.includes('jargon')) return 'jargon'
  if (text.includes('课本') || text.includes('照本') || text.includes('copy')) return 'copy'
  return 'neutral'
}

export function parseAiTurn(content: string): AiTurnResult {
  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型返回的不是 JSON')
  const raw = JSON.parse(content.slice(start, end + 1)) as Record<string, unknown>

  const reply = typeof raw.reply === 'string' ? raw.reply.trim() : ''
  if (!reply) throw new Error('模型 JSON 里缺少 reply')

  const moodValue = String(raw.mood ?? '')
  const mood = (MOODS as string[]).includes(moodValue) ? (moodValue as Mood) : 'thinking'
  const scoreChange = Math.max(0, Math.min(30, Math.round(Number(raw.scoreChange) || 0)))
  const patienceChange = Math.max(-1, Math.min(0, Math.round(Number(raw.patienceChange) || 0)))
  const pointValue = raw.unlockedPoint
  const unlockedPoint =
    typeof pointValue === 'number' && Number.isInteger(pointValue) && pointValue >= 0
      ? pointValue
      : null

  const rawPointMastery = Array.isArray(raw.pointMastery) ? raw.pointMastery : null
  const pointMastery: [number, number, number] | undefined =
    rawPointMastery && rawPointMastery.length >= 3
      ? [
          Math.max(0, Math.min(30, Math.round(Number(rawPointMastery[0]) || 0))),
          Math.max(0, Math.min(30, Math.round(Number(rawPointMastery[1]) || 0))),
          Math.max(0, Math.min(30, Math.round(Number(rawPointMastery[2]) || 0))),
        ]
      : undefined
  const synthesisScore =
    typeof raw.synthesisScore === 'number'
      ? Math.max(0, Math.min(10, Math.round(raw.synthesisScore)))
      : undefined
  const masteryReason =
    typeof raw.masteryReason === 'string' ? raw.masteryReason.trim().slice(0, 60) : undefined

  return {
    reply,
    mood,
    scoreChange,
    patienceChange,
    tagType: normalizeTagType(raw.tagType),
    unlockedPoint,
    isGraduated: raw.isGraduated === true,
    summaryForStudent:
      typeof raw.summaryForStudent === 'string' ? raw.summaryForStudent.trim() : '',
    sketch: parseSketch(raw.sketch),
    sketchFixed: raw.sketchFixed === true,
    pointMastery,
    synthesisScore,
    masteryReason,
  }
}

/** 解析大模型返回的粉笔示意图，结构不合法就丢弃 */
function parseSketch(value: unknown): SketchData | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as {
    title?: unknown
    steps?: unknown
    bugIndex?: unknown
    bugDesc?: unknown
  }
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 40) : ''
  const bugDesc = typeof raw.bugDesc === 'string' ? raw.bugDesc.trim().slice(0, 120) : ''
  const rawSteps = Array.isArray(raw.steps) ? raw.steps : []
  const steps = rawSteps
    .map((step) => {
      const item = step as { label?: unknown; note?: unknown }
      return {
        label: typeof item.label === 'string' ? item.label.trim().slice(0, 16) : '',
        note: typeof item.note === 'string' ? item.note.trim().slice(0, 30) : undefined,
      }
    })
    .filter((step) => step.label)
    .slice(0, 4)
  const bugIndex = Number(raw.bugIndex)
  if (!title || !bugDesc || steps.length < 3) return null
  if (!Number.isInteger(bugIndex) || bugIndex < 0 || bugIndex >= steps.length) return null
  return { title, steps, bugIndex, bugDesc, fixed: false }
}

export async function requestAiTurn(state: GameState, teacherText: string): Promise<AiTurnResult> {
  // 带上最近 4~6 轮师生对话，避免 AI 学生忘记上一轮聊到哪儿
  const history = state.messages
    .filter((message) => message.role === 'teacher' || message.role === 'student')
    .slice(-12)
    .map((message) => ({
      role: message.role === 'teacher' ? 'user' : 'assistant',
      content: message.text,
    }))

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: buildSystemPrompt(state) },
        ...history,
        { role: 'user', content: `老师刚刚说：「${teacherText}」` },
      ],
      maxTokens: 3200,
    }),
  })

  const data = (await res.json().catch(() => null)) as { content?: string; error?: string } | null
  if (!res.ok) throw new Error(data?.error || `本地代理返回 HTTP ${res.status}`)
  if (!data?.content) throw new Error('本地代理没有返回内容')
  return parseAiTurn(data.content)
}

export async function requestPairTurn(
  game: GameState, pupils: GameState[], explanation: string,
): Promise<Partial<Record<PersonaId, AiTurnResult>>> {
  const history = game.messages.filter(m => m.role === 'teacher' || m.role === 'student').slice(-12)
    .map(m => ({
      role: m.role === 'teacher' ? 'user' : 'assistant',
      content: m.role === 'teacher'
        ? '老师对' + (m.listeners?.map(id => personaMap[id].name).join('和') || '同桌两人') + '说：' + m.text
        : personaMap[m.speakerId ?? game.personaId].name + '说：' + m.text,
    }))
  const response = await fetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: buildSystemPrompt(game, pupils) }, ...history,
        { role: 'user', content: '老师向' + pupils.map(p => personaMap[p.personaId].name).join('和') + '讲解：' + explanation },
      ],
      maxTokens: pupils.length === 2 ? 5200 : 3200,
    }),
  })
  if (!response.ok) throw new Error('同桌课堂暂时未连上')
  const data = await response.json()
  const content = String(data.content ?? '')
  const envelope = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
  const rows: Record<string, unknown>[] = Array.isArray(envelope.students) ? envelope.students : []
  const results: Partial<Record<PersonaId, AiTurnResult>> = {}
  for (const pupil of pupils) {
    const matches = rows.filter(row => row && row.id === pupil.personaId)
    if (matches.length !== 1) continue
    try {
      results[pupil.personaId] = parseAiTurn(JSON.stringify(matches[0]))
    } catch { /* Only this pupil uses the local lesson if their reply is incomplete. */ }
  }
  return results
}

/** 「换个问法」道具：让 AI 学生结合当前对话，换一个更接地气的生活角度重新提问 */
export async function requestRephrase(state: GameState): Promise<string> {
  const persona = personaMap[state.personaId]
  const history = state.messages
    .filter((message) => message.role === 'teacher' || message.role === 'student')
    .slice(-12)
    .map((message) => ({
      role: message.role === 'teacher' ? 'user' : 'assistant',
      content: message.text,
    }))
  const locked = state.topic.points
    .filter((_, index) => !state.unlocked[index])
    .map((point) => point.text)
    .join('；')

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content: `你在扮演一名"笨蛋学生"：${persona.name}，${persona.title}，${persona.tagline}。你正在听老师讲「${state.topic.title}」。
老师用了「换个问法」道具，请你结合最近几轮对话，换一个更接地气、更生活化的角度，重新问一个和当前卡点有关的问题。
要求：1~2 句大白话，不超过 60 字；不要重复你已经问过的问题；可以带一点（动作）描写。
只输出一个 JSON 对象，不要 markdown，不要解释：{"question":"..."}`,
        },
        ...history,
        {
          role: 'user',
          content: `当前开窍值 ${state.progress}%，还没点亮的考点：${locked || '无'}。请换个生活角度重新提问。`,
        },
      ],
      maxTokens: 1200,
    }),
  })

  const data = (await res.json().catch(() => null)) as { content?: string; error?: string } | null
  if (!res.ok) throw new Error(data?.error || `本地代理返回 HTTP ${res.status}`)
  if (!data?.content) throw new Error('本地代理没有返回内容')

  const start = data.content.indexOf('{')
  const end = data.content.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有按 JSON 换问法')
  const parsed = JSON.parse(data.content.slice(start, end + 1)) as { question?: unknown }
  const question = typeof parsed.question === 'string' ? parsed.question.trim() : ''
  if (!question) throw new Error('模型没有给出新问题')
  return question.slice(0, 120)
}

/** 自定义课题：让 AI 根据课题名和参考原文生成专属定义与 3 个隐藏考点 */
export async function requestTopicBreakdown(
  title: string,
  raw: string,
  persona?: { name: string; tagline: string },
): Promise<Topic> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content: `你是大学课程的助教，擅长把抽象概念拆成适合课堂讲解的知识点。
请根据用户给出的课题名称（和可选参考原文），生成：
1. official：60~120 字、准确但简洁的官方定义；
2. points：恰好 3 个递进的隐藏考点，每个考点包含 text（15~40 字，讲清一个关键理解）和 hint（15~40 字，提示一个生活化比喻方向，不要直接写出答案）；
3. opening：一句 20~45 字的呆萌开场白，用学生本人的口吻对这个课题发出第一句困惑或好奇，带一点性格，不要复述定义。
学生人设：${persona ? `${persona.name}，性格：${persona.tagline}` : '一名爱刨根问底的笨蛋学生'}。
只输出一个 JSON 对象，不要 markdown，不要解释，键名固定：
{"official":"...","opening":"...","points":[{"text":"...","hint":"..."},{"text":"...","hint":"..."},{"text":"...","hint":"..."}]}`,
        },
        {
          role: 'user',
          content: `课题名称：${title}\n参考原文：${raw || '（未提供，请按你的知识生成）'}`,
        },
      ],
      maxTokens: 1800,
    }),
  })

  const data = (await res.json().catch(() => null)) as { content?: string; error?: string } | null
  if (!res.ok) throw new Error(data?.error || `本地代理返回 HTTP ${res.status}`)
  if (!data?.content) throw new Error('本地代理没有返回内容')

  const start = data.content.indexOf('{')
  const end = data.content.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有按 JSON 拆解课题')
  const parsed = JSON.parse(data.content.slice(start, end + 1)) as {
    official?: unknown
    opening?: unknown
    points?: unknown
  }

  const official = typeof parsed.official === 'string' ? parsed.official.trim() : ''
  const opening = typeof parsed.opening === 'string' ? parsed.opening.trim().slice(0, 120) : ''
  const rawPoints = Array.isArray(parsed.points) ? parsed.points : []
  const points = rawPoints
    .map((point) => {
      const item = point as { text?: unknown; hint?: unknown }
      return {
        text: typeof item.text === 'string' ? item.text.trim() : '',
        hint: typeof item.hint === 'string' ? item.hint.trim() : '',
      }
    })
    .filter((point) => point.text)
    .slice(0, 3)

  if (!official || points.length < 3) throw new Error('AI 生成的课题结构不完整')

  return {
    id: `custom-${title.trim() || 'topic'}`,
    title: title.trim() || '自定义课题',
    subject: '自定义课题',
    official,
    opening: opening || undefined,
    points: points.map((point, index) => ({ id: index, text: point.text, hint: point.hint })),
  }
}

/** 出师反考：让 AI 现场出一份贴合本局内容、学生故意做错的作业 */
export async function requestHomework(state: GameState): Promise<HomeworkQuiz> {
  const points = state.topic.points.map((point, index) => `${index + 1}. ${point.text}`).join('\n')
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content: `你是出题助教。老师刚把学生「${state.topic.title}」讲通了，现在要反过来批改学生交上来的作业。
请出一道贴合该课题、容易踩坑的变式题，并写出学生“自信但做错了”的作答过程（isCorrect 固定为 false）。
要求：question 30~70 字；studentAnswer 30~80 字，语气像学生，错误要具体；trapPoint 40~80 字，点明陷阱；quickReasons 给 3 条 6~14 字的快捷批语。
${elementaryById.has(state.topic.id) ? '作业限于小学低年级：仿照下面的要点，只出一道同等难度的小题，数字小、句子短。整时不考半点和经过时间，平均分用不超过 20 个、能正好分完的实物。' : ''}
课题定义：${state.topic.official}
三个考点：
${points}
只输出一个 JSON 对象，不要 markdown，不要解释，键名固定：
{"question":"...","studentAnswer":"...","isCorrect":false,"trapPoint":"...","quickReasons":["...","...","..."]}`,
        },
        { role: 'user', content: `请出题并给出学生的错误作答。${state.seats ? '这是' + state.seats.map(s => personaMap[s.personaId].name).join('和') + '一起交的作业，studentAnswer 用两人的共同口吻。' : ''}` },
      ],
      maxTokens: 1400,
    }),
  })

  const data = (await res.json().catch(() => null)) as { content?: string; error?: string } | null
  if (!res.ok) throw new Error(data?.error || `本地代理返回 HTTP ${res.status}`)
  if (!data?.content) throw new Error('本地代理没有返回内容')

  const start = data.content.indexOf('{')
  const end = data.content.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有按 JSON 出题')
  const raw = JSON.parse(data.content.slice(start, end + 1)) as {
    question?: unknown
    studentAnswer?: unknown
    isCorrect?: unknown
    trapPoint?: unknown
    quickReasons?: unknown
  }

  const question = typeof raw.question === 'string' ? raw.question.trim() : ''
  const studentAnswer = typeof raw.studentAnswer === 'string' ? raw.studentAnswer.trim() : ''
  const trapPoint = typeof raw.trapPoint === 'string' ? raw.trapPoint.trim() : ''
  const quickReasons = (Array.isArray(raw.quickReasons) ? raw.quickReasons : [])
    .map((item) => (typeof item === 'string' ? item.trim().slice(0, 20) : ''))
    .filter(Boolean)
    .slice(0, 3)

  if (!question || !studentAnswer || !trapPoint) throw new Error('AI 出的作业结构不完整')

  return {
    question,
    studentAnswer,
    isCorrect: raw.isCorrect === true,
    trapPoint,
    quickReasons,
  }
}

export async function checkAiHealth(): Promise<{ online: boolean; model: string }> {
  try {
    const res = await fetch('/api/health')
    if (!res.ok) return { online: false, model: '' }
    const data = (await res.json()) as { ok?: boolean; model?: string }
    return { online: Boolean(data.ok), model: String(data.model || '') }
  } catch {
    return { online: false, model: '' }
  }
}

/** 结课总结的本地备用题：AI 不可用时，用本节三个要点拼三道选择题 */
export function localFinalQuiz(topic: Topic): FinalQuiz[] {
  return topic.points.map((point, index) => {
    const others = topic.points.filter((_, i) => i !== index).map(p => p.text)
    const options = [point.text, ...others]
    const answer = index % 3
    const rotated = [...options.slice(3 - answer), ...options.slice(0, 3 - answer)]
    return {
      question: `关于「${topic.title}」，下面哪一句是对的？`,
      options: rotated,
      answer,
      explanation: point.text,
    }
  })
}

/** 结课后让 AI 现场出三道贴合本节要点的选择题 */
export async function requestFinalQuiz(state: GameState): Promise<FinalQuiz[]> {
  const points = state.topic.points.map((point, index) => `${index + 1}. ${point.text}`).join('\n')
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        {
          role: 'system',
          content: `你是出题助教。学生刚听懂了「${state.topic.title}」，请出 3 道选择题检验他，每道题对应一个考点，换一个新例子，不要照抄原题。
要求：question 20~60 字；options 恰好 3 个，每个 4~30 字，只有一个正确，错误选项要像学生会犯的错；answer 是正确选项下标（0/1/2），三道题答案位置不要全一样；explanation 20~50 字，讲清为什么。
${elementaryById.has(state.topic.id) ? '题目限于小学低年级：数字小、句子短，只考本节内容。' : ''}
课题定义：${state.topic.official}
三个考点：
${points}
只输出一个 JSON 数组，不要 markdown，不要解释：
[{"question":"...","options":["...","...","..."],"answer":0,"explanation":"..."}]`,
        },
        { role: 'user', content: '请出 3 道结课选择题。' },
      ],
      maxTokens: 1600,
    }),
  })
  const data = (await res.json().catch(() => null)) as { content?: string; error?: string } | null
  if (!res.ok) throw new Error(data?.error || `本地代理返回 HTTP ${res.status}`)
  if (!data?.content) throw new Error('本地代理没有返回内容')
  const start = data.content.indexOf('[')
  const end = data.content.lastIndexOf(']')
  if (start < 0 || end <= start) throw new Error('模型没有按 JSON 出题')
  const raw = JSON.parse(data.content.slice(start, end + 1)) as Array<Record<string, unknown>>
  const quiz = (Array.isArray(raw) ? raw : []).flatMap(item => {
    const question = typeof item.question === 'string' ? item.question.trim() : ''
    const options = (Array.isArray(item.options) ? item.options : [])
      .map(o => (typeof o === 'string' ? o.trim() : '')).filter(Boolean).slice(0, 3)
    const answer = typeof item.answer === 'number' ? item.answer : -1
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : ''
    return question && options.length === 3 && answer >= 0 && answer < 3 && explanation
      ? [{ question, options, answer, explanation }] : []
  }).slice(0, 3)
  if (quiz.length < 3) throw new Error('AI 出的结课题不完整')
  return quiz
}
