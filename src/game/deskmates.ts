import { personaMap } from '../data/personas'
import { getMockSpec } from '../data/mockScript'
import { applyAiTurn, createGame, submitTeacherMessage, tryFixSketch } from './engine'
import type { AiTurnResult, ChatMessage, GameState, LearnerState, PersonaId, SessionConfig, Topic } from '../types'

export function partnerFor(lead: PersonaId, preferred?: PersonaId): PersonaId {
  return preferred && preferred !== lead && Object.prototype.hasOwnProperty.call(personaMap, preferred)
    ? preferred : lead === 'agang' ? 'aidai' : 'agang'
}

function snapshot(game: GameState): LearnerState {
  const { topic, messages, toolsUsed, mix, seats, extraMood, audience, ...learner } = game
  return learner
}

export function openLesson(topic: Topic, session: SessionConfig, saved?: GameState): GameState {
  const game = saved ?? createGame(topic, session.personaId)
  if (!session.mix || game.seats) return game
  const partnerId = partnerFor(session.personaId, session.partnerId)
  const partner = personaMap[partnerId]
  const first = snapshot(game)
  // Older pair bookmarks only recorded a shared score. Preserve that starting point for both pupils.
  const second = { ...first, personaId: partnerId, mood: game.extraMood, sketch: null }
  const openings = {
    aidai: '等一下，我也想听懂。' + getMockSpec(topic).extraQuestions[0],
    agang: '我先记个问题：' + getMockSpec(topic).extraQuestions[1],
    miaojang: '我先拿午饭打个比方试试。「' + topic.title + '」能用吃饭的事来讲吗？',
  }
  const messages = saved ? game.messages : [...game.messages, {
    id: 'opening-' + partnerId, role: 'student' as const, speakerId: partnerId,
    mood: second.mood, text: openings[partner.id],
  }]
  return { ...game, mix: true, seats: [first, second], messages, audience: 'both' }
}

// Reuse the single-student judge with this pupil's own history, examples and progress.
export function studentView(game: GameState, learner: LearnerState): GameState {
  const messages = game.messages.filter(m => m.role === 'teacher'
    ? !m.listeners || m.listeners.includes(learner.personaId)
    : m.speakerId === learner.personaId)
  return { ...game, ...learner, messages, mix: false, seats: undefined }
}

export function listenersFor(game: GameState) {
  const active = game.seats?.filter(s => s.status === 'playing') ?? []
  const selected = active.filter(s => s.personaId === game.audience)
  return selected.length ? selected : active
}

export function finishPairTurn(
  game: GameState, text: string, id: string, results: Partial<Record<PersonaId, AiTurnResult>>,
): GameState {
  if (!game.seats || game.status !== 'playing') return game
  const listeners = listenersFor(game)
  const teacher: ChatMessage = { id, role: 'teacher', text, listeners: listeners.map(s => s.personaId) }
  const replies: ChatMessage[] = []
  const seats = game.seats.map(s => {
    if (!listeners.includes(s)) return s
    const before = studentView(game, s)
    const ai = results[s.personaId]
    const next = ai ? applyAiTurn(before, text, ai, id)
      : tryFixSketch(before, text, id) ?? submitTeacherMessage(before, text, id)
    const additions = next.messages.slice(before.messages.length)
    const marked = additions.find(m => m.role === 'teacher')?.tags
    const firstReply = additions.find(m => m.role === 'student')
    for (const message of additions) {
      if (message.role === 'student' || message.role === 'sketch') {
        replies.push({ ...message, speakerId: s.personaId, tags: message.tags ?? (message === firstReply ? marked : undefined) })
      }
    }
    return snapshot(next)
  })
  const [a, b] = seats
  const unlocked = a.unlocked.map((known, i) => known && b.unlocked[i])
  const turns = game.turns + 1
  const progress = Math.floor((a.progress + b.progress) / 2)
  const best = a.bestQuoteScore >= b.bestQuoteScore ? a : b
  const won = seats.every(s => s.status === 'won')
  const messages = game.messages.map(m => {
    if (m.role !== 'sketch' || m.sketch?.fixed) return m
    const fixed = seats.find(s => s.personaId === m.speakerId)?.sketch
    return fixed?.fixed ? { ...m, sketch: fixed } : m
  })
  return {
    ...game, seats, turns, messages: [...messages, teacher, ...replies],
    progress, lastProgressDelta: progress - game.progress, patience: Math.min(a.patience, b.patience),
    mood: a.mood, extraMood: b.mood, unlocked,
    unlockTurns: unlocked.map((known, i) => known ? game.unlockTurns[i] || turns : 0),
    pointMastery: [0, 1, 2].map(i => Math.min(a.pointMastery[i], b.pointMastery[i])) as GameState['pointMastery'],
    synthesisScore: Math.min(a.synthesisScore, b.synthesisScore),
    combo: progress > game.progress ? game.combo + 1 : 0,
    status: won ? 'won' : seats.some(s => s.status === 'lost') ? 'lost' : 'playing',
    audience: seats.some(s => s.personaId === game.audience && s.status === 'playing') ? game.audience : 'both',
    bestQuote: best.bestQuote, bestQuoteScore: best.bestQuoteScore,
    masteryReason: seats.map(s => personaMap[s.personaId].name + ' ' + s.progress + '%').join(' · '),
    recap: won ? seats.map(s => personaMap[s.personaId].name + '：' + s.recap).join('\n') : '',
  }
}
