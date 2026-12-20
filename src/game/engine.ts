import { elementaryById } from '../data/elementary'
import { personaMap } from '../data/personas'
import { buildCustomOpening, getMockSketch, getMockSpec } from '../data/mockScript'
import type {
  AiTurnResult,
  ChatMessage,
  FeedbackTag,
  GameState,
  Mood,
  PersonaId,
  SketchData,
  ToolId,
  ToolPanel,
  Topic,
} from '../types'

const MAX_PATIENCE = 3
const CIRCLED = ['①', '②', '③']

let seq = 0
const nextId = () => `m-${Date.now().toString(36)}-${seq++}`

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const pick = <T,>(arr: T[], seed: number) => arr[Math.abs(seed) % arr.length]

/** 学生最讨厌的黑话 / 缩写（跨学科词库） */
const JARGON_TERMS = [
  // 计算机网络
  'syn',
  'ack',
  '三次握手',
  '四次挥手',
  '报文段',
  '序列号',
  '确认号',
  '拥塞控制',
  '滑动窗口',
  '全双工',
  // 经济学
  '效用函数',
  '边际效用',
  '边际递减',
  '需求曲线',
  '无差异曲线',
  '预算约束',
  '替代效应',
  '帕累托最优',
  // 计算机科学
  '递归',
  '递归函数',
  '基线条件',
  '递归出口',
  '栈溢出',
  '调用栈',
  '栈帧',
  '时间复杂度',
  '空间复杂度',
  // 数学
  '判别式',
  '因式分解',
  '恒等变形',
  '勾股数',
  '平方和',
]

/** 生活化比喻词库 */
const METAPHOR_TERMS = [
  '奶茶',
  '火锅',
  '外卖',
  '快递',
  '打电话',
  '电话',
  '微信',
  '聊天',
  '点单',
  '排队',
  '套娃',
  '洋葱',
  '楼梯',
  '开关',
  '座位',
  '食堂',
  '洗澡',
  '下雨',
  '钥匙',
  '借书',
  '打游戏',
  '组队',
  '唱歌',
  '吃饭',
  '做饭',
  '买菜',
  '红包',
  '拼车',
  '门铃',
  '对暗号',
  '过安检',
  '温度',
  '气温',
  '零下',
  '电梯',
  '楼层',
  '地下室',
  '欠钱',
  '还钱',
  '存钱',
  '跷跷板',
  '天平',
  '尺子',
  '影子',
  '量身高',
  '找零',
  '地图',
  '导航',
  '最短路线',
  '握手',
  '报到',
  '点名',
  '邮局',
  '寄信',
  '信封',
  '第一口',
  '吃饱',
  '第二杯',
  '买单',
  '续杯',
]

const METAPHOR_MARKERS = ['就像', '好比', '相当于', '打个比方', '举个例子', '想象一下', '你可以想成']

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s，。、；：！？“”‘’（）()【】[\]{}<>,.!?;:'"`~·—…\-_/\\|]/g, '')

function findJargon(text: string): string[] {
  const hits = new Set<string>()
  for (const term of JARGON_TERMS) {
    if (text.toLowerCase().includes(term.toLowerCase())) hits.add(term)
  }
  const abbr = text.match(/\b[A-Z]{2,6}\b/g) ?? []
  for (const a of abbr) hits.add(a)
  return [...hits]
}

function hasMetaphor(text: string): boolean {
  if (METAPHOR_MARKERS.some((m) => text.includes(m))) return true
  return METAPHOR_TERMS.some((m) => text.includes(m))
}

/** 是否大段照搬课本 / 官方定义 */
function isCopied(text: string, official: string): boolean {
  const a = normalize(text)
  const b = normalize(official)
  if (a.length < 12 || b.length < 16) return false
  for (let i = 0; i + 12 <= b.length; i += 4) {
    if (a.includes(b.slice(i, i + 12))) return true
  }
  return false
}

