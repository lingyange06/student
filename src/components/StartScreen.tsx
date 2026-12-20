import { partnerFor } from '../game/deskmates'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookMarked, BookOpen, Bookmark, CalendarDays, Check, ChevronRight, CircleHelp, Clock3, GraduationCap, Candy, Layers, NotebookPen, Pencil, Trash2, Plus, Users } from 'lucide-react'
import { personas, personaMap } from '../data/personas'
import { topics, legacyTopics } from '../data/topics'
import { loadReports } from '../game/report'
import { deleteBookmark, localAssignment, readBookmarks, type LessonBookmark } from '../game/notebook'
import { useAiStatus } from '../hooks/useAiStatus'
import type { InsightQuote, PersonaId, SessionConfig, Topic } from '../types'
import StudentAvatar from './StudentAvatar'
import InsightsBoard from './InsightsBoard'
import DeskDialog from './DeskDialog'

const subjectArt: Record<string, { Icon: typeof Plus; art: string }> = {
  'make-ten': { Icon: Plus, art: 'geometry' },
  'compare-two-digits': { Icon: Layers, art: 'network' },
  'read-the-hour': { Icon: Clock3, art: 'coffee' },
  'equal-sharing': { Icon: Candy, art: 'tree' },
}
const characterNotes = { aidai: '听到术语就皱眉，爱问为什么。', agang: '一个反例，就能让他举起手。', miaojang: '讲到吃的，她总能接上话。' }

