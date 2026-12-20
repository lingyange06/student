import type { Assignment } from './game/notebook'

export type Mood = 'idle' | 'confused' | 'dizzy' | 'thinking' | 'sparkle' | 'cheer'

export type PersonaId = 'aidai' | 'agang' | 'miaojang'

export interface Persona {
  id: PersonaId
  name: string
  title: string
  tagline: string
  quote: string
  traits: string[]
  /** SVG 立绘配色 */
  skin: string
  skinShade: string
  hair: string
  hairShade: string
  cloth: string
  clothShade: string
  /** 界面强调色 */
  accent: string
  accentSoft: string
  cardBg: string
}

export interface TopicPoint {
  id: number
  /** 隐藏考点本体，讲到这里才会解锁 */
  text: string
  /** 灵感小纸条用的比喻方向 */
  hint: string
}

export interface Topic {
  preview?: string
  id: string
  title: string
  subject: string
  /** 官方精简定义（偷瞄课本用） */
  official: string
  points: TopicPoint[]
  /** 学生开场白（自定义课题可由 AI 生成，缺省走 Mock 模板） */
  opening?: string
}

export interface SessionConfig {
  assignment?: Assignment
  personaId: PersonaId
  topicTitle: string
  topicKind: 'preset' | 'custom'
  topic: Topic | null
  customRaw: string
  partnerId?: PersonaId
  mix?: boolean
}

/** 黑板气泡的发言人（混班模式常见为 aidai / agang） */
export type SpeakerId = PersonaId

/** 学生画错的粉笔示意图 */
export interface SketchStep {
  label: string
  note?: string
}

export interface SketchData {
  title: string
  steps: SketchStep[]
  /** 画错的那一步下标（纠错前不向玩家暴露） */
  bugIndex: number
  bugDesc: string
  /** 玩家指出错误后盖「已纠错」章 */
  fixed?: boolean
}

/** 出师反考：学生交上来的作业 */
export interface HomeworkQuiz {
  question: string
  studentAnswer: string
  /** 学生这份作答是否正确（false = 有陷阱） */
  isCorrect: boolean
  trapPoint: string
  quickReasons: string[]
}

/* ------------------------------ 对局状态 ------------------------------ */

export type TagTone = 'great' | 'jargon' | 'unlock' | 'info'

export interface FeedbackTag {
  label: string
  delta?: string
  tone: TagTone
}

export interface ChatMessage {
  listeners?: PersonaId[]
  id: string
  role: 'teacher' | 'student' | 'system' | 'sketch'
  text: string
  tags?: FeedbackTag[]
  mood?: Mood
  /** 混班模式下这条学生气泡是谁说的 */
  speakerId?: SpeakerId
  /** role 为 sketch 时携带的粉笔错图 */
  sketch?: SketchData
}

export type ToolId = 'hint' | 'textbook' | 'rephrase'

export type GameStatus = 'playing' | 'won' | 'lost'

export interface LearnerState {
  lastProbeTurn?: number
  personaId: PersonaId
  progress: number
  patience: number
  unlocked: boolean[]
  status: GameStatus
  /** 玩家发言回合数 */
  turns: number
  /** 连续有效讲解的连击数 */
  combo: number
  /** 本局已出现的粉笔错图（null 表示还没画） */
  sketch: SketchData | null
  mood: Mood
  bestQuote: string
  bestQuoteScore: number
  /** 每个考点是在第几回合被点透的，0 表示未解锁 */
  unlockTurns: number[]
  /** 3 个考点的真实掌握度（每项 0~30，合计 0~90） */
  pointMastery: [number, number, number]
  /** 融会贯通度（0~10，三个考点都掌握后串联起来才给分） */
  synthesisScore: number
  /** 最近一次开窍度变化量 */
  lastProgressDelta: number
  /** DeepSeek / 引擎对当前开窍度的学习评估理由 */
  masteryReason: string
  /** 通关时学生自己的复述 */
  recap: string
}

export interface GameState extends LearnerState {
  topic: Topic
  messages: ChatMessage[]
  toolsUsed: Record<ToolId, boolean>
  mix: boolean
  extraMood: Mood
  seats?: LearnerState[]
  audience?: 'both' | PersonaId
}

export interface ToolPanel {
  kind: 'hint' | 'textbook'
  title: string
  body: string
  note: string
}

export interface Report {
  assignmentDate?: string
  assignmentMet?: boolean
  markedHomework?: { question: string; answer: string; comment: string; reason: string }
  id: string
  personaName: string
  topicTitle: string
  grade: 'S' | 'A' | 'B'
  turns: number
  patienceLeft: number
  bestQuote: string
  blindSpots: string[]
  recap: string
  date: string
  /** 出师反考是否揪出了学生的易错陷阱 */
  homeworkCaught?: boolean
}

/* ------------------------------ 数据回流 ------------------------------ */

export interface CollectPayload {
  id: string
  topicId: string
  topicTitle: string
  subject: string
  topicKind: 'preset' | 'custom'
  personaId: PersonaId
  personaName: string
  won: boolean
  turns: number
  unlockTurns: number[]
  points: { text: string; unlockTurn: number }[]
  usedTool: boolean
  bestQuote: string
  recap: string
  grade: 'S' | 'A' | 'B'
  rating: 'up' | 'down' | null
  allowCollect: boolean
  savedAt?: string
}

export interface InsightTotals {
  games: number
  wins: number
  winRate: number
  quotes: number
  corpus: number
  ratingsUp: number
}

export interface InsightQuote {
  topicId: string
  topicTitle: string
  subject: string
  personaName: string
  grade: string
  quote: string
}

export interface InsightBlindSpot {
  topicId: string
  topicTitle: string
  subject: string
  pointText: string
  avgTurn: number
  stallRate: number
  samples: number
}

export interface InsightTopic {
  topicId: string
  topicTitle: string
  subject: string
  topicKind: string
  games: number
  wins: number
  winRate: number
  quoteCount: number
  topQuote?: InsightQuote | null
}

export interface Insights {
  totals: InsightTotals
  blindSpots: InsightBlindSpot[]
  quotes: InsightQuote[]
  topics: InsightTopic[]
  seeded: boolean
  updatedAt: string
}

/* ------------------------------ AI 回合结果 ------------------------------ */

export type AiTagType = 'unlock' | 'metaphor' | 'jargon' | 'copy' | 'neutral'

/** 大模型必须返回的严格 JSON 结构 */
export interface AiTurnResult {
  reply: string
  mood: Mood
  scoreChange: number
  patienceChange: number
  tagType: AiTagType
  unlockedPoint: number | null
  isGraduated: boolean
  summaryForStudent: string
  /** 学生自己画的粉笔示意图（可带错） */
  sketch?: SketchData | null
  /** 老师的这句话是否真正指出了粉笔图的错因 */
  sketchFixed?: boolean
  /** DeepSeek 评估：3 个隐藏考点的最新掌握度 (每项 0~30) */
  pointMastery?: [number, number, number]
  /** DeepSeek 评估：融会贯通度 (0~10) */
  synthesisScore?: number
  /** DeepSeek 评估：本次开窍度变化的原因（说明学生到底学会了什么，或为什么没学会） */
  masteryReason?: string
}