function findLockedPoint(text: string, topic: Topic, unlocked: boolean[]): number {
  const norm = normalize(text)
  for (let i = 0; i < topic.points.length; i++) {
    if (unlocked[i]) continue
    const keywords = getMockSpec(topic).points[i]?.keywords ?? []
    let hits = 0
    let strong = false
    for (const kw of keywords) {
      const k = normalize(kw)
      if (k && norm.includes(k)) {
        hits += 1
        if (k.length >= 3) strong = true
      }
    }
    if (strong || hits >= 2) return i
  }
  return -1
}

/* ------------------------------ 学生台词 ------------------------------ */

const jargonReplies: Record<PersonaId, (term: string) => string> = {
  aidai: (t) =>
    `停停停——「${t}」是什么东西？我一听这种词就天旋地转，脑子里全是圈圈……能不能换成我能看见的画面？`,
  agang: (t) =>
    `等一下，你直接甩「${t}」，那我就要问了：这个说法在什么条件下不成立？你先用人话把边界讲清楚。`,
  miaojang: (t) =>
    `「${t}」听着像菜单上的隐藏菜名……但我现在一点胃口都没有了，能换成点外卖的说法再讲一遍吗？`,
}

const copyReplies: Record<PersonaId, string> = {
  aidai: '你是在念课本吧……每个字我都认识，连起来我一句都没懂，我头好晕。',
  agang: '这段话我怀疑你是照着书读的。背下来不等于讲明白，你先说人话。',
  miaojang: '这一长串像营养表上的小字，我眼睛都花了，完全咽不下去。',
}

const unlockOpeners: Record<PersonaId, string[]> = {
  aidai: ['哦，我懂了。我试着说说。', '等会儿，我好像突然开了个小灯泡！', '啊？就这么简单？我居然听懂了！'],
  agang: ['……行吧，这条逻辑我先收下。', '嗯，这次说得还算有边界。', '好吧，这个说法我暂时挑不出毛病。'],
  miaojang: ['懂了懂了！就像点外卖一样！', '这一下我胃口都开了。', '哦——所以是这么回事，我还能再来一份。'],
}

const metaphorOpeners: Record<PersonaId, string[]> = {
  aidai: ['有画面了！我脑子里真的出现那个场景了。', '这么一说我好像摸到边了！', '哦？这个比喻我听懂了八成！'],
  agang: ['比喻还行，但别拿比喻当结论。', '嗯，这个例子我能接受，不过……', '听起来顺，但你确定没有反例？'],
  miaojang: ['这个比喻我喜欢，听着就香。', '有内味儿了！我好像懂了。', '好家伙，这么一讲我突然不饿了。'],
}

const faintLines: Record<PersonaId, string> = {
  aidai: '老师……我眼前全是圈圈，先让我趴一会儿……',
  agang: '不是我不听，是你这条路我实在跟不上了。',
  miaojang: '我脑子已经糊成一锅粥了……今天先到这吧。',
}

function buildUnlockReply(personaId: PersonaId, followUp: string, turn: number): string {
  return `${pick(unlockOpeners[personaId], turn)}${followUp}`
}

function buildReply(
  state: GameState,
  outcome: {
    tooShort: boolean
    jargon: string[]
    copied: boolean
    metaphor: boolean
    unlockIndex: number
    chainBonus: boolean
  },
): { text: string; mood: Mood } {
  const spec = getMockSpec(state.topic)
  const { tooShort, jargon, copied, metaphor, unlockIndex, chainBonus } = outcome

  if (jargon.length > 0) {
    return { text: jargonReplies[state.personaId](jargon[0]), mood: 'dizzy' }
  }
  if (copied) {
    return { text: copyReplies[state.personaId], mood: 'dizzy' }
  }
  if (tooShort) {
    return {
      text: '老师，能举个例子吗？我还没把这句话和眼前的事情连起来。',
      mood: 'confused',
    }
  }
  if (unlockIndex >= 0) {
    return {
      text: buildUnlockReply(state.personaId, spec.points[unlockIndex].followUp, state.turns),
      mood: 'sparkle',
    }
  }
  if (chainBonus) {
    return {
      text: '三块我好像都摸到了，但你能把这三件事放进同一个例子里吗？',
      mood: 'thinking',
    }
  }
  if (metaphor) {
    const nextLocked = state.unlocked.findIndex((v) => !v)
    const question =
      nextLocked >= 0 ? spec.points[nextLocked].followUp : pick(spec.extraQuestions, state.turns)
    return {
      text: `${pick(metaphorOpeners[state.personaId], state.turns)}不过我还想确认一下：${question}`,
      mood: 'thinking',
    }
  }

  return {
    text: `${pick(
      state.personaId === 'agang'
        ? ['我大概跟上了半步，但……', '你说的方向我懂一点，可是……', '先别急，我卡在这里：']
        : ['嗯……我大概跟上了半步，但还有个地方卡着：', '我好像懂了一点点，可是：', '等一下，我这里还是转不过弯：'],
      state.turns,
    )}${pick(spec.extraQuestions, state.turns)}`,
    mood: 'thinking',
  }
}

