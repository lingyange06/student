import DeskmateLedger from './DeskmateLedger'
import { finishPairTurn, listenersFor, openLesson, studentView } from '../game/deskmates'
import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ArrowLeft, AudioLines, BookOpen, CalendarDays, Check, Hand, Lightbulb, Loader2, Mic,
  Pencil, RefreshCw, Send, Volume2, VolumeX,
} from 'lucide-react'
import { personaMap } from '../data/personas'
import { buildCustomTopic, getMockHomework } from '../data/mockScript'
import { requestAiTurn, requestPairTurn, requestHomework, requestRephrase, requestTopicBreakdown } from '../game/ai'
import { postCollect } from '../game/collect'
import { playPenalty, playUnlock, playWin, setSoundMuted } from '../game/sound'
import {
  applyAiTurn,
  applyTool,
  buildReport,
  queueTeacherMessage,
  submitTeacherMessage,
  tryFixSketch,
} from '../game/engine'
import { makeReport, saveReport } from '../game/report'
import { useAiStatus } from '../hooks/useAiStatus'
import type {
  AiTurnResult, PersonaId,
  CollectPayload,
  GameState,
  HomeworkQuiz,
  SessionConfig,
  ToolId,
  ToolPanel,
} from '../types'
import { localTeachback, requestTeachback } from '../game/teachback'
import { writeBookmark, type LessonBookmark } from '../game/notebook'
import DialogueBoard from './DialogueBoard'
import HomeworkCheckModal from './HomeworkCheckModal'
import StudentAvatar from './StudentAvatar'
import ToolSheet from './ToolSheet'
import ReportCard from './ReportCard'

const cryptoId = () => 'class-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)

const moodLabels = {
  idle: '等你开讲',
  confused: '有个疑问',
  dizzy: '还没听懂',
  thinking: '想了一会儿',
  sparkle: '跟上了',
  cheer: '会自己讲了',
} as const

const tools: { id: ToolId; name: string; desc: string; icon: typeof Lightbulb }[] = [
  { id: 'hint', name: '提示纸条', desc: '给个比喻方向', icon: Lightbulb },
  { id: 'textbook', name: '翻课本', desc: '看精简定义', icon: BookOpen },
  { id: 'rephrase', name: '换个问法', desc: '换个角度提问', icon: RefreshCw },
]

/* ------------------------------ 语音输入（Web Speech API） ------------------------------ */

interface SpeechResultLike {
  isFinal: boolean
  0: { transcript: string }
}

interface SpeechEventLike {
  resultIndex: number
  results: { length: number; [index: number]: SpeechResultLike }
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechEventLike) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const voiceWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return voiceWindow.SpeechRecognition ?? voiceWindow.webkitSpeechRecognition ?? null
}

interface Props {
  session: SessionConfig
  bookmark?: LessonBookmark
  onExit: () => void
}

