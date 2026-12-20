import { useState } from 'react'
import { ArrowRight, Download, RotateCcw } from 'lucide-react'
import DeskDialog from './DeskDialog'
import type { Report } from '../types'

interface Props {
  report: Report
  saved: boolean
  onSave: () => void
  onRestart: () => void
  onExit: () => void
  onClose: () => void
  onFeedback: (
    rating: 'up' | 'down' | null,
    allowCollect: boolean,
  ) => Promise<'server' | 'local'>
}

const gradeMeta: Record<Report['grade'], { color: string; bg: string; label: string }> = {
  S: { color: '#D97706', bg: '#FEF3C7', label: '金牌小老师' },
  A: { color: '#059669', bg: '#D1FAE5', label: '优秀小老师' },
  B: { color: '#46684f', bg: '#ecebde', label: '合格小老师' },
}

/* ------------------------------ 战报海报（Canvas 现代编辑风） ------------------------------ */

const POSTER_W = 1080
const POSTER_H = 1440
const POSTER_SANS = '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif'

function posterRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}

function wrapPosterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of [...text]) {
    if (char === '\n') {
      lines.push(current)
      current = ''
      continue
    }
    const test = current + char
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = char
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines

  const visible = lines.slice(0, maxLines)
  visible[maxLines - 1] = `${visible[maxLines - 1].slice(0, -2)}…`
  return visible
}

function buildPosterDataUrl(
  report: Report,
  meta: { color: string; bg: string; label: string },
): string {
  const canvas = document.createElement('canvas')
  canvas.width = POSTER_W
  canvas.height = POSTER_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 不可用')
  ctx.textBaseline = 'top'

  // 浅灰建筑底色
  ctx.fillStyle = '#f7f6f0'
  ctx.fillRect(0, 0, POSTER_W, POSTER_H)

  // 主白卡片
  posterRect(ctx, 40, 40, POSTER_W - 80, POSTER_H - 80, 32)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#E4E4E7'
  ctx.stroke()

  // 页眉
  ctx.fillStyle = '#46684f'
  ctx.font = `600 22px ${POSTER_SANS}`
  ctx.fillText('笨蛋学生开窍了', 88, 96)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#71717A'
  ctx.font = `500 22px ${POSTER_SANS}`
  ctx.fillText(report.date, POSTER_W - 88, 96)
  ctx.textAlign = 'left'

  // 主标题
  ctx.fillStyle = '#224636'
  ctx.font = `700 64px ${POSTER_SANS}`
  ctx.fillText('结课手记', 88, 150)
  ctx.fillStyle = '#52525B'
  ctx.font = `500 30px ${POSTER_SANS}`
  ctx.fillText(`${report.personaName} × ${report.topicTitle}`, 88, 236)

  // 评级徽章
  posterRect(ctx, POSTER_W - 268, 146, 180, 140, 24)
  ctx.fillStyle = meta.bg
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.fillStyle = meta.color
  ctx.font = `700 72px ${POSTER_SANS}`
  ctx.fillText(report.grade, POSTER_W - 178, 162)
  ctx.font = `600 20px ${POSTER_SANS}`
  ctx.fillText(meta.label, POSTER_W - 178, 246)
  ctx.textAlign = 'left'

  // 分割线
  ctx.strokeStyle = '#F4F4F5'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(88, 330)
  ctx.lineTo(POSTER_W - 88, 330)
  ctx.stroke()

  // 数据卡
  const stats = [
    { label: '开窍度', value: '100%' },
    { label: '讲课回合', value: `${report.turns}` },
    { label: '剩余耐心', value: `${report.patienceLeft}/3` },
  ]
  stats.forEach((item, index) => {
    const x = 88 + index * 308
    posterRect(ctx, x, 366, 288, 120, 20)
    ctx.fillStyle = '#f7f6f0'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#E4E4E7'
    ctx.stroke()
    ctx.fillStyle = '#224636'
    ctx.font = `700 44px ${POSTER_SANS}`
    ctx.fillText(item.value, x + 28, 390)
    ctx.fillStyle = '#71717A'
    ctx.font = `500 20px ${POSTER_SANS}`
    ctx.fillText(item.label, x + 28, 446)
  })

  // 顿悟复述（深色卡片）
  ctx.fillStyle = '#224636'
  ctx.font = `600 24px ${POSTER_SANS}`
  ctx.fillText(`${report.personaName}的课堂复述`, 88, 532)

  posterRect(ctx, 88, 574, 904, 330, 24)
  ctx.fillStyle = '#224636'
  ctx.fill()

  ctx.fillStyle = '#F4F4F5'
  ctx.font = `400 28px ${POSTER_SANS}`
  wrapPosterText(ctx, report.recap || '……', 824, 5).forEach((line, index) => {
    ctx.fillText(line, 128, 616 + index * 48)
  })

  // 最佳金句
  ctx.fillStyle = '#224636'
  ctx.font = `600 24px ${POSTER_SANS}`
  ctx.fillText('课堂里的一句讲解', 88, 948)

  posterRect(ctx, 88, 990, 904, 210, 24)
  ctx.fillStyle = '#edf0e3'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#cbd4c0'
  ctx.stroke()

  ctx.fillStyle = '#334e3b'
  ctx.font = `500 28px ${POSTER_SANS}`
  const quoteText =
    report.bestQuote || '这一局靠逻辑拆解讲通了，下次试试生活化比喻，会更省力。'
  wrapPosterText(ctx, quoteText, 824, 3).forEach((line, index) => {
    ctx.fillText(line, 128, 1030 + index * 46)
  })

  // 页脚
  ctx.strokeStyle = '#E4E4E7'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(88, 1272)
  ctx.lineTo(POSTER_W - 88, 1272)
  ctx.stroke()
  ctx.fillStyle = '#71717A'
  ctx.font = `500 20px ${POSTER_SANS}`
  ctx.fillText('笨蛋学生开窍了 · 三个隐藏考点全部解锁', 88, 1304)
  ctx.textAlign = 'right'
  ctx.fillText(meta.label, POSTER_W - 88, 1304)
  ctx.textAlign = 'left'

  return canvas.toDataURL('image/png')
}