/* ------------------------------ 混班 · 粉笔错图 ------------------------------ */

/** 进度 35%~85% 且本局还没画过错图时，让学生在回复里甩一张错图 */
function maybeAttachSketch(
  state: GameState,
  messages: ChatMessage[],
  progress: number,
  aiSketch?: SketchData | null,
): { messages: ChatMessage[]; sketch: SketchData | null } {
  if (state.sketch || progress < 35 || progress > 85) {
    return { messages, sketch: state.sketch }
  }
  const sketch: SketchData = aiSketch
    ? { ...aiSketch, fixed: false }
    : { ...getMockSketch(state.topic), fixed: false }
  return {
    messages: [
      ...messages,
      {
        id: nextId(),
        role: 'sketch',
        speakerId: state.personaId,
        text: `${personaMap[state.personaId].name}在自己的小本子上画了张草图，推过来让你看看哪里画错了。`,
        sketch,
      },
    ],
    sketch,
  }
}

const FIX_PATTERN = /(错|不对|反了|画反|画错|少了|漏|缺|陷阱|方向|不成立|多了|标错)/

/**
 * 找茬闭环：玩家用文字/语音指出粉笔图的错误时，直接盖章纠错并加开窍分。
 * 命中则返回新状态，否则返回 null 交给正常判定。
 */
export function tryFixSketch(
  state: GameState,
  raw: string,
  teacherId?: string,
): GameState | null {
  const text = raw.trim()
  if (state.status !== 'playing' || !state.sketch || state.sketch.fixed) return null
  if (text.length < 6 || !FIX_PATTERN.test(text)) return null

  const sketch = state.sketch
  const evidence: Record<string, RegExp> = {
    'pythagorean-theorem': /正对.{0,4}直角|直角.{0,3}对面|斜边.{0,8}最长|最长.{0,6}斜边/,
    'tcp-handshake': /客户端.{0,12}(服务端|服务器|回|发)|发起方.{0,8}(发|回)/,
    'marginal-utility': /新增|每多.{0,4}(杯|一|份)|边际.{0,6}(下降|减少)|增量/,
    recursion: /终止条件|停止条件|出口|基线|什么时候停/,
  }
  const cause = elementaryById.get(state.topic.id)?.correction ?? evidence[state.topic.id] ?? /前提|边界|适用条件/
  if (!cause.test(text)) return null
  const evaluated = submitTeacherMessage(state, text, teacherId)
  const fixedSketch: SketchData = { ...sketch, fixed: true }
  const messages = evaluated.messages.map(message =>
    message.role === 'sketch' ? { ...message, sketch: fixedSketch } : message,
  )
  messages.push({
    id: nextId(), role: 'student', speakerId: state.personaId, mood: 'sparkle',
    text: '我把这一步改过来了。' + sketch.bugDesc,
    tags: [{ label: '粉笔图已订正', tone: 'unlock' }],
  })
  return { ...evaluated, sketch: fixedSketch, messages }
}