export default function StartScreen({ onStart }: { onStart: (session: SessionConfig, bookmark?: LessonBookmark) => void }) {
  const [view, setView] = useState<'desk' | 'notes'>('desk')
  const [topicId, setTopicId] = useState(topics[0].id)
  const [persona, setPersona] = useState<PersonaId>('aidai')
  const [mix, setMix] = useState(false)
  const [partner, setPartner] = useState<PersonaId>('agang')
  function selectLead(id: PersonaId) {
    if (id === partner) setPartner(persona)
    setPersona(id)
  }
  const [customName, setCustomName] = useState('')
  const [raw, setRaw] = useState('')
  const [dialog, setDialog] = useState<'rules' | 'custom' | null>(null)
  const [insights, setInsights] = useState(false)
  const [archive] = useState(loadReports)
  const [bookmarks, setBookmarks] = useState(readBookmarks)
  const [deleting, setDeleting] = useState<LessonBookmark | null>(null)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const [bookmarkNotice, setBookmarkNotice] = useState('')

  function confirmDelete() {
    if (!deleting) return
    const result = deleteBookmark(deleting)
    if (result === 'error') {
      setDeleteFailed(true)
      return
    }
    setBookmarks(readBookmarks())
    setDeleting(null)
    setBookmarkNotice(result === 'changed' ? '续课记录已更新，请查看当前记录。' :
      '已删除「' + deleting.game.topic.title + '」的' + (deleting.session.mix ? '同桌课' : '单人课') + '续课记录。')
  }
  const [replacement, setReplacement] = useState<SessionConfig | null>(null)
  const [daily, setDaily] = useState(localAssignment)
  const hero = useRef<HTMLElement>(null)
  const [showStart, setShowStart] = useState(false)
  useEffect(() => {
    const el = hero.current
    if (!el) { setShowStart(false); return }
    const observer = new IntersectionObserver(([entry]) => setShowStart(!entry.isIntersecting && entry.boundingClientRect.bottom < 0))
    observer.observe(el)
    return () => observer.disconnect()
  }, [view])
  const ai = useAiStatus()
  useEffect(() => {
    let active = true
    const load = () => {
      const fallback = localAssignment()
      setDaily(fallback)
      fetch('/api/daily').then(r => r.ok ? r.json() : null).then(data => {
        if (active && data?.date === fallback.date && topics.some(t => t.id === data.topic) && personas.some(p => p.id === data.student)) setDaily(data)
      }).catch(() => {})
    }
    load()
    const timer = window.setInterval(load, 60_000)
    return () => { active = false; clearInterval(timer) }
  }, [])
  const selected = topics.find(t => t.id === topicId) ?? null
  const title = selected?.title ?? customName
  const student = mix ? personaMap[persona].name + '和' + personaMap[partner].name : personaMap[persona].name
  const dailyStudent = personaMap[daily.student as PersonaId]
  const dailyTopic = topics.find(t => t.id === daily.topic)!
  const dayReport = archive.find(r => r.assignmentDate === daily.date && r.assignmentMet && r.topicTitle === dailyTopic.title)
  function launch(config: SessionConfig) {
    if (bookmarks.some(b => Boolean(b.session.mix) === Boolean(config.mix))) setReplacement(config)
    else onStart(config)
  }
  function startLesson(topic: Topic | null) {
    setTopicId(topic?.id ?? 'custom')
    launch({ personaId: persona, topicKind: topic ? 'preset' : 'custom', topicTitle: topic?.title ?? customName, topic, customRaw: topic ? '' : raw, mix, partnerId: mix ? partner : undefined })
  }
  const start = () => startLesson(selected)
  function dailyStart() {
    launch({ personaId: daily.student as PersonaId, topicTitle: dailyTopic.title, topicKind: 'preset', topic: { ...dailyTopic, opening: daily.opening }, customRaw: '', assignment: daily, mix, partnerId: mix ? partnerFor(daily.student as PersonaId, daily.student === partner ? persona : partner) : undefined })
  }
  function challenge(q: InsightQuote) {
    setInsights(false)
    const topic = [...topics, ...legacyTopics].find(t => t.id === q.topicId || t.title === q.topicTitle)
    launch({ personaId: persona, topicTitle: q.topicTitle, topicKind: topic ? 'preset' : 'custom', topic: topic || null, customRaw: '', mix, partnerId: mix ? partner : undefined })
  }
  return <div className="school">
    <header className="school-header"><div className="header-inner">
      <button className="brand" onClick={() => setView('desk')}><span className="brand-mark"><BookOpen size={23}/></span>笨蛋学生开窍了</button>
      <nav className="desk-nav" aria-label="主导航">
        <button aria-current={view === 'desk' ? 'page' : undefined} onClick={() => setView('desk')}>备课桌</button>
        <button aria-current={view === 'notes' ? 'page' : undefined} onClick={() => setView('notes')}>教学手记</button>
      </nav><button className="help-link" aria-label="玩法说明" onClick={() => setDialog('rules')}><CircleHelp size={17}/> <span>玩法说明</span></button>
    </div></header>
    <main className="desk-main">
    {view === 'desk' ? <div className="section-enter" key="desk">
      <section ref={hero} className="board-hero" aria-label="开始上课">
        <div className="board-copy"><h1>今天，换你<br/><span>来当老师。</span></h1>
          <p>挑一位学生，用自己的话，把一件事讲明白。</p>
          <div className="board-action"><button className="chalk-button" onClick={start}>进入课堂 <ArrowRight size={17}/></button><span>{student} · {title}</span></div>
        </div><div className="chalk-tray" aria-hidden="true"><i/><i/></div>
      </section>
      {bookmarks.map(bookmark => <div className="bookmark-line" key={bookmark.id}>
        <button className="bookmark-resume" onClick={() => onStart(bookmark.session, bookmark)}>
          <Bookmark size={17}/><strong>{bookmark.session.mix ? '继续同桌课' : '继续上次的课'}</strong>
          <span>{bookmark.game.topic.title} · 已讲 {bookmark.game.turns} 轮</span><ArrowRight size={16}/>
        </button>
        <button className="bookmark-remove" aria-label={'删除' + (bookmark.session.mix ? '同桌课' : '单人课') + '续课记录：' + bookmark.game.topic.title}
          onClick={() => { setDeleteFailed(false); setBookmarkNotice(''); setDeleting(bookmark) }}>
          <Trash2 size={15}/>删除
        </button>
      </div>)}
      <p className="bookmark-notice" role="status">{bookmarkNotice}</p>
      <div className="desk-columns">
        <section><div className="section-head"><h2><BookMarked/>课题目录</h2><button className="text-key" onClick={() => setDialog('custom')}><Pencil size={14}/> 自拟课题</button></div>
          <div className="syllabus">{(customName ? [...topics, null] : topics).map(topic => {
            const id = topic?.id ?? 'custom'
            const name = topic?.title ?? customName
            const { Icon, art } = subjectArt[id] ?? { Icon: Pencil, art: 'geometry' }
            return <div key={id} className={'subject-entry' + (topicId === id ? ' chosen' : '')}>
              <button className="subject-row" aria-pressed={topicId === id} onClick={() => setTopicId(id)}>
                <span className={'subject-art ' + art}><Icon aria-hidden="true" strokeWidth={1.45}/></span>
                <span className="subject-copy"><small>{topic?.subject ?? '自拟课题'}</small><strong>{name}</strong><span>{topic?.preview ?? (raw || '用自己的例子开讲。')}</span></span>
              </button>
              <button className="subject-start" aria-label={'上课：' + name} onClick={() => startLesson(topic)}>上课 <ArrowRight size={15}/></button>
            </div>})}
          </div>
        </section>
        <aside><div className="section-head"><h2><Users/>点名册</h2><span className="side-note">{mix ? '选择第一位学生' : '选一位学生'}</span></div>
          <div className="roll-call">{personas.map(p => <button key={p.id} aria-label={p.name} aria-pressed={p.id === persona} className={p.id === persona ? 'chosen' : ''} onClick={() => selectLead(p.id)}>
            <span className={'portrait portrait-' + p.id}><StudentAvatar personaId={p.id} mood="idle" showOverlay={false} className="roll-avatar"/></span><strong>{p.name}</strong>
          </button>)}</div>
          <p className="roster-note">{characterNotes[persona]}</p>
          <button className="pair-switch" role="switch" aria-checked={mix} onClick={() => setMix(v => !v)}><span><Users size={15}/> 同桌一起上课</span><i className={mix ? 'on' : ''}/></button>
          {mix && <fieldset className="seat-picker"><legend>选一位同桌</legend>
            <div>{personas.filter(p => p.id !== persona).map(p => <button key={p.id} type="button" aria-pressed={p.id === partner}
              onClick={() => setPartner(p.id)}>{p.id === partner && <Check size={14}/>} {p.name}</button>)}</div>
            <p>{student}一起听课。你可以一起讲，也可以点名辅导。</p></fieldset>}
          <div className="assignment"><div className="assignment-meta"><span><CalendarDays size={15}/>每日代课</span><time>{daily.date.slice(5).replace('-', ' / ')}</time></div>
            <h3>{daily.title}</h3><p>{dailyStudent.name}{mix ? '和' + personaMap[partnerFor(daily.student as PersonaId, daily.student === partner ? persona : partner)].name + '一起听课' : '今天有个疑问'}。试着在 {daily.limit} 轮内教会{mix ? '两人' : daily.student === 'miaojang' ? '她' : '他'}。</p>
            <button onClick={dailyStart}>{dayReport ? '已达标 · 再挑战' : '挑战'}「{dailyTopic.title}」<ArrowRight size={15}/></button>
          </div>
        </aside>
      </div>
    </div> : <section className="notes-page section-enter" key="notes"><div className="section-head"><h1>教学手记</h1><button className="text-key" onClick={() => setInsights(true)}><BookOpen size={16}/> 教研室 <ArrowRight size={15}/></button></div>
      {archive.length ? <div className="notes-list">{archive.map(r => <details key={r.id}><summary><span className="grade-stamp">{r.grade}</span><span><strong>{r.topicTitle}</strong><small>{r.personaName} · {r.turns} 轮{r.assignmentMet ? ' · 代课达标' : ''}</small></span><time>{r.date}</time><ChevronRight size={16}/></summary><div className="note-body"><b>学生的复述</b><p>{r.recap || '这节课还没有留下复述。'}</p>{r.markedHomework && <><b>随堂作业</b><p>{r.markedHomework.question}</p><p>学生答 · {r.markedHomework.answer}</p><p>老师批 · {r.markedHomework.comment}</p><p>{r.markedHomework.reason}</p></>}{r.bestQuote && <><b>老师的讲解</b><p>{r.bestQuote}</p></>}</div></details>)}</div> :
      <div className="empty-notes"><NotebookPen size={42} strokeWidth={1.3}/><h2>第一节课，从这里开始记。</h2><p>教会学生、批完作业，课堂里的复述和讲解就会留在这里。</p><button className="green-key" onClick={() => setView('desk')}>回备课桌 <ArrowRight size={16}/></button></div>}
    </section>}
    <footer className="desk-footer"><span><GraduationCap size={15}/> 笨蛋学生开窍了</span><span>{ai.status === 'checking' ? '正在连接课堂' : ai.status === 'online' ? 'DeepSeek 已配置' : '离线练习'}</span></footer>
    </main>
    {view === 'desk' && showStart && <div className="mobile-start"><span><strong>{title}</strong><small>{student}</small></span><button className="green-key" onClick={start}>上课 <ArrowRight size={16}/></button></div>}
    {dialog === 'custom' && <CustomForm name={customName} raw={raw} onClose={() => setDialog(null)} onSave={(name, material) => { setCustomName(name); setRaw(material); setTopicId('custom'); setDialog(null) }}/>}
    {dialog === 'rules' && <DeskDialog title="这节课怎么玩" onClose={() => setDialog(null)}><ol className="rule-list"><li><b>听听他哪里没懂</b><p>学生会带着一个具体疑问进教室。先回应他，也可以让他换个问法。</p></li><li><b>用一个例子讲明白</b><p>每门课有三个要点。讲过一轮后可以随堂抽问，听听学生能自己说出哪部分。</p></li><li><b>让学生把它们串起来</b><p>等他能复述整件事，再批改他交来的作业。每日代课另有六轮目标。</p></li></ol><button className="green-key" onClick={() => setDialog(null)}>知道了</button></DeskDialog>}
    {deleting && <DeskDialog title="删除这条续课记录？" onClose={() => setDeleting(null)}>
      <p>「{deleting.game.topic.title}」{deleting.session.mix ? '同桌课' : '单人课'}已讲 {deleting.game.turns} 轮。删除后，这节课的对话和草稿将无法恢复。</p>
      {deleteFailed && <p role="alert">浏览器未能删除这条记录，请重试。</p>}
      <div className="dialog-actions"><button className="paper-key" onClick={() => setDeleting(null)}>取消</button>
        <button className="paper-key confirm-remove" onClick={confirmDelete}>确认删除</button></div>
    </DeskDialog>}
    {replacement && <DeskDialog title="换一节新课？" onClose={() => setReplacement(null)}><p>你将开始{replacement.assignment ? '每日代课' : ''}「{replacement.topicTitle}」，并替换「{bookmarks.find(b => Boolean(b.session.mix) === Boolean(replacement.mix))?.game.topic.title}」的续课记录。</p><div className="dialog-actions"><button className="paper-key" onClick={() => setReplacement(null)}>保留上次课堂</button><button className="green-key" onClick={() => onStart(replacement)}>开始新课</button></div></DeskDialog>}
    {insights && <InsightsBoard onClose={() => setInsights(false)} onChallenge={challenge}/>}
  </div>
}

function CustomForm({ name, raw, onClose, onSave }: { name: string; raw: string; onClose: () => void; onSave: (name: string, text: string) => void }) {
  const [title, setTitle] = useState(name)
  const [text, setText] = useState(raw)
  return <DeskDialog title="自拟课题" onClose={onClose}><form className="custom-form" onSubmit={event => { event.preventDefault(); if (title.trim()) onSave(title.trim(), text.trim()) }}>
    <label>课题名称<input autoFocus value={title} maxLength={60} onChange={e => setTitle(e.target.value)} placeholder="例如，为什么月亮会有圆缺？" required/></label>
    <label>备课材料 <small>选填</small><textarea value={text} maxLength={2000} onChange={e => setText(e.target.value)} placeholder="写下这节课想讲清楚的事，也可以粘贴一段课本。" rows={4}/></label>
    <button className="green-key" disabled={!title.trim()}>选用这门课 <Check size={15}/></button>
  </form></DeskDialog>
}
