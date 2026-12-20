import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Heart,
  Loader2,
  Lock,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { AiStatus } from '../hooks/useAiStatus'

interface Props {
  topicTitle: string
  progress: number
  pointMastery: [number, number, number]
  synthesisScore: number
  lastProgressDelta: number
  masteryReason: string
  patience: number
  maxPatience: number
  unlocked: boolean[]
  pointTitles: string[]
  soundOn: boolean
  onToggleSound: () => void
  aiStatus: AiStatus
  aiModel: string
  won: boolean
  onOpenReport: () => void
  onExit: () => void
}

/** 顶部状态栏：返回 + 课题 + 4段式真实开窍度评估条 + 耐心 + 考点 + 音效 + AI 状态 */
export default function StatusBar({
  topicTitle,
  progress,
  pointMastery,
  synthesisScore,
  lastProgressDelta,
  masteryReason,
  patience,
  maxPatience,
  unlocked,
  pointTitles,
  soundOn,
  onToggleSound,
  aiStatus,
  aiModel,
  won,
  onOpenReport,
  onExit,
}: Props) {
  const [detailOpen, setDetailOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!detailOpen) return
    const handleOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setDetailOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [detailOpen])

  const segments = [
    { label: '考点 1', value: pointMastery[0], max: 30, done: unlocked[0] },
    { label: '考点 2', value: pointMastery[1], max: 30, done: unlocked[1] },
    { label: '考点 3', value: pointMastery[2], max: 30, done: unlocked[2] },
    { label: '贯通', value: synthesisScore, max: 10, done: synthesisScore >= 10 },
  ]

  return (
    <header className="sheet-card relative z-40 flex h-14 animate-enter items-center gap-2.5 px-3 sm:gap-3.5 sm:px-4">
      {/* 左侧：返回 + 课题 */}
      <button
        onClick={onExit}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-ink-secondary transition hover:border-zinc-300 hover:bg-zinc-100 hover:text-ink"
        title="返回选课大厅"
      >
        <ArrowLeft size={13} />
        <span className="hidden sm:inline">返回</span>
      </button>

      <div className="hidden max-w-[180px] items-center gap-1.5 truncate border-l border-zinc-200 pl-3 lg:flex">
        <span className="text-[11px] text-ink-muted">课题</span>
        <span className="truncate text-xs font-semibold text-ink">{topicTitle}</span>
      </div>

      {/* 中间：分段式真实掌握度进度条 + 点击查看 DeepSeek 评估明细 */}
      <div className="relative min-w-0 flex-1" ref={popoverRef}>
        <button
          type="button"
          onClick={() => setDetailOpen((open) => !open)}
          className="group flex w-full items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-1.5 text-left transition hover:border-zinc-300 hover:bg-white"
          title="点击查看 DeepSeek 对学生掌握度的实时评估"
        >
          <span className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-ink-secondary sm:inline-flex">
            <Sparkles size={12} className="text-cobalt" />
            开窍度
          </span>

          {/* 4 段式掌握度条：30% + 30% + 30% + 10% */}
          <div className="grid min-w-[76px] flex-1 grid-cols-[3fr_3fr_3fr_1.4fr] gap-1">
            {segments.map((seg) => {
              const pct = Math.min(100, Math.round((seg.value / seg.max) * 100))
              return (
                <div
                  key={seg.label}
                  className="h-2 overflow-hidden rounded-full bg-zinc-200/80"
                >
                  <div
                    className={`h-full rounded-full transition-[width,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      seg.done
                        ? 'bg-emerald'
                        : pct > 0
                          ? 'bg-cobalt'
                          : 'bg-transparent'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="tabular-nums text-xs font-semibold text-ink">{progress}%</span>
            {lastProgressDelta > 0 && (
              <span className="tabular-nums hidden rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 md:inline">
                +{lastProgressDelta}%
              </span>
            )}
            <ChevronDown
              size={12}
              className={`text-ink-muted transition-transform ${detailOpen ? 'rotate-180' : ''}`}
            />
          </div>
        </button>

        {/* DeepSeek 开窍度评估明细浮层 */}
        {detailOpen && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 min-w-[290px] max-w-[420px] animate-modal-in rounded-2xl border border-zinc-200 bg-white p-4 shadow-modal sm:left-auto sm:right-auto sm:w-[380px]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Sparkles size={13} className="text-cobalt" />
                {aiStatus === 'online' ? 'DeepSeek 掌握度评估' : '掌握度实时评估'}
              </span>
              <span className="tabular-nums rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-ink">
                总开窍度 {progress}%
              </span>
            </div>

            <p className="mt-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs leading-5 text-ink-secondary">
              {masteryReason}
            </p>

            <div className="mt-3 space-y-2.5">
              {pointMastery.map((score, idx) => {
                const isDone = unlocked[idx]
                const pct = Math.min(100, Math.round((score / 30) * 100))
                return (
                  <div key={idx}>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-1.5 truncate font-medium text-ink">
                        {isDone ? (
                          <Check size={12} className="shrink-0 text-emerald-600" />
                        ) : (
                          <Lock size={11} className="shrink-0 text-ink-muted" />
                        )}
                        <span className="truncate">
                          {isDone ? pointTitles[idx] : `隐藏考点 0${idx + 1}（讲透后解锁）`}
                        </span>
                      </span>
                      <span className="tabular-nums shrink-0 text-ink-muted">{score}/30</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isDone ? 'bg-emerald' : 'bg-cobalt'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}

              <div className="border-t border-zinc-100 pt-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-ink">融会贯通（串联三点）</span>
                  <span className="tabular-nums text-ink-muted">{synthesisScore}/10</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-emerald transition-all duration-500"
                    style={{ width: `${Math.min(100, synthesisScore * 10)}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-ink-muted">
              开窍度仅根据学生是否真正学会来提升，闲聊与刷屏不会加分。
            </p>
          </div>
        )}
      </div>

      {/* 右侧：耐心 + 考点 + 音效 + AI 状态 */}
      <div className="flex shrink-0 items-center gap-2">
        <div
          className="flex items-center gap-0.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2 py-1"
          title={`学生耐心 ${patience}/${maxPatience}`}
        >
          {Array.from({ length: maxPatience }).map((_, i) => (
            <Heart
              key={i}
              size={13}
              strokeWidth={2.2}
              className={i < patience ? 'text-rose' : 'text-zinc-300'}
              fill={i < patience ? '#EF4444' : 'transparent'}
            />
          ))}
        </div>

        <div className="hidden items-center gap-1 sm:flex">
          {unlocked.map((isOpen, i) => (
            <span
              key={i}
              title={isOpen ? pointTitles[i] : '隐藏考点未解锁'}
              className={`grid h-5 w-5 place-items-center rounded-md border text-[10px] transition-all ${
                isOpen
                  ? 'border-emerald-500/40 bg-emerald-50 text-emerald-600'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-400'
              }`}
            >
              {isOpen ? <Check size={11} strokeWidth={3} /> : <Lock size={10} />}
            </span>
          ))}
        </div>

        <button
          onClick={onToggleSound}
          className={`grid h-8 w-8 place-items-center rounded-lg border transition ${
            soundOn
              ? 'border-zinc-200 bg-white text-ink hover:bg-zinc-50'
              : 'border-zinc-200/70 bg-zinc-50 text-zinc-400 hover:text-ink'
          }`}
          title={soundOn ? '点击静音' : '点击开启音效'}
          aria-label={soundOn ? '静音' : '开启音效'}
        >
          {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>

        <span
          className="hidden items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-ink-secondary sm:inline-flex"
          title={
            aiStatus === 'online'
              ? '真实 AI 学生已连接'
              : aiStatus === 'checking'
                ? '正在检测本地 AI 服务'
                : '离线演示模式'
          }
        >
          {aiStatus === 'checking' ? (
            <Loader2 size={11} className="animate-spin text-cobalt" />
          ) : (
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                aiStatus === 'online' ? 'bg-emerald' : 'bg-zinc-400'
              }`}
            />
          )}
          <span className="hidden lg:inline">
            {aiStatus === 'online' ? aiModel || 'AI 在线' : aiStatus === 'checking' ? '连接中' : '离线'}
          </span>
        </span>

        {won && (
          <button
            onClick={onOpenReport}
            className="btn-primary h-8 px-3 py-0 text-xs"
            title="查看结业战报"
          >
            <Trophy size={13} />
            <span className="hidden sm:inline">战报</span>
          </button>
        )}
      </div>
    </header>
  )
}