export function createGame(topic: Topic, personaId: PersonaId): GameState {
  const spec = getMockSpec(topic)
  const reaction: Record<PersonaId, string> = {
    aidai: '（睁大眼睛凑过来）',
    agang: '（抱着胳膊，斜眼）',
    miaojang: '（吸了一口奶茶）',
  }
  const intro: ChatMessage = {
    id: nextId(),
    role: 'system',
    text: `本节课目标：点亮 3 个隐藏考点，把开窍值攒到 100%。念课本、甩术语会被${personaMap[personaId].name}识破。`,
    tags: [{ label: '课堂规则', tone: 'info' }],
  }
  const openingText =
    topic.opening?.trim() ||
    (topic.id.startsWith('custom-') ? buildCustomOpening(topic.title, personaId) : spec.opening)
  const opening: ChatMessage = {
    id: nextId(),
    role: 'student',
    speakerId: personaId,
    text: `${reaction[personaId]}${openingText}`,
    mood: 'confused',
  }
  const messages: ChatMessage[] = [intro, opening]
  return {
    personaId,
    topic,
    progress: 0,
    patience: MAX_PATIENCE,
    unlocked: topic.points.map(() => false),
    messages,
    toolsUsed: { hint: false, textbook: false, rephrase: false },
    status: 'playing',
    turns: 0,
    combo: 0,
    mix: false,
    extraMood: 'thinking',
    sketch: null,
    mood: 'confused',
    bestQuote: '',
    bestQuoteScore: 0,
    unlockTurns: topic.points.map(() => 0),
    pointMastery: [0, 0, 0],
    synthesisScore: 0,
    lastProgressDelta: 0,
    masteryReason: '等待你用大白话开讲第一个概念',
    recap: '',
  }
}

/**
 * 乐观上屏：先把老师这句话挂进对话流（暂不带判定标签），
 * 等 AI / 离线判定回来后，用同一个 messageId 补上标签，避免重复插入。
 */
export function queueTeacherMessage(
  state: GameState,
  raw: string,
): { state: GameState; messageId: string } {
  const messageId = nextId()
  const message: ChatMessage = { id: messageId, role: 'teacher', text: raw.trim() }
  return { state: { ...state, messages: [...state.messages, message] }, messageId }
}

