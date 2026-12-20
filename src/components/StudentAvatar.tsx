import { HelpCircle, Lightbulb, Loader2, MoreHorizontal, Sparkles } from 'lucide-react'
import { personaMap } from '../data/personas'
import type { Mood, Persona, PersonaId } from '../types'

const INK = '#2C2A27'

interface Props {
  personaId: PersonaId
  mood: Mood
  className?: string
  showOverlay?: boolean
}

const moodMotion: Record<Mood, string> = {
  idle: 'animate-bob',
  confused: '-rotate-6',
  dizzy: 'animate-spin-slow',
  thinking: 'rotate-2 animate-bob',
  sparkle: 'animate-hop',
  cheer: 'animate-hop',
}

function Hair({ persona }: { persona: Persona }) {
  const { hair, hairShade } = persona

  if (persona.id === 'agang') {
    return (
      <path
        d="M48 92 L38 58 L58 68 L60 40 L80 58 L88 30 L106 56 L122 32 L136 60 L156 44 L152 72 L166 68 L152 94 C148 76 140 67 128 63 C112 59 88 59 72 63 C60 67 52 76 48 92 Z"
        fill={hair}
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    )
  }

  return (
    <>
      <path
        d="M46 96 C42 54 68 32 100 32 C132 32 158 54 154 96 C150 78 142 68 130 64 C112 59 88 59 70 64 C58 68 50 78 46 96 Z"
        fill={hair}
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {persona.id === 'aidai' ? (
        <path
          d="M100 34 C102 22 111 15 121 13"
          fill="none"
          stroke={hairShade}
          strokeWidth="6"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M100 36 L100 58"
          fill="none"
          stroke={hairShade}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.8"
        />
      )}
    </>
  )
}

function Eyes({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'dizzy':
      return (
        <g stroke={INK} strokeWidth="5" strokeLinecap="round">
          <path d="M72 88 L84 100 M84 88 L72 100" />
          <path d="M116 88 L128 100 M128 88 L116 100" />
        </g>
      )
    case 'sparkle':
      return (
        <g fill="#FFC94A" stroke={INK} strokeWidth="2" strokeLinejoin="round">
          <path d="M78 82 L81.5 90 L90 94 L81.5 98 L78 106 L74.5 98 L66 94 L74.5 90 Z" />
          <path d="M122 82 L125.5 90 L134 94 L125.5 98 L122 106 L118.5 98 L110 94 L118.5 90 Z" />
        </g>
      )
    case 'cheer':
      return (
        <g stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none">
          <path d="M70 96 q8 -11 16 0" />
          <path d="M114 96 q8 -11 16 0" />
        </g>
      )
    case 'thinking':
      return (
        <g>
          <ellipse cx="78" cy="95" rx="6.5" ry="7" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <ellipse cx="122" cy="95" rx="6.5" ry="7" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <circle cx="80.5" cy="91.5" r="3.2" fill={INK} />
          <circle cx="124.5" cy="91.5" r="3.2" fill={INK} />
          <path d="M69 97 q9 -3 18 0" stroke={INK} strokeWidth="2.5" fill="none" opacity="0.5" />
          <path d="M113 97 q9 -3 18 0" stroke={INK} strokeWidth="2.5" fill="none" opacity="0.5" />
        </g>
      )
    case 'confused':
      return (
        <g>
          <ellipse cx="77" cy="95" rx="7" ry="8.5" fill={INK} />
          <ellipse cx="122" cy="94" rx="5" ry="6" fill={INK} />
          <circle cx="79" cy="92" r="2.2" fill="#fff" />
          <circle cx="123.5" cy="91.5" r="1.8" fill="#fff" />
        </g>
      )
    default:
      return (
        <g>
          <ellipse cx="78" cy="94" rx="6.5" ry="8" fill={INK} />
          <ellipse cx="122" cy="94" rx="6.5" ry="8" fill={INK} />
          <circle cx="80.5" cy="90.5" r="2.3" fill="#fff" />
          <circle cx="124.5" cy="90.5" r="2.3" fill="#fff" />
        </g>
      )
  }
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'sparkle':
      return (
        <g>
          <path d="M86 112 Q100 133 114 112 Z" fill="#43292A" />
          <path d="M93 118 Q100 127 107 118 Z" fill="#FF8FA3" />
        </g>
      )
    case 'cheer':
      return (
        <g>
          <path d="M82 108 Q100 141 118 108 Z" fill="#43292A" />
          <path d="M91 118 Q100 131 109 118 Z" fill="#FF8FA3" />
        </g>
      )
    case 'dizzy':
      return <ellipse cx="100" cy="119" rx="7.5" ry="6" fill="#43292A" />
    case 'confused':
      return (
        <path
          d="M92 117 q4 -5 8 0 q4 5 8 0"
          fill="none"
          stroke={INK}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )
    case 'thinking':
      return (
        <path
          d="M95 118 q5 3 10 0"
          fill="none"
          stroke={INK}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )
    default:
      return (
        <path
          d="M90 115 q10 9 20 0"
          fill="none"
          stroke={INK}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      )
  }
}