function downloadPoster(
  report: Report,
  meta: { color: string; bg: string; label: string },
) {
  const dataUrl = buildPosterDataUrl(report, meta)
  const link = document.createElement('a')
  link.download = `笨蛋学生开窍了-战报-${report.grade}-${report.topicTitle}.png`
  link.href = dataUrl
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export default function ReportCard({
  report,
  saved,
  onSave,
  onRestart,
  onExit,
  onClose,
  onFeedback,
}: Props) {
  const meta = gradeMeta[report.grade]
  const [rating, setRating] = useState<'up' | 'down' | null>(null)
  const [allowCollect, setAllowCollect] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedbackTip, setFeedbackTip] = useState('')
  const [posterTip, setPosterTip] = useState('')

  const handleRate = async (value: 'up' | 'down') => {
    if (submitting) return
    setRating(value)
    setSubmitting(true)
    try {
      const where = await onFeedback(value, allowCollect)
      setFeedbackTip(
        where === 'server'
          ? allowCollect
            ? '已匿名收录进教研语料库，感谢反馈'
            : '反馈已提交（本局金句未收录）'
          : '已保存在本地（离线演示）',
      )
    } catch {
      setFeedbackTip('反馈提交失败，但不影响战报保存')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAllowChange = async (checked: boolean) => {
    if (submitting) return
    setSubmitting(true)
    setAllowCollect(checked)
    try {
      await onFeedback(rating, checked)
      setFeedbackTip(checked ? '已开启匿名收录，金句会进入讲解摘录' : '已撤回，本局金句不会公开')
    } catch {
      setAllowCollect(!checked)
      setFeedbackTip('未能更新收录设置，请再试一次。')
    } finally {
      setSubmitting(false)
    }
  }

  const handleExportPoster = () => {
    try {
      downloadPoster(report, meta)
      setPosterTip('海报已生成，可在下载文件夹查看')
    } catch {
      setPosterTip('当前浏览器不支持导出海报，请换 Chrome / Edge 试试')
    }
  }

  return <DeskDialog wide title="结课手记" onClose={onClose} closeLabel="关闭战报">
    <div className="report-heading"><span className="report-stamp">{report.grade}</span><div><h3>{report.topicTitle}</h3><p>{report.personaName} · {report.turns} 轮讲解 · 剩余耐心 {report.patienceLeft}/3</p><small>{report.date}</small></div></div>
    {report.assignmentDate && <p className="assignment-result">{report.assignmentMet ? '每日代课 · 六轮内达标' : '每日代课 · 已讲完，超过六轮目标'}</p>}
    <h3 className="paper-label">学生自己说了一遍</h3><blockquote className="paper-quote">{report.recap}</blockquote>
    {report.bestQuote && <><h3 className="paper-label">课堂里的一句讲解</h3><p>{report.bestQuote}</p></>}
    <details className="report-fold"><summary>复习建议与课后反馈</summary>
      <ul>{report.blindSpots.map(spot => <li key={spot}>{spot}</li>)}</ul>
      <div className="judgment-keys">{(['up','down'] as const).map(v => <button key={v} className="paper-key" aria-pressed={rating === v} disabled={submitting} onClick={() => handleRate(v)}>{v === 'up' ? '这节课有帮助' : '还需改进'}</button>)}</div>
      <label className="collect-choice"><input type="checkbox" disabled={submitting} checked={allowCollect} onChange={e => handleAllowChange(e.target.checked)}/> 将我的讲解和学生复述匿名收录到教研室</label>
      {feedbackTip && <p role="status">{feedbackTip}</p>}
    </details>
    <div className="report-actions"><button className="paper-key" onClick={handleExportPoster}><Download size={15}/>导出手记图片</button>
      <button className="paper-key" onClick={onRestart}><RotateCcw size={15}/>再教一次</button>
      <button className="green-key" onClick={onExit}>回备课桌 <ArrowRight size={15}/></button></div>
    {saved ? <p className="paper-meta">已存入本机的教学手记</p> : <button className="text-key" onClick={onSave}>重试保存手记</button>}
    {posterTip && <p role="status">{posterTip}</p>}
  </DeskDialog>
}