export function submitTeacherMessage(
  state: GameState,
  raw: string,
  teacherId?: string,
): GameState {
  if (state.status !== 'playing') return state
  const text = raw.trim()
  if (!text) return state

  const spec = getMockSpec(state.topic)
  const turn = state.turns + 1
  const elementary = elementaryById.has(state.topic.id)
  const tooShort = text.replace(/\s/g, '').length < (elementary ? 3 : 8)
  const jargon = hasMetaphor(text) && text.length >= 18 ? [] : findJargon(text)
  const copied = isCopied(text, state.topic.official)
  const metaphor = hasMetaphor(text)
  const repeated = state.messages.some(message => message.role === 'teacher' && normalize(message.text) === normalize(text))
  const unlockIndex = tooShort || copied || repeated || jargon.length > 0 ? -1 : findLockedPoint(text, state.topic, state.unlocked)
  const wasAllUnlocked = state.unlocked.every(Boolean)

  const unlocked = [...state.unlocked]
  const unlockTurns = [...state.unlockTurns]
  const nextMastery: [number, number, number] = [...state.pointMastery] as [number, number, number]
  if (unlockIndex >= 0) {
    unlocked[unlockIndex] = true
    unlockTurns[unlockIndex] = turn
    nextMastery[unlockIndex] = 30
  } else if (metaphor && !copied && !repeated && !tooShort && !jargon.length) {
    const firstLocked = unlocked.findIndex((v) => !v)
    if (firstLocked >= 0) {
      nextMastery[firstLocked] = Math.min(22, nextMastery[firstLocked] + 8)
    }
  }

  const allUnlocked = unlocked.every(Boolean)
  let synthesisScore = state.synthesisScore
  const normalized = normalize(text)
  const linkedPoints = spec.points.filter(point => point.keywords.some(word => normalized.includes(normalize(word)))).length
  if (allUnlocked && wasAllUnlocked && linkedPoints >= 2 && !repeated && !jargon.length && !copied && text.length >= (elementary ? 8 : 12)) {
    synthesisScore = 10
  }

  let progress = clamp(
    nextMastery[0] + nextMastery[1] + nextMastery[2] + synthesisScore,
    0,
    100,
  )
  let patience = state.patience
  if (jargon.length > 0) patience -= 1
  if (copied) patience -= 1
  patience = clamp(patience, 0, MAX_PATIENCE)

  const won = allUnlocked && synthesisScore === 10
  const lost = !won && patience <= 0
  if (won) {
    progress = 100
    nextMastery.fill(30)
    synthesisScore = 10
  }
  const lastProgressDelta = progress - state.progress
  const masteryReason =
    unlockIndex >= 0
      ? `点透了第 ${unlockIndex + 1} 个核心考点`
      : won
        ? '三个考点融会贯通，彻底学会'
        : jargon.length > 0 || copied
          ? '术语或照本宣科导致卡壳，未学会'
          : lastProgressDelta > 0
            ? '生活比喻帮助理解，掌握度提升'
            : '还没讲到核心原理，继续展开'

  const tags: FeedbackTag[] = []
  if (tooShort) tags.push({ label: '还想听个例子', tone: 'info' })
  if (unlockIndex >= 0) {
    tags.push({
      label: `解锁关键点 ${CIRCLED[unlockIndex]}`,
      delta: `开窍 +${lastProgressDelta}%`,
      tone: 'unlock',
    })
  }
  if (metaphor && !copied) tags.push({ label: '生活比喻', delta: '比喻加分', tone: 'great' })
  if (jargon.length > 0) tags.push({ label: '术语没听懂', delta: '耐心 -1', tone: 'jargon' })
  if (copied) tags.push({ label: '照本宣科', delta: '耐心 -1', tone: 'jargon' })
  if (!tags.length && lastProgressDelta > 0) {
    tags.push({ label: '有效讲解', delta: `开窍 +${lastProgressDelta}%`, tone: 'great' })
  }

  const teacherMessage: ChatMessage = { id: teacherId ?? nextId(), role: 'teacher', text, tags }

  const recapPrefix: Record<PersonaId, string> = {
    aidai: '老师你听我说！',
    agang: '行吧，我复述一遍，你别抓我语病：',
    miaojang: '我用点外卖的话给你复述一遍，你听听对不对：',
  }

  const reply = won
    ? {
        text: `原来是这样，我彻底悟了！${recapPrefix[state.personaId]}${spec.recap}`,
        mood: 'cheer' as Mood,
      }
    : lost
      ? { text: faintLines[state.personaId], mood: 'dizzy' as Mood }
      : buildReply(state, { tooShort, jargon, copied, metaphor, unlockIndex, chainBonus: wasAllUnlocked })

  let messages: ChatMessage[] = [...state.messages, teacherMessage]
  if (won) {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: reply.text,
      mood: 'cheer',
      tags: [{ label: '彻底开窍', delta: '100%', tone: 'unlock' }],
    })
    messages.push({
      id: nextId(),
      role: 'system',
      text: `下课铃响了：小灯泡亮起，${personaMap[state.personaId].name}用自己的话把整节课复述了一遍。`,
      tags: [{ label: '通关', tone: 'great' }],
    })
  } else if (lost) {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: reply.text,
      mood: 'dizzy',
    })
    messages.push({
      id: nextId(),
      role: 'system',
      text: '学生耐心耗尽，这节课提前下课了。',
      tags: [{ label: '耐心归零', tone: 'jargon' }],
    })
  } else {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: reply.text,
      mood: reply.mood,
    })
  }

  const sketchResult = won || lost
    ? { messages, sketch: state.sketch }
    : maybeAttachSketch(state, messages, progress)
  messages = sketchResult.messages

  const gain = Math.max(0, lastProgressDelta)
  const quoteScore = gain + (metaphor ? 10 : 0)
  const isBest = quoteScore > state.bestQuoteScore && !tooShort && !copied && gain > 0
  const combo = gain > 0 && jargon.length === 0 && !copied ? state.combo + 1 : 0

  return {
    ...state,
    progress,
    patience,
    unlocked,
    unlockTurns,
    messages,
    status: won ? 'won' : lost ? 'lost' : 'playing',
    turns: turn,
    combo,
    sketch: sketchResult.sketch,
    mood: reply.mood,
    bestQuote: isBest ? text.trim() : state.bestQuote,
    bestQuoteScore: isBest ? quoteScore : state.bestQuoteScore,
    pointMastery: nextMastery,
    synthesisScore,
    lastProgressDelta,
    masteryReason,
    recap: won ? spec.recap : state.recap,
  }
}

