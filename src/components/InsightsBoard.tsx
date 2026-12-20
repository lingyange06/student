import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  Database,
  Download,
  Loader2,
  Quote,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react'
import { downloadCorpus, fetchInsights } from '../game/collect'
import type { InsightBlindSpot, InsightQuote, Insights } from '../types'

interface Props {
  onClose: () => void
  onChallenge: (quote: InsightQuote) => void
}

const gradeStyle: Record<string, string> = {
  S: 'bg-amber-100 text-amber-800',
  A: 'bg-emerald-100 text-emerald-800',
  B: 'bg-blue-100 text-blue-800',
}

export default function InsightsBoard({ onClose, onChallenge }: Props) {
  const [tab, setTab] = useState<'wall' | 'author'>('wall')
  const [data, setData] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [exportTip, setExportTip] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchInsights().then((insights) => {
      if (!alive) return
      setData(insights)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  const groups = useMemo(() => {
    const map = new Map<string, InsightBlindSpot[]>()
    for (const spot of data?.blindSpots ?? []) {
      const list = map.get(spot.topicTitle) ?? []
      list.push(spot)
      map.set(spot.topicTitle, list)
    }
    return [...map.entries()]
  }, [data])

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    setExportTip(null)
    try {
      const where = await downloadCorpus()
      setExportTip(where === 'server' ? '已导出服务端真实语料' : '已导出本地演示语料')
    } catch {
      setExportTip('导出失败，请稍后再试')
    } finally {
      setExporting(false)
    }
  }

  const totals = data?.totals

  return (
    <div
      className="fixed inset-0 z-[65] overflow-y-auto bg-zinc-950/45 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center">
        <div
          className="relative w-full max-w-[740px] animate-modal-in rounded-2xl border border-zinc-200 bg-white p-6 shadow-modal"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-ink-muted transition hover:bg-zinc-100 hover:text-ink"
            aria-label="关闭看板"
          >
            <X size={16} />
          </button>

          
          <h2 className="mt-1 text-2xl font-semibold text-ink">教研室</h2>
          <p className="mt-1 text-xs leading-5 text-ink-secondary">
            翻翻其他课堂留下的讲解，也可以接过同一道题试讲。
          </p>

          {/* 分段控制器 */}
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1">
            <button
              onClick={() => setTab('wall')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                tab === 'wall'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sparkles size={13} />
              讲解摘录
            </button>
            <button
              onClick={() => setTab('author')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                tab === 'author'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <BarChart3 size={13} />
              课堂统计
            </button>
          </div>

          {loading || !data || !totals ? (
            <div className="grid place-items-center py-16 text-ink-muted">
              <Loader2 size={22} className="animate-spin text-cobalt" />
              <p className="mt-2 text-xs">正在汇总课堂数据…</p>
            </div>
          ) : tab === 'wall' ? (
            <div className="mt-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: '累计开讲', value: `${totals.games} 次` },
                  { label: '通关率', value: `${totals.winRate}%` },
                  { label: '沉淀金句', value: `${totals.quotes} 条` },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2.5"
                  >
                    <p className="tabular-nums text-lg font-semibold text-ink">{item.value}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{item.label}</p>
                  </div>
                ))}
              </div>

              {data.seeded && (
                <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-ink-secondary">
                  当前展示精选种子比喻；完成一局并匿名收录后，此处将实时更新真实记录。
                </div>
              )}

              <div className="scroll-thin mt-3 max-h-[42vh] space-y-2.5 overflow-y-auto pr-1">
                {data.quotes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-10 text-center">
                    <Trophy size={24} className="mx-auto text-zinc-300" />
                    <p className="mt-2 text-xs text-ink-muted">这里还没有收录课堂讲解。</p>
                  </div>
                ) : (
                  data.quotes.map((quote, index) => (
                    <div
                      key={`${quote.topicTitle}-${index}`}
                      className="rounded-xl border border-zinc-200/90 bg-white p-3.5 transition hover:border-zinc-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                          {quote.subject} · {quote.topicTitle}
                        </span>
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${
                            gradeStyle[quote.grade] ?? 'bg-zinc-100 text-ink'
                          }`}
                        >
                          {quote.grade}
                        </span>
                      </div>
                      <p className="mt-2.5 flex gap-2 text-sm leading-6 text-ink">
                        <Quote size={14} className="mt-1 shrink-0 text-cobalt" />
                        <span>{quote.quote}</span>
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2">
                        <p className="truncate text-[11px] text-ink-muted">
                          来自 {quote.personaName || '匿名同学'} 的课堂比喻
                        </p>
                        <button
                          onClick={() => onChallenge(quote)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ink px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-zinc-800"
                        >
                          挑战此题
                          <ArrowRight size={11} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4">
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: '累计语料', value: `${totals.corpus} 条` },
                  { label: '金句总数', value: `${totals.quotes} 条` },
                  { label: '收到好评', value: `${totals.ratingsUp} 次` },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2.5"
                  >
                    <p className="tabular-nums text-lg font-semibold text-ink">{item.value}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">{item.label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink text-white">
                  <Database size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">课堂语料</p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    共收录 {totals.corpus} 条可导出的微调语料，包含高分比喻与通关复述。
                  </p>
                </div>
                <button
                  onClick={handleExport}
                  disabled={exporting}
                  className="btn-primary h-9 px-3.5 py-0 text-xs"
                >
                  {exporting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  导出 .jsonl
                </button>
              </div>
              {exportTip && <p className="mt-1.5 text-right text-[11px] text-ink-muted">{exportTip}</p>}

              <div className="scroll-thin mt-4 max-h-[40vh] space-y-3 overflow-y-auto pr-1">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <BarChart3 size={13} />
                    知识盲区诊断（卡壳率越高，越容易被讲晕）
                  </p>

                  {groups.length === 0 ? (
                    <div className="mt-2 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
                      <p className="text-xs text-ink-muted">还没有足够样本，先完成一局试试</p>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      {groups.map(([topicTitle, spots]) => (
                        <div
                          key={topicTitle}
                          className="rounded-xl border border-zinc-200/90 bg-white p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-ink">{topicTitle}</p>
                            <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                              {spots[0]?.subject}
                            </span>
                          </div>
                          <div className="mt-2.5 space-y-2.5">
                            {spots.map((spot) => (
                              <div key={spot.pointText}>
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="truncate text-ink-secondary">{spot.pointText}</span>
                                  <span className="tabular-nums shrink-0 text-[11px] text-ink-muted">
                                    卡壳 {spot.stallRate}% · 均 {spot.avgTurn > 0 ? spot.avgTurn : '—'} 回合
                                  </span>
                                </div>
                                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                                  <div
                                    className="h-full rounded-full bg-rose-500 transition-all"
                                    style={{
                                      width: `${Math.max(4, Math.min(100, spot.stallRate))}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                          {spots[0]?.samples === 0 && (
                            <p className="mt-2 text-[10px] text-zinc-400">
                              示例数据，真实对局完成后将实时更新
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {data.topics.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-ink-secondary">各课题数据概览</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {data.topics.map((topic) => (
                        <div
                          key={topic.topicId}
                          className="rounded-xl border border-zinc-200/90 bg-zinc-50/60 px-3 py-2.5"
                        >
                          <p className="truncate text-xs font-semibold text-ink">
                            {topic.topicTitle}
                            {topic.topicKind === 'custom' && (
                              <span className="ml-1.5 text-[10px] font-medium text-cobalt">
                                · 自定义
                              </span>
                            )}
                          </p>
                          <p className="tabular-nums mt-0.5 text-[11px] text-ink-muted">
                            {topic.games} 局 · 通关率 {topic.winRate}% · 金句 {topic.quoteCount} 条
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <button onClick={onClose} className="btn-secondary mt-5 w-full">
            返回教学手记
          </button>
        </div>
      </div>
    </div>
  )
}