export default function Classroom({ session, bookmark, onExit }: Props) {
  const persona = personaMap[session.personaId]
  const [topic, setTopic] = useState(
    () => bookmark?.game.topic ?? session.topic ?? buildCustomTopic(session.topicTitle, session.customRaw),
  )
  const [game, setGame] = useState(() => openLesson(topic, session, bookmark?.game))
  const className = game.seats?.map(s => personaMap[s.personaId].name).join(' × ') ?? persona.name
  const [text, setText] = useState(bookmark?.draft ?? '')
  const [panel, setPanel] = useState<ToolPanel | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [failOpen, setFailOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)
  const [waitHint, setWaitHint] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(!bookmark && session.topicKind === 'custom')
  const [listening, setListening] = useState(false)
  const [speakOn, setSpeakOn] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [homework, setHomework] = useState<HomeworkQuiz | null>(bookmark?.homework ?? null)
  const [homeworkOpen, setHomeworkOpen] = useState(false)
  const [markComment, setMarkComment] = useState('')
  const [homeworkPassed, setHomeworkPassed] = useState(false)
  const [homeworkLoading, setHomeworkLoading] = useState(false)
  const ai = useAiStatus()
  const toastTimer = useRef<number | undefined>(undefined)
  const slowHintTimer = useRef<number | undefined>(undefined)
  const preparedRef = useRef(Boolean(bookmark) || session.topicKind !== 'custom')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const speechBaseRef = useRef('')
  const spokenRef = useRef('')
  const [lessonId] = useState(() => bookmark?.id || cryptoId())
  const collectIdRef = useRef(lessonId)
  const storageWarned = useRef(false)
  const autoCollectedRef = useRef(false)
  const homeworkRequestedRef = useRef(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2800)
  }

  // 长耗时安抚：等待 AI 超过 8 秒时，在输入框下方给一句温和提示
  const clearWaitHint = () => {
    window.clearTimeout(slowHintTimer.current)
    slowHintTimer.current = undefined
    setWaitHint(null)
  }
  const startWaitHint = () => {
    window.clearTimeout(slowHintTimer.current)
    slowHintTimer.current = window.setTimeout(() => {
      setWaitHint('学生还在想这句话，请稍等…')
    }, 8000)
  }

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current)
      window.clearTimeout(slowHintTimer.current)
    },
    [],
  )

  useEffect(() => {
    setSoundMuted(!soundOn)
  }, [soundOn])

  // 输入框随内容微调高度（60px ~ 120px）
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(120, Math.max(60, el.scrollHeight))}px`
  }, [text])

  // 自定义课题：进入课堂后、开始操作前，让 AI 真正拆出专属定义与 3 个隐藏考点
  useEffect(() => {
    if (preparedRef.current || session.topicKind !== 'custom') return
    if (ai.status === 'checking') return
    let alive = true
    const prepare = async () => {
      if (ai.status === 'online') {
        try {
          const next = await requestTopicBreakdown(session.topicTitle, session.customRaw, {
            name: persona.name,
            tagline: persona.tagline,
          })
          if (!alive) return
          setTopic(next)
          setGame(openLesson(next, session))
        } catch {
          if (alive) showToast('备课请求暂时中断，这节课先用本地提纲。')
        }
      }
      if (alive) { preparedRef.current = true; setPreparing(false) }
    }
    void prepare()
    return () => {
      alive = false
    }
  }, [ai.status, session])

  // 通关后先进行「出师反考」：批改学生的错题作业，批对才发战报
  useEffect(() => {
    if (game.status !== 'won' || homeworkRequestedRef.current || ai.status === 'checking') return
    homeworkRequestedRef.current = true
    setHomeworkOpen(true)
    if (homework) return
    const local = getMockHomework(game.topic, collectIdRef.current)
    if (ai.status !== 'online') {
      setHomework(local)
      return
    }
    setHomeworkLoading(true)
    requestHomework(game)
      .then((quiz) => setHomework(quiz))
      .catch(() => {
        setHomework(local)
        showToast('AI 出题没成功，先用本地经典错题考你')
      })
      .finally(() => setHomeworkLoading(false))
  }, [game.status, game.topic, ai.status])

  // 反考通过后：撒花 + 战报 + 自动归档
  useEffect(() => {
    if (game.status !== 'won' || !homeworkPassed) return
    setReportOpen(true)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      confetti({ particleCount: 45, spread: 65, colors: ['#f0d28b', '#61937a', '#c67651'], disableForReducedMotion: true })
    }
  }, [game.status, homeworkPassed])

  useEffect(() => {
    if (game.status === 'lost') setFailOpen(true)
  }, [game.status])

  const report = game.status === 'won' ? {
    ...makeReport(game, homeworkPassed), id: collectIdRef.current,
    assignmentDate: session.assignment?.date,
    markedHomework: homework && homeworkPassed ? { question: homework.question, answer: homework.studentAnswer, comment: markComment, reason: homework.trapPoint } : undefined,
    assignmentMet: session.assignment ? game.turns <= session.assignment.limit : undefined,
  } : null

  useEffect(() => {
    if (preparing || thinking) return
    const keep = game.status === 'playing' || (game.status === 'won' && !homeworkPassed)
    const ok = writeBookmark(keep ? { session, game, id: collectIdRef.current, draft: text, homework } : null, game.mix)
    if (!ok && !storageWarned.current) {
      storageWarned.current = true
      showToast('浏览器没有保存续课位置，本节课仍可继续。')
    }
  }, [session, game, text, thinking, preparing, homeworkPassed, homework])

  useEffect(() => {
    if (game.status === 'won' && homeworkPassed && report) setSaved(saveReport(report))
  }, [game.status, homeworkPassed])

  const unlockedCount = game.unlocked.filter(Boolean).length
  const finished = game.status !== 'playing'

  const buildCollectPayload = (
    rating: 'up' | 'down' | null,
    allowCollect: boolean,
  ): CollectPayload => {
    if (!collectIdRef.current) {
      collectIdRef.current = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    }
    const { grade } = buildReport(game)
    return {
      id: collectIdRef.current,
      topicId: topic.id,
      topicTitle: topic.title,
      subject: topic.subject,
      topicKind: session.topicKind,
      personaId: session.personaId,
      personaName: className,
      won: game.status === 'won',
      turns: game.turns,
      unlockTurns: game.unlockTurns,
      points: topic.points.map((point, index) => ({
        text: point.text,
        unlockTurn: game.unlockTurns[index] ?? 0,
      })),
      usedTool: Object.values(game.toolsUsed).some(Boolean),
      bestQuote: allowCollect ? game.bestQuote : '',
      recap: allowCollect ? game.recap : '',
      grade,
      rating,
      allowCollect,
    }
  }

  // 每局结束（通关或失败）自动匿名归档一次，形成数据回流
  useEffect(() => {
    if (game.status === 'playing' || autoCollectedRef.current) return
    // 通关局等反考批改通过后再归档
    if (game.status === 'won' && !homeworkPassed) return
    autoCollectedRef.current = true
    postCollect(buildCollectPayload(null, false))
      .then((where) =>
        showToast(
          where === 'server' ? '课堂统计已保存' : '课堂统计已保存在本机',
        ),
      )
      .catch(() => {})
  }, [game.status, homeworkPassed])

  // 学生语音朗读
  useEffect(() => {
    if (!speakOn) return
    if (!('speechSynthesis' in window)) return
    const students = game.messages.filter(m => m.role === 'student')
    const seen = students.findIndex(m => m.id === spokenRef.current)
    const batch = seen >= 0 ? students.slice(seen + 1) : students.slice(game.mix ? -2 : -1)
    if (!batch.length) return
    spokenRef.current = batch[batch.length - 1].id
    window.speechSynthesis.cancel()
    for (const m of batch) {
      const name = game.mix && m.speakerId ? personaMap[m.speakerId].name + '说，' : ''
      const utterance = new SpeechSynthesisUtterance(name + m.text.replace(/（[^）]*）/g, '').slice(0, 220))
      utterance.lang = 'zh-CN'
      utterance.rate = 1.04
      window.speechSynthesis.speak(utterance)
    }
  }, [game.messages, speakOn])

  useEffect(
    () => () => {
      try {
        recognitionRef.current?.abort()
      } catch {
        /* 忽略 */
      }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    },
    [],
  )

  const handleFeedback = (rating: 'up' | 'down' | null, allowCollect: boolean) =>
    postCollect(buildCollectPayload(rating, allowCollect))

  const toggleListening = () => {
    if (finished) {
      showToast('这节课已经下课了，先看看战报吧')
      return
    }
    if (listening) {
      recognitionRef.current?.stop()
      return
    }

    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      showToast('当前浏览器不支持语音识别，请直接打字')
      return
    }

    const recognition = new Ctor()
    recognition.lang = 'zh-CN'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (!result) continue
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) finalText += transcript
        else interimText += transcript
      }
      if (finalText) speechBaseRef.current += finalText
      setText((speechBaseRef.current + interimText).slice(0, 500))
    }
    recognition.onerror = (event) => {
      setListening(false)
      showToast(
        event.error === 'not-allowed'
          ? '麦克风权限被拒绝，请在浏览器里允许后重试'
          : '没听清，再点一次麦克风试试',
      )
    }
    recognition.onend = () => setListening(false)

    speechBaseRef.current = text.trim() ? `${text.trim()} ` : ''
    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
      showToast('开始收音，再点一次麦克风结束')
    } catch {
      setListening(false)
      showToast('语音识别启动失败，请直接打字')
    }
  }

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      showToast('当前浏览器不支持语音朗读，请直接看文字')
      return
    }
    const next = !speakOn
    setSpeakOn(next)
    if (!next) window.speechSynthesis.cancel()
    showToast(next ? '已开启学生语音朗读' : '已关闭学生语音朗读')
  }

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundMuted(!next)
    if (next) playUnlock()
    showToast(next ? '课堂音效已开启' : '课堂音效已静音')
  }

  const playResultSounds = (previous: GameState, next: GameState) => {
    const gained =
      next.unlocked.filter(Boolean).length > previous.unlocked.filter(Boolean).length
    if (next.status === 'won') playWin()
    else if (gained) playUnlock()
    if (next.patience < previous.patience) playPenalty()
  }

  const send = async () => {
    if (finished || thinking || preparing || ai.status === 'checking') return
    const content = text.trim()
    if (!content) {
      showToast('先写一句大白话，再按发送')
      return
    }
    if (listening) recognitionRef.current?.stop()
    const base = game
    setText('')

    // 乐观更新：这一秒就把老师的话挂上黑板，判定标签等结果回来再补
    const queued = queueTeacherMessage(base, content)
    const attendance = listenersFor(base)
    if (base.seats) queued.state.messages[queued.state.messages.length - 1].listeners = attendance.map(s => s.personaId)
    setGame(queued.state)
    setThinking(true)
    startWaitHint()
    try {
      let next: GameState
      if (base.seats) {
        let results: Partial<Record<PersonaId, AiTurnResult>> = {}
        if (ai.status === 'online') {
          const learners = attendance.map(s => studentView(base, s))
          results = await requestPairTurn(base, learners, content).catch(() => ({}))
          const missing = attendance.filter(s => !results[s.personaId])
          if (missing.length) showToast(missing.map(s => personaMap[s.personaId].name).join('、') + '本次使用离线回应。')
        }
        next = finishPairTurn(base, content, queued.messageId, results)
      } else {
        let result: AiTurnResult | undefined
        if (ai.status === 'online') {
          try { result = await requestAiTurn(base, content) }
          catch { showToast('连线暂时中断，这一轮使用离线回应。') }
        }
        next = result ? applyAiTurn(base, content, result, queued.messageId)
          : tryFixSketch(base, content, queued.messageId) ?? submitTeacherMessage(base, content, queued.messageId)
      }
      playResultSounds(base, next)
      setGame(next)
    } catch {
      setGame(base)
      setText(content)
      showToast('这轮讲解还没记上，内容已放回输入框。')
    } finally {
      clearWaitHint()
      setThinking(false)
    }
  }

  const probe = async (id: PersonaId = session.personaId) => {
    const seat = game.seats?.find(s => s.personaId === id)
    const pupil = seat ? studentView(game, seat) : game
    if (finished || preparing || thinking || !pupil.turns || pupil.lastProbeTurn === pupil.turns) return
    setThinking(true)
    startWaitHint()
    let reply = localTeachback(pupil)
    try {
      if (ai.status === 'online') reply = await requestTeachback(pupil)
    } catch {
      showToast('连线暂时中断，这次抽问使用本地课堂记录。')
    } finally {
      setGame(current => ({ ...current,
        lastProbeTurn: current.seats ? current.lastProbeTurn : current.turns,
        seats: current.seats?.map(s => s.personaId === id ? { ...s, lastProbeTurn: s.turns } : s),
        messages: [...current.messages, { id: cryptoId(), role: 'student', speakerId: id, text: reply, mood: 'thinking',
          tags: [{ label: '随堂抽问', tone: 'info' }] }],
      }))
      clearWaitHint()
      setThinking(false)
    }
  }

  const handleTool = async (tool: ToolId) => {
    if (thinking) {
      showToast('等学生把这句听完再用道具')
      return
    }
    if (finished) {
      showToast('这节课已经结束了，先看看战报吧')
      return
    }
    if (game.toolsUsed[tool]) {
      showToast('这件道具本局已经用完了')
      return
    }

    const seat = listenersFor(game)[0]
    const pupil = seat ? studentView(game, seat) : game
    const res = applyTool(pupil, tool)
    const toolStudent = personaMap[pupil.personaId].name
    setGame(seat ? { ...game, toolsUsed: res.state.toolsUsed,
      seats: game.seats?.map(s => s === seat ? { ...s, mood: res.state.mood } : s),
      messages: [...game.messages, ...res.state.messages.slice(pupil.messages.length)],
    } : res.state)
    if (res.panel) {
      setPanel(res.panel)
      return
    }

    // 「换个问法」：AI 在线时结合当前对话重新生成生活化问题；失败则保留本地备用问题
    if (tool === 'rephrase' && ai.status === 'online') {
      setThinking(true)
      startWaitHint()
      try {
        const question = await requestRephrase(pupil)
        setGame((current) => {
          const messages = [...current.messages]
          for (let i = messages.length - 1; i >= 0; i -= 1) {
            if (messages[i].role === 'student') {
              messages[i] = {
                ...messages[i],
                text: `（${toolStudent}换了个姿势）那换个问法：${question}`,
              }
              break
            }
          }
          return { ...current, messages }
        })
        showToast('AI 学生换了个更接地气的角度')
      } catch {
        showToast('AI 换个问法没成功，先用本地备用问题')
      } finally {
        clearWaitHint()
        setThinking(false)
      }
      return
    }

    showToast(`${toolStudent}换了个角度重新发问`)
  }

  const restart = () => {
    recognitionRef.current?.stop()
    setGame(openLesson(topic, session))
    setText('')
    setPanel(null)
    setReportOpen(false)
    setFailOpen(false)
    setSaved(false)
    setMarkComment('')
    setHomework(null)
    setHomeworkOpen(false)
    setHomeworkPassed(false)
    setHomeworkLoading(false)
    homeworkRequestedRef.current = false
    collectIdRef.current = cryptoId()
    autoCollectedRef.current = false
  }

  const handleSave = () => {
    if (!report) return
    const ok = saveReport(report)
    setSaved(ok)
    showToast(ok ? '战报已存入浏览器本地' : '保存失败：浏览器可能禁用了 localStorage')
  }

  const assignment = session.assignment
  const lostStudent = game.seats?.find(s => s.status === 'lost')?.personaId ?? session.personaId
  const interactionLocked = thinking || preparing || ai.status === 'checking'
  return (
    <div className="school classroom">
      <header className="school-header"><div className="header-inner">
        <button className="back-link" disabled={thinking} onClick={onExit}><ArrowLeft size={17}/> 备课桌</button>
        <span className="class-brand"><BookOpen size={18}/> 笨蛋学生开窍了</span>
        <div className="class-settings"><button className="icon-key" onClick={toggleSound} aria-label="课堂音效" aria-pressed={soundOn}>{soundOn ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
        <button className="icon-key" onClick={toggleSpeak} aria-label="朗读学生发言" aria-pressed={speakOn}><AudioLines size={18}/></button></div>
      </div></header>
      <main className="room-main">
        <div className="room-title"><div><small>{assignment ? '每日代课 · ' + assignment.title : topic.subject}</small><h1>{topic.title}</h1></div>
          <span className="room-mode">{ai.status === 'online' ? 'DeepSeek 课堂' : ai.status === 'checking' ? '正在连接' : '离线练习'}</span>
        </div>
        <div className="room-grid"><aside className={'lesson-margin' + (game.seats ? ' paired-margin' : '')}>
          {game.seats ? <DeskmateLedger game={game} locked={interactionLocked} probe={probe}/> : <>
          <div className="student-entry"><div className="board-portrait">
            <StudentAvatar personaId={session.personaId} mood={game.mood} className="room-avatar" showOverlay={false}/>
          </div><div><small>本节学生</small><h2>{persona.name}</h2><p>{moodLabels[game.mood]}</p></div></div>
          <div className="lesson-progress"><div><h3>听懂了多少</h3><b>{game.progress}<small>%</small></b></div>
            <progress aria-label="理解进度" value={game.progress} max={100}/>
            <p>{game.masteryReason}</p></div>
          <details className="point-ledger"><summary><span>随堂记录</span><b>{unlockedCount} / 3</b></summary>
            <ol>{topic.points.map((p, i) => <li key={p.id}>{game.unlocked[i] ? <Check size={16}/> : <Pencil size={15}/>}<span>{game.unlocked[i] ? p.text : '要点 ' + (i + 1) + (game.pointMastery[i] ? ' · 正在理解' : ' · 还没讲透')}（{game.pointMastery[i]}/30）</span></li>)}</ol><p className="probe-note">串联三个要点 · {game.synthesisScore}/10</p></details>
          <div className="patience"><span>听课耐心</span><strong>{game.patience} / 3</strong></div>
          
          <button className="probe-key" onClick={() => probe()} disabled={finished || interactionLocked || !game.turns || game.lastProbeTurn === game.turns}><Hand size={16}/>随堂抽问</button>
          <p className="probe-note">{!game.turns ? '讲过一轮，就能让学生自己说一遍。' : game.lastProbeTurn === game.turns ? '这一轮已抽问，下一轮可以再听。' : '听听学生会说什么，不消耗讲解轮次。'}</p>
          </>}
          {assignment && <p className="daily-target"><CalendarDays size={15}/> {game.turns > assignment.limit ? '已超过代课目标，可继续讲完' : '代课目标 · ' + assignment.limit + ' 轮内教会学生'}</p>}
        </aside>
        <div className="lesson-page">
          <DialogueBoard personaId={session.personaId} messages={game.messages} turn={game.turns} thinking={thinking} waitHint={waitHint}/>
          <div className="composer">
            {game.seats && <div className="pair-audience" role="group" aria-label="讲解对象"><span>讲给</span>
              <button aria-pressed={game.audience === 'both'} disabled={interactionLocked || finished} onClick={() => setGame(g => ({ ...g, audience: 'both' }))}>同桌两人</button>
              {game.seats.map(s => <button key={s.personaId} aria-pressed={game.audience === s.personaId}
                disabled={interactionLocked || finished || s.status === 'won'} onClick={() => setGame(g => ({ ...g, audience: s.personaId }))}>{personaMap[s.personaId].name}</button>)}</div>}
            <div className="tools-line">{tools.map(({id, name, icon: Icon}) => <button key={id} title={game.toolsUsed[id] ? '本节已使用' : name} disabled={finished || interactionLocked || game.toolsUsed[id]} onClick={() => handleTool(id)}><Icon size={14}/>{name}{game.toolsUsed[id] && <Check size={12}/>}</button>)}</div>
            <label className="sr-only" htmlFor="explain">你的讲解</label><textarea id="explain" ref={textareaRef} value={text} maxLength={500} onChange={e => setText(e.target.value)}
              disabled={finished || interactionLocked} onKeyDown={e => { if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }}
              placeholder={finished ? '这节课已经下课了。' : unlockedCount === 3 ? '把三个要点连起来，再讲一遍。' : '回应学生的疑问，从一个小例子讲起…'}/>
            <div className="composer-bottom"><button className="text-key" onClick={toggleListening} aria-pressed={listening} disabled={interactionLocked || finished}><Mic size={15}/>{listening ? '停止收音' : '语音输入'}</button>
              <span>{text.length} / 500</span>{finished ? <button className="green-key" onClick={() => game.status === 'lost' ? restart() : homeworkPassed ? setReportOpen(true) : setHomeworkOpen(true)}>{game.status === 'lost' ? '再讲一次' : homeworkPassed ? '看课堂手记' : '批改作业'}</button> :
              <button className="green-key" onClick={send} disabled={interactionLocked || !text.trim()}>讲给学生听 <Send size={15}/></button>}</div>
          </div>
        </div></div>
      </main>
      {preparing && (
        <div className="fixed inset-0 z-[75] grid place-items-center bg-canvas/85 p-6 backdrop-blur-sm">
          <div className="w-full max-w-sm animate-modal-in rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-modal">
            <Loader2 size={24} className="mx-auto animate-spin text-cobalt" />
            <p className="mt-3 text-base font-semibold text-ink">正在准备这节课</p>
            <p className="mt-1.5 text-xs leading-6 text-ink-secondary">
              正在为「{session.topicTitle}」生成精简定义和 3 个隐藏考点，请稍候……
            </p>
          </div>
        </div>
      )}

      {/* 道具弹窗 */}
      <ToolSheet panel={panel} onClose={() => setPanel(null)} />

      {/* 出师反考：批改学生作业 */}
      {homeworkOpen && !homeworkPassed && (
        <HomeworkCheckModal
          quiz={homework}
          loading={homeworkLoading}
          personaName={className}
          topicTitle={topic.title}
          onLater={onExit}
          onPass={(comment) => {
            setMarkComment(comment)
            setHomeworkOpen(false)
            setHomeworkPassed(true)
          }}
        />
      )}

      {/* 通关战报 */}
      {report && reportOpen && (
        <ReportCard
          report={report}
          saved={saved}
          onSave={handleSave}
          onRestart={restart}
          onExit={onExit}
          onClose={() => setReportOpen(false)}
          onFeedback={handleFeedback}
        />
      )}

      {/* 翻车弹窗 */}
      {failOpen && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-zinc-950/45 p-4 backdrop-blur-sm"
          onClick={() => setFailOpen(false)}
        >
          <div
            className="w-full max-w-sm animate-modal-in rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto grid h-24 w-24 place-items-center rounded-2xl border border-zinc-200 bg-zinc-950">
              <StudentAvatar
                personaId={lostStudent}
                mood="dizzy"
                className="h-22 w-22"
                showOverlay={false}
              />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-ink">{personaMap[lostStudent].name}彻底听晕了</h2>
            <p className="mt-1.5 text-xs leading-6 text-ink-secondary">
              耐心值已清零，本节课提前结束。专业术语过多或直接照念定义，都会让对方丧失耐心。
            </p>
            <div className="mt-5 grid gap-2">
              <button onClick={restart} className="btn-primary w-full">
                <RefreshCw size={15} />
                再讲一次
              </button>
              <button onClick={onExit} className="btn-secondary w-full">
                更换学生或课题
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-6">
          <div role="status" className="animate-enter rounded-full bg-ink px-4 py-2 text-xs font-medium text-white">
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}