export function applyAiTurn(
  state: GameState,
  teacherText: string,
  result: AiTurnResult,
  teacherId?: string,
): GameState {
  if (state.status !== 'playing') return state

  const spec = getMockSpec(state.topic)
  const turn = state.turns + 1
  // 由大模型判断老师是否真正点出了粉笔图的错因，只有它点头才算纠错成功
  const sketchFixed = Boolean(state.sketch && !state.sketch.fixed && result.sketchFixed)
  const gain = clamp(Math.round(result.scoreChange), 0, 30)
  const patience = clamp(
    state.patience + clamp(Math.round(result.patienceChange), -1, 0),
    0,
    MAX_PATIENCE,
  )

  const unlocked = [...state.unlocked]
  const unlockTurns = [...state.unlockTurns]
  const nextMastery: [number, number, number] = result.pointMastery
    ? ([
        clamp(Math.max(state.pointMastery[0], result.pointMastery[0]), 0, 30),
        clamp(Math.max(state.pointMastery[1], result.pointMastery[1]), 0, 30),
        clamp(Math.max(state.pointMastery[2], result.pointMastery[2]), 0, 30),
      ] as [number, number, number])
    : ([...state.pointMastery] as [number, number, number])

  let unlockIndex = -1
  const pointIndex = result.unlockedPoint
  if (
    pointIndex !== null &&
    Number.isInteger(pointIndex) &&
    pointIndex >= 0 &&
    pointIndex < unlocked.length &&
    !unlocked[pointIndex]
  ) {
    unlocked[pointIndex] = true
    unlockTurns[pointIndex] = turn
    unlockIndex = pointIndex
    nextMastery[pointIndex] = 30
  }

  // 如果模型没有返回 pointMastery，仅在比喻/解锁/纠错时按真实理解度折算
  if (!result.pointMastery && (result.tagType === 'metaphor' || result.tagType === 'unlock')) {
    const targetIdx = unlockIndex >= 0 ? unlockIndex : unlocked.findIndex((v) => !v)
    if (targetIdx >= 0) {
      nextMastery[targetIdx] = clamp(
        nextMastery[targetIdx] + clamp(Math.round(result.scoreChange), 0, 24),
        0,
        unlockIndex >= 0 ? 30 : 24,
      )
    }
  }

  for (let i = 0; i < unlocked.length; i++) {
    if (!unlocked[i] && nextMastery[i] >= 25) {
      unlocked[i] = true
      if (unlockTurns[i] === 0) unlockTurns[i] = turn
      if (unlockIndex < 0) unlockIndex = i
    }
  }

  const allUnlocked = unlocked.every(Boolean)
  let synthesisScore = allUnlocked
    ? clamp(
        Math.max(
          state.synthesisScore,
          result.synthesisScore ?? (result.isGraduated ? 10 : 0),
        ),
        0,
        10,
      )
    : 0

  let progress = clamp(
    nextMastery[0] + nextMastery[1] + nextMastery[2] + synthesisScore,
    0,
    100,
  )
  const won = allUnlocked && (result.isGraduated || synthesisScore === 10)
  const lost = !won && patience <= 0
  if (won) {
    progress = 100
    nextMastery.fill(30)
    synthesisScore = 10
  }
  const lastProgressDelta = progress - state.progress
  const masteryReason =
    result.masteryReason ||
    (lastProgressDelta > 0
      ? 'DeepSeek 评估：学生真正理解了这部分原理'
      : 'DeepSeek 评估：暂未产生新理解，请继续用比喻讲透')

  const tags: FeedbackTag[] = []
  if (result.tagType === 'jargon') tags.push({ label: '术语没听懂', delta: '耐心 -1', tone: 'jargon' })
  if (result.tagType === 'copy') tags.push({ label: '照本宣科', delta: '耐心 -1', tone: 'jargon' })
  if (result.tagType === 'metaphor') tags.push({ label: '生活比喻', delta: '比喻共鸣', tone: 'great' })
  if (unlockIndex >= 0) {
    tags.push({
      label: `学会考点 ${CIRCLED[unlockIndex]}`,
      delta: lastProgressDelta > 0 ? `开窍 +${lastProgressDelta}%` : '已掌握',
      tone: 'unlock',
    })
  }
  if (sketchFixed) {
    tags.push({ label: '揪出推演错误', tone: 'unlock' })
  }
  if (!tags.length && lastProgressDelta > 0) {
    tags.push({ label: '有效理解', delta: `开窍 +${lastProgressDelta}%`, tone: 'great' })
  }
  if (!tags.length && lastProgressDelta === 0 && result.tagType === 'neutral') {
    tags.push({ label: '未学会新点', delta: '+0%', tone: 'info' })
  }
  if (patience < state.patience && !tags.some((tag) => tag.tone === 'jargon')) {
    tags.push({ label: '把学生讲晕了', delta: '耐心 -1', tone: 'jargon' })
  }

  const teacherMessage: ChatMessage = {
    id: teacherId ?? nextId(),
    role: 'teacher',
    text: teacherText,
    tags,
  }
  const recap = won ? result.summaryForStudent || spec.recap : ''
  const studentText = won && recap ? `${result.reply} ${recap}` : result.reply

  let messages: ChatMessage[] = [...state.messages, teacherMessage]
  if (won) {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: studentText,
      mood: 'cheer',
      tags: [{ label: '彻底开窍', delta: '100%', tone: 'unlock' }],
    })
    messages.push({
      id: nextId(),
      role: 'system',
      text: `下课铃响了：小灯泡亮起，${personaMap[state.personaId].name}用自己的话把整节课复述了一遍。`,
      tags: [{ label: '通关', tone: 'great' }],
    })
  } else if (lost) {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: studentText,
      mood: result.mood,
    })
    messages.push({
      id: nextId(),
      role: 'system',
      text: '学生耐心耗尽，这节课提前下课了。',
      tags: [{ label: '耐心归零', tone: 'jargon' }],
    })
  } else {
    messages.push({
      id: nextId(),
      role: 'student',
      speakerId: state.personaId,
      text: studentText,
      mood: result.mood,
    })
  }

  const sketchResult =
    won || lost
      ? { messages, sketch: state.sketch }
      : maybeAttachSketch(state, messages, progress, result.sketch)
  messages = sketchResult.messages
  if (sketchFixed && state.sketch) {
    const fixedSketch: SketchData = { ...state.sketch, fixed: true }
    messages = messages.map((message) =>
      message.role === 'sketch' ? { ...message, sketch: fixedSketch } : message,
    )
  }

  const quoteScore = gain + (result.tagType === 'metaphor' ? 10 : 0)
  const isBest =
    quoteScore > state.bestQuoteScore &&
    gain > 0 &&
    result.tagType !== 'jargon' &&
    result.tagType !== 'copy'
  const combo =
    gain > 0 && result.tagType !== 'jargon' && result.tagType !== 'copy' ? state.combo + 1 : 0

  return {
    ...state,
    progress,
    patience,
    unlocked,
    unlockTurns,
    messages,
    status: won ? 'won' : lost ? 'lost' : 'playing',
    turns: turn,
    combo,
    sketch:
      sketchFixed && state.sketch
        ? { ...state.sketch, fixed: true }
        : sketchResult.sketch,
    mood: won ? 'cheer' : sketchFixed ? 'sparkle' : result.mood,
    bestQuote: isBest ? teacherText.trim() : state.bestQuote,
    bestQuoteScore: isBest ? quoteScore : state.bestQuoteScore,
    pointMastery: nextMastery,
    synthesisScore,
    lastProgressDelta,
    masteryReason,
    recap: won ? recap : state.recap,
  }
}

