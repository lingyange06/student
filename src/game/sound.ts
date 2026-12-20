/**
 * 零依赖课堂音效：用浏览器原生 AudioContext 合成短促电子音。
 * 所有函数都在用户交互后调用，避免自动播放限制。
 */

let audioContext: AudioContext | null = null
let muted = false

type AudioContextCtor = typeof AudioContext

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const voiceWindow = window as unknown as {
    AudioContext?: AudioContextCtor
    webkitAudioContext?: AudioContextCtor
  }
  const Ctor = voiceWindow.AudioContext ?? voiceWindow.webkitAudioContext
  if (!Ctor) return null

  if (!audioContext) audioContext = new Ctor()
  if (audioContext.state === 'suspended') void audioContext.resume()
  return audioContext
}

export function setSoundMuted(value: boolean) {
  muted = value
}

export function isSoundMuted() {
  return muted
}

function tone(
  frequency: number,
  delay: number,
  duration: number,
  type: OscillatorType,
  volume: number,
) {
  if (muted) return
  const context = getContext()
  if (!context) return

  const startAt = context.currentTime + delay
  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, startAt)
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)

  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.03)
}

/** 点亮隐藏考点：清脆上升的叮咚双音 */
export function playUnlock() {
  tone(880, 0, 0.16, 'sine', 0.06)
  tone(1318.5, 0.1, 0.26, 'triangle', 0.055)
}

/** 黑话警告 / 照本宣科扣耐心：低沉提示音 */
export function playPenalty() {
  tone(196, 0, 0.22, 'triangle', 0.05)
  tone(147, 0.09, 0.32, 'sine', 0.045)
}

/** 开窍 100% 通关：欢快三连音和弦 */
export function playWin() {
  tone(523.25, 0, 0.42, 'triangle', 0.05)
  tone(659.25, 0.09, 0.42, 'triangle', 0.05)
  tone(783.99, 0.18, 0.55, 'triangle', 0.055)
  tone(1046.5, 0.28, 0.7, 'sine', 0.045)
}
