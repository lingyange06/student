import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import type { HomeworkQuiz } from '../types'
import DeskDialog from './DeskDialog'

export default function HomeworkCheckModal({ quiz, loading, personaName, topicTitle, onPass, onLater }: {
  quiz: HomeworkQuiz | null; loading: boolean; personaName: string; topicTitle: string; onPass: (comment: string) => void; onLater: () => void
}) {
  const [judgment, setJudgment] = useState<boolean | null>(null)
  const [comment, setComment] = useState('')
  const [checked, setChecked] = useState(false)
  const [tip, setTip] = useState('')
  function submit() {
    if (!quiz || judgment === null || !comment.trim()) return
    if (judgment !== quiz.isCorrect) { setTip('再核对一下题目的条件和学生的结论。'); return }
    setTip('')
    setChecked(true)
  }
  return <DeskDialog wide title="批改随堂作业" onClose={onLater} closeLabel="稍后批改">
    <p className="paper-meta">{topicTitle} · {personaName}的作业本</p>
    {loading || !quiz ? <p role="status" className="paper-quote">学生正在写下最后一个答案…</p> : <>
      <h3 className="paper-label">题目</h3><p>{quiz.question}</p>
      <h3 className="paper-label">学生的作答</h3><blockquote className="paper-quote">{quiz.studentAnswer}</blockquote>
      {checked ? <section className="marking-result"><h3><Check size={17}/> 批改完成</h3><p>{quiz.trapPoint}</p><p>你的批语 · {comment}</p>
        <button className="green-key" onClick={() => onPass(comment)}>收进教学手记</button></section> : <>
        <div className="judgment-keys">{[true,false].map(correct => <button key={String(correct)} className="paper-key" aria-pressed={judgment === correct} onClick={() => { setJudgment(correct); setTip('') }}>{correct ? '作答正确' : '需要订正'}</button>)}</div>
        <label className="paper-label" htmlFor="mark-comment">写一句批语</label><div className="reason-keys">{quiz.quickReasons.map(reason => <button key={reason} onClick={() => setComment(reason)}>+ {reason}</button>)}</div>
        <textarea className="mark-comment" id="mark-comment" value={comment} maxLength={120} onChange={e => setComment(e.target.value)} placeholder="写下理由，或选用上面的短评。" rows={2}/>
        {tip && <p role="status" className="mark-error">{tip}</p>}<div className="dialog-actions"><button className="green-key" onClick={submit} disabled={judgment === null || !comment.trim()}><Pencil size={15}/>批完了</button></div>
      </>}
    </>}
  </DeskDialog>
}