export function applyTool(state: GameState, tool: ToolId): { state: GameState; panel?: ToolPanel } {
  if (state.status !== 'playing' || state.toolsUsed[tool]) return { state }

  const spec = getMockSpec(state.topic)
  const nextLocked = state.unlocked.findIndex((v) => !v)
  const toolsUsed = { ...state.toolsUsed, [tool]: true }

  if (tool === 'hint') {
    const index = nextLocked >= 0 ? nextLocked : state.unlocked.length - 1
    const point = state.topic.points[index]
    const panel: ToolPanel = {
      kind: 'hint',
      title: `灵感小纸条 · 第 ${index + 1} 个考点`,
      body: point.hint,
      note: '纸条只给方向，照着念可不算本事。',
    }
    return {
      state: {
        ...state,
        toolsUsed,
        messages: [
          ...state.messages,
          {
            id: nextId(),
            role: 'system',
            text: `你偷偷展开一张小纸条：「${point.hint}」`,
            tags: [{ label: '提示纸条', tone: 'info' }],
          },
        ],
      },
      panel,
    }
  }

  if (tool === 'textbook') {
    const panel: ToolPanel = {
      kind: 'textbook',
      title: '翻课本',
      body: state.topic.official,
      note: '直接照念会被学生识破，耐心 -1。看完请翻译成自己的话。',
    }
    return {
      state: {
        ...state,
        toolsUsed,
        messages: [
          ...state.messages,
          {
            id: nextId(),
            role: 'system',
            text: '你翻开课本，飞快扫了一眼精简定义。',
            tags: [{ label: '翻课本', tone: 'info' }],
          },
        ],
      },
      panel,
    }
  }

  const question = pick(spec.extraQuestions, state.messages.length)
  return {
    state: {
      ...state,
      toolsUsed,
      mood: 'thinking',
      messages: [
        ...state.messages,
        {
          id: nextId(),
          role: 'system',
          text: '你换了个角度，把问题重新抛了回去。',
          tags: [{ label: '换个问法', tone: 'info' }],
        },
        {
          id: nextId(),
          role: 'student',
          speakerId: state.personaId,
          text: `（${personaMap[state.personaId].name}换了个姿势）那换个问法：${question}`,
          mood: 'thinking',
        },
      ],
    },
  }
}