function Glasses({ persona }: { persona: Persona }) {
  if (persona.id === 'miaojang') return null

  if (persona.id === 'agang') {
    return (
      <g fill="rgba(255,255,255,0.18)" stroke={INK} strokeWidth="3">
        <rect x="59" y="79" width="37" height="29" rx="9" />
        <rect x="104" y="79" width="37" height="29" rx="9" />
        <path d="M96 92 H104" fill="none" />
        <path d="M59 90 L46 88 M141 90 L154 88" fill="none" strokeLinecap="round" />
      </g>
    )
  }

  return (
    <g fill="rgba(255,255,255,0.16)" stroke={INK} strokeWidth="3">
      <circle cx="78" cy="94" r="16" />
      <circle cx="122" cy="94" r="16" />
      <path d="M94 94 H106" fill="none" />
      <path d="M62 92 L50 90 M138 92 L150 90" fill="none" strokeLinecap="round" />
    </g>
  )
}

export default function StudentAvatar({ personaId, mood, className = '', showOverlay = true }: Props) {
  const p = personaMap[personaId]

  return (
    <div className={`relative ${className}`} aria-label={`${p.name}的立绘，表情：${mood}`}>
      <div className={`h-full w-full origin-bottom transition-transform duration-500 ${moodMotion[mood]}`}>
        <svg viewBox="0 0 200 210" className="h-full w-full" role="img">
          {/* 喵酱的连帽衫 + 猫耳 */}
          {personaId === 'miaojang' && (
            <g>
              <path
                d="M36 104 C36 58 64 32 100 32 C136 32 164 58 164 104 L164 152 L36 152 Z"
                fill={p.cloth}
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M52 54 L44 14 L82 38 Z"
                fill={p.cloth}
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M148 54 L156 14 L118 38 Z"
                fill={p.cloth}
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path d="M57 48 L52 27 L72 40 Z" fill="#FFC2D4" />
              <path d="M143 48 L148 27 L128 40 Z" fill="#FFC2D4" />
            </g>
          )}

          {/* 身体 */}
          <path
            d="M34 210 C34 172 62 152 100 152 C138 152 166 172 166 210 Z"
            fill={p.cloth}
            stroke={INK}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M84 155 Q100 168 116 155"
            fill="none"
            stroke={p.clothShade}
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* 脖子 */}
          <rect x="88" y="132" width="24" height="26" rx="9" fill={p.skinShade} stroke={INK} strokeWidth="3" />

          {/* 耳朵 */}
          <circle cx="48" cy="98" r="10" fill={p.skin} stroke={INK} strokeWidth="3" />
          <circle cx="152" cy="98" r="10" fill={p.skin} stroke={INK} strokeWidth="3" />

          {/* 喵酱的丸子头 */}
          {personaId === 'miaojang' && (
            <g fill={p.hair} stroke={INK} strokeWidth="3.5">
              <circle cx="40" cy="108" r="17" />
              <circle cx="160" cy="108" r="17" />
            </g>
          )}

          {/* 头 */}
          <circle cx="100" cy="92" r="52" fill={p.skin} stroke={INK} strokeWidth="3.5" />
          <Hair persona={p} />

          {/* 眉毛 */}
          {mood === 'confused' ? (
            <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none">
              <path d="M67 77 q11 -3 21 0" />
              <path d="M113 71 q10 -6 20 -2" />
            </g>
          ) : (
            <g stroke={p.hairShade} strokeWidth="3.2" strokeLinecap="round" fill="none" opacity="0.9">
              <path d="M68 78 q10 -5 20 -1" />
              <path d="M112 77 q10 -4 20 1" />
            </g>
          )}

          <Eyes mood={mood} />
          <Glasses persona={p} />

          {/* 鼻子 */}
          <path d="M100 104 q4 4 0 6" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />

          {/* 腮红 */}
          <ellipse cx="56" cy="111" rx="10" ry="5.2" fill="#FF9E9E" opacity="0.42" />
          <ellipse cx="144" cy="111" rx="10" ry="5.2" fill="#FF9E9E" opacity="0.42" />

          {personaId === 'miaojang' && (
            <g stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.55">
              <path d="M44 120 l11 -3 M44 127 l11 0" />
              <path d="M156 120 l-11 -3 M156 127 l-11 0" />
            </g>
          )}

          <Mouth mood={mood} />

          {/* 思考时托腮的手 */}
          {mood === 'thinking' && (
            <g>
              <path
                d="M52 206 C56 178 74 162 96 158"
                fill="none"
                stroke={p.clothShade}
                strokeWidth="17"
                strokeLinecap="round"
              />
              <path
                d="M52 206 C56 178 74 162 96 158"
                fill="none"
                stroke={p.cloth}
                strokeWidth="11"
                strokeLinecap="round"
              />
              <circle cx="128" cy="137" r="12" fill={p.skin} stroke={INK} strokeWidth="3" />
              <path d="M120 133 q8 -3 15 1" fill="none" stroke={INK} strokeWidth="1.8" opacity="0.45" />
            </g>
          )}

          {/* 欢呼时举起的双手 */}
          {mood === 'cheer' && (
            <g strokeLinecap="round">
              <path d="M54 196 L34 148" stroke={INK} strokeWidth="19" />
              <path d="M146 196 L166 148" stroke={INK} strokeWidth="19" />
              <path d="M54 196 L34 148" stroke={p.cloth} strokeWidth="12" />
              <path d="M146 196 L166 148" stroke={p.cloth} strokeWidth="12" />
              <circle cx="32" cy="144" r="10" fill={p.skin} stroke={INK} strokeWidth="3" />
              <circle cx="168" cy="144" r="10" fill={p.skin} stroke={INK} strokeWidth="3" />
            </g>
          )}
        </svg>
      </div>

      {showOverlay && (
        <>
          {mood === 'confused' && (
            <span className="absolute -right-1 top-0 grid h-9 w-9 animate-float place-items-center rounded-full border-2 border-ink/80 bg-white text-coral shadow-sticker-sm">
              <HelpCircle size={20} strokeWidth={2.6} />
            </span>
          )}
          {mood === 'dizzy' && (
            <span className="absolute right-0 top-0 grid h-9 w-9 place-items-center rounded-full border-2 border-ink/80 bg-white text-mustard shadow-sticker-sm">
              <Loader2 size={20} strokeWidth={3} className="animate-spin-slow" />
            </span>
          )}
          {mood === 'thinking' && (
            <span className="absolute -left-1 top-1 grid h-8 w-8 animate-pulse place-items-center rounded-full border-2 border-ink/80 bg-white text-ink shadow-sticker-sm">
              <MoreHorizontal size={18} strokeWidth={3} />
            </span>
          )}
          {mood === 'sparkle' && (
            <span className="absolute -top-3 left-1/2 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-full border-2 border-ink/80 bg-mustard text-ink shadow-sticker-sm">
              <Lightbulb size={21} strokeWidth={2.6} className="animate-glow-pulse" />
            </span>
          )}
          {mood === 'cheer' && (
            <>
              <span className="absolute -top-3 left-1/2 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-full border-2 border-ink/80 bg-mustard text-ink shadow-sticker-sm">
                <Lightbulb size={21} strokeWidth={2.6} className="animate-glow-pulse" />
              </span>
              <span className="absolute -right-1 top-2 text-mustard">
                <Sparkles size={24} strokeWidth={2.4} className="animate-float" />
              </span>
            </>
          )}
        </>
      )}
    </div>
  )
}
