import { useEffect, useState } from 'react'
import { ArrowRight, Check, Loader2, RotateCcw, X } from 'lucide-react'
import DeskDialog from './DeskDialog'
import { localFinalQuiz, requestFinalQuiz } from '../game/ai'
import type { FinalQuiz, GameState, Report, Topic } from '../types'

interface Props {
  report: Report
  topic: Topic
  game: GameState
  aiOnline: boolean
  onRestart: () => void
  onExit: () => void
  onClose: () => void
}

const gradeLabel: Record<Report['grade'], string> = {
  S: '金牌小老师',
  A: '优秀小老师',
  B: '合格小老师',
}

export default function ReportCard({ report, topic, game, aiOnline, onRestart, onExit, onClose }: Props) {
  const [quiz, setQuiz] = useState<FinalQuiz[] | null>(null)
  const [quizFromAi, setQuizFromAi] = useState(false)
  const [picked, setPicked] = useState<(number | null)[]>([null, null, null])

  useEffect(() => {
    let alive = true
    if (!aiOnline) {
      setQuiz(localFinalQuiz(topic))
      return
    }
    requestFinalQuiz(game)
      .then(items => { if (alive) { setQuiz(items); setQuizFromAi(true) } })
      .catch(() => { if (alive) setQuiz(localFinalQuiz(topic)) })
    return () => { alive = false }
    // 只在打开结课总结时出一次题
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const answered = picked.filter(p => p !== null).length
  const correct = quiz ? picked.filter((p, i) => p === quiz[i].answer).length : 0

  return <DeskDialog wide title="结课总结" onClose={onClose} closeLabel="关闭结课总结">
    <div className="summary-head">
      <span className="summary-grade">{report.grade}</span>
      <div>
        <h3>{report.topicTitle} · {gradeLabel[report.grade]}</h3>
        <p>{report.personaName}已经听懂了 · {report.turns} 轮讲解 · 剩余耐心 {report.patienceLeft}/3</p>
      </div>
    </div>
    {report.assignmentDate && <p className="assignment-result">{report.assignmentMet ? '每日代课 · 六轮内达标' : '每日代课 · 已讲完，超过六轮目标'}</p>}

    <section className="summary-block">
      <h4>这节课讲清了什么</h4>
      <ol className="summary-points">
        {topic.points.map(point => <li key={point.id}><Check size={16}/><span>{point.text}</span></li>)}
      </ol>
      <p className="summary-official">{topic.official}</p>
    </section>

    <section className="summary-block">
      <h4>{report.personaName}的复述</h4>
      <blockquote className="paper-quote">{report.recap || '这节课还没有留下复述。'}</blockquote>
      {report.bestQuote && <p className="summary-quote">你讲得最好的一句：「{report.bestQuote}」</p>}
      {report.blindSpots.length > 0 && <ul className="summary-tips">{report.blindSpots.map(spot => <li key={spot}>{spot}</li>)}</ul>}
    </section>

    <section className="summary-block">
      <h4>课后小测{quiz && <small>{quizFromAi ? 'AI 现场出题' : '本地题库'} · 答对 {correct}/{quiz.length}</small>}</h4>
      {!quiz && <p className="quiz-loading"><Loader2 size={16} className="animate-spin"/> 正在出题……</p>}
      {quiz?.map((item, qi) => <div className="quiz-item" key={qi}>
        <p className="quiz-question">{qi + 1}. {item.question}</p>
        <div className="quiz-options">
          {item.options.map((option, oi) => {
            const chosen = picked[qi] === oi
            const revealed = picked[qi] !== null
            const cls = revealed && oi === item.answer ? ' right' : chosen ? ' wrong' : ''
            return <button key={oi} className={'quiz-option' + cls} disabled={revealed}
              onClick={() => setPicked(prev => prev.map((p, i) => i === qi ? oi : p))}>
              <span>{'ABC'[oi]}</span>{option}
              {revealed && oi === item.answer && <Check size={15}/>}
              {chosen && oi !== item.answer && <X size={15}/>}
            </button>
          })}
        </div>
        {picked[qi] !== null && <p className="quiz-explain">{picked[qi] === item.answer ? '答对了。' : '再想想。'}{item.explanation}</p>}
      </div>)}
      {quiz && answered === quiz.length && <p className="quiz-result">{correct === quiz.length ? '三道全对，这节课彻底过关了。' : `答对 ${correct} 道，错的那道看看上面的讲解就明白了。`}</p>}
    </section>

    <div className="report-actions">
      <button className="paper-key" onClick={onRestart}><RotateCcw size={15}/>再教一次</button>
      <button className="green-key" onClick={onExit}>回备课桌 <ArrowRight size={15}/></button>
    </div>
  </DeskDialog>
}