export function buildReport(state: GameState): {
  grade: 'S' | 'A' | 'B'
  blindSpots: string[]
} {
  const usedTools = Object.entries(state.toolsUsed)
    .filter(([, v]) => v)
    .map(([k]) => (k === 'hint' ? '灵感小纸条' : k === 'textbook' ? '偷瞄课本' : '换个问法'))

  const grade: 'S' | 'A' | 'B' =
    state.patience >= 2 && state.turns <= 7 && !state.toolsUsed.textbook
      ? 'S'
      : state.patience >= 1 && state.turns <= 11
        ? 'A'
        : 'B'

  const spots: string[] = []
  const hardest = [...state.unlockTurns]
    .map((t, i) => ({ t, i }))
    .sort((a, b) => b.t - a.t)[0]
  if (hardest && hardest.t > 0) {
    spots.push(
      `「${state.topic.points[hardest.i].text}」到第 ${hardest.t} 回合才点透，是这节课最绕的一环。`,
    )
  }
  if (state.toolsUsed.textbook) {
    spots.push('你翻过课本：下一次试试不看定义，先把概念翻译成自己的话。')
  }
  if (state.toolsUsed.hint) {
    spots.push('用过灵感小纸条：比喻是拐杖，练熟了可以自己找生活场景。')
  }
  if (!spots.length) spots.push('没有明显盲区，三个考点都是用你自己的话讲通的。')

  if (usedTools.length === 0) spots.push('整节课零道具通关，嘴皮子很稳。')

  return { grade, blindSpots: spots }
}
