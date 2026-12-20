import { Hand } from 'lucide-react'
import { personaMap } from '../data/personas'
import type { GameState, PersonaId } from '../types'
import StudentAvatar from './StudentAvatar'

export default function DeskmateLedger({ game, locked, probe }: {
  game: GameState; locked: boolean; probe: (id: PersonaId) => void
}) {
  if (!game.seats) return null
  return <section className="pair-ledger" aria-label="同桌学习记录">
    <h2>{game.seats.map(s => personaMap[s.personaId].name).join('和')}</h2>
    <p>两人都能自己讲一遍，就交作业。</p>
    {game.seats.map(s => {
      const name = personaMap[s.personaId].name
      const asked = s.lastProbeTurn === s.turns
      return <article key={s.personaId} aria-label={name + '的学习记录'}>
        <div className="seat-heading"><StudentAvatar personaId={s.personaId} mood={s.mood} showOverlay={false} className="seat-avatar"/>
          <div><h3>{name}</h3><small>{s.status === 'won' ? '已经学会' : '耐心 ' + s.patience + ' / 3'}</small></div><b>{s.progress}%</b></div>
        <progress aria-label={name + '的理解进度'} value={s.progress} max={100}/>
        <details><summary>已懂 {s.unlocked.filter(Boolean).length} / 3 个要点</summary><p>{s.masteryReason}</p>
          <ul>{game.topic.points.map((p, i) => <li key={p.id}>{s.unlocked[i] ? '✓ ' + p.text : '要点 ' + (i + 1) + ' · ' + s.pointMastery[i] + '/30'}</li>)}</ul></details>
        <button className="seat-probe" disabled={locked || game.status !== 'playing' || !s.turns || asked} onClick={() => probe(s.personaId)}
          aria-label={'抽问' + name}><Hand size={14}/>{asked ? '本轮已抽问' : '抽问' + name}</button>
      </article>
    })}
  </section>
}
