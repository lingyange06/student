import { useEffect, useRef } from 'react'
import { MessageCircle } from 'lucide-react'
import { personaMap } from '../data/personas'
import type { ChatMessage, PersonaId } from '../types'
import ChalkSketch from './ChalkSketch'
import StudentAvatar from './StudentAvatar'

export default function DialogueBoard({ personaId, messages, turn, thinking, waitHint }: {
  personaId: PersonaId; messages: ChatMessage[]; turn: number; thinking: boolean; waitHint: string | null
}) {
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroll.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [messages, thinking, waitHint])
  return <section className="dialogue">
    <header className="conversation-heading"><h2><MessageCircle size={18}/> 课堂对话</h2><span>已讲 {turn} 轮</span></header>
    <div className="transcript scroll-thin" role="log" aria-label="课堂发言" ref={scroll}>
      {messages.map((m, index) => {
        if (m.role === 'system') return index === 0 ? null : <p className="class-notice" key={m.id}>{m.text}</p>
        if (m.role === 'sketch' && m.sketch) return <div key={m.id}>{m.speakerId && <small>{personaMap[m.speakerId].name}的草图</small>}<ChalkSketch sketch={m.sketch}/></div>
        const teacher = m.role === 'teacher'
        const speaker = personaMap[m.speakerId ?? personaId]
        return <article key={m.id} className={'utterance ' + (teacher ? 'teacher' : 'pupil')}>
          {!teacher && <span className={'small-portrait portrait-' + speaker.id}><StudentAvatar personaId={speaker.id} mood={m.mood ?? 'idle'} showOverlay={false} className="mini-avatar"/></span>}
          <div><small>{teacher ? (m.listeners ? '老师 → ' + m.listeners.map(id => personaMap[id].name).join('、') : '老师 · 你') : speaker.name}</small><p>{m.text}</p>
          {m.tags?.length ? <footer>{m.tags.map((tag, i) => <span key={i}>{tag.label}{tag.delta && ' · ' + tag.delta}</span>)}</footer> : null}</div>
        </article>
      })}
      {thinking && <p className="class-notice" role="status">{waitHint || '学生正在组织语言…'}</p>}
    </div>
  </section>
}
