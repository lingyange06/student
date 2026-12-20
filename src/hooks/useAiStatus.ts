import { useEffect, useState } from 'react'
import { checkAiHealth } from '../game/ai'

export type AiStatus = 'checking' | 'online' | 'offline'

export function useAiStatus(): { status: AiStatus; model: string } {
  const [state, setState] = useState<{ status: AiStatus; model: string }>({
    status: 'checking',
    model: '',
  })

  useEffect(() => {
    let alive = true
    checkAiHealth().then((res) => {
      if (!alive) return
      setState(
        res.online ? { status: 'online', model: res.model } : { status: 'offline', model: '' },
      )
    })
    return () => {
      alive = false
    }
  }, [])

  return state
}
