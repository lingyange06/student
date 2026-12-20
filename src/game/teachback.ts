import { elementaryById } from '../data/elementary'
import { personaMap } from '../data/personas'
import type { GameState } from '../types'
import { getMockSpec } from '../data/mockScript'

const recalls: Record<string, string[]> = {
  'pythagorean-theorem': ['我得先找直角，随便一个三角形可不行。', '两条短边各乘自己，再加起来，就等于斜边乘自己。', '反过来，量出三条边也能检查墙角是不是方的。'],
  'tcp-handshake': ['开始聊天前，要先来回打三次招呼。', '两头都得确定自己发得出，也听得到对方。', '最后我再答一声，对方才知道我收到它这次发来的序号。'],
  'marginal-utility': ['少的是多喝一口得到的快乐。', '得接着喝同一样东西，中间换条件就不能这么比。', '第二杯没第一杯那么想喝，便宜一点我才会考虑。'],
  recursion: ['得先约好什么时候停。', '每问一次，交给下一层的事都要小一点。', '最里面算完，要把答案一层一层传回来。'],
}

export function localTeachback(game: GameState) {
  const learned = game.unlocked.flatMap((known, i) => {
    if (!known) return []
    const turn = game.messages.filter(m => m.role === 'teacher')[game.unlockTurns[i] - 1]
    return [elementaryById.get(game.topic.id)?.points[i].recall ?? recalls[game.topic.id]?.[i] ?? ('我记得老师举过这个例子：“' + (turn?.text || game.topic.title).slice(0, 60) + '”。')]
  })
  const firstGap = game.unlocked.indexOf(false)
  if (firstGap >= 0) learned.push(getMockSpec(game.topic).extraQuestions[firstGap] || '换个例子还成立吗？')
  return learned.join('') || '我还说不明白，老师再举个例子吧。'
}

export async function requestTeachback(game: GameState) {
  const response = await fetch('/api/teachback', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student: personaMap[game.personaId].name, title: game.topic.title,
      points: game.topic.points.map((p, i) => ({ text: p.text, mastery: game.pointMastery[i] })),
      examples: game.messages.filter(m => m.role === 'teacher').slice(-3).map(m => m.text),
    }),
  })
  if (!response.ok) throw new Error('复述暂时连不上')
  const { content } = await response.json()
  const parsed = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
  if (typeof parsed.reply !== 'string' || !parsed.reply.trim()) throw new Error('没有收到学生的复述')
  return parsed.reply.trim().slice(0, 400) as string
}
