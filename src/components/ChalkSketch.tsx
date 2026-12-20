import { AlertTriangle, CheckCircle2, GitBranch } from 'lucide-react'
import type { SketchData } from '../types'

interface Props {
  sketch: SketchData
}

/** 逻辑推演流程图：节点流 + 纠错标记 */
export default function ChalkSketch({ sketch }: Props) {
  const fixed = Boolean(sketch.fixed)

  return (
    <div className="relative rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <GitBranch size={14} className="text-cobalt" />
          {sketch.title}
        </p>
        {fixed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            <CheckCircle2 size={11} />
            已纠错
          </span>
        ) : (
          <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-medium text-ink-muted">
            学生推演 · 找错因
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-stretch gap-x-1.5 gap-y-2">
        {sketch.steps.map((step, index) => {
          const isBug = fixed && index === sketch.bugIndex
          return (
            <div key={`${step.label}-${index}`} className="flex items-center gap-1.5">
              <div
                className={`min-w-[88px] max-w-[168px] rounded-lg border px-2.5 py-2 transition-colors ${
                  isBug
                    ? 'border-rose-300 bg-rose-50/80'
                    : 'border-zinc-200 bg-white'
                }`}
              >
                <p className="break-words text-xs font-medium leading-4 text-ink">
                  <span className="tabular-nums mr-1 text-ink-muted">{index + 1}.</span>
                  {step.label}
                </p>
                {step.note && (
                  <p className="mt-1 break-words text-[11px] leading-4 text-ink-muted">
                    {step.note}
                  </p>
                )}
                {isBug && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-medium text-rose-600">
                    <AlertTriangle size={10} />
                    此处逻辑有误
                  </p>
                )}
              </div>
              {index < sketch.steps.length - 1 && (
                <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden className="shrink-0">
                  <path
                    d="M1 5 H13 M10 2 L14 5 L10 8"
                    fill="none"
                    stroke="#A1A1AA"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
          )
        })}
      </div>

      <p className="mt-2.5 text-[11px] leading-5 text-ink-muted">
        {fixed ? `纠错记录：${sketch.bugDesc}` : '检查上述推演步骤，指出哪一步存在逻辑错误。'}
      </p>
    </div>
  )
}
