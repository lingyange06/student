import { useEffect, useRef, useState } from 'react'
import Classroom from './components/Classroom'
import StartScreen from './components/StartScreen'
import ErrorBoundary from './components/ErrorBoundary'
import type { SessionConfig } from './types'
import type { LessonBookmark } from './game/notebook'

export default function App() {
  const [lesson, setLesson] = useState<{ session: SessionConfig; bookmark?: LessonBookmark } | null>(null)
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number>()
  useEffect(() => () => window.clearTimeout(timer.current), [])
  function navigate(next: typeof lesson) {
    if (timer.current !== undefined) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLesson(next)
      window.scrollTo(0, 0)
      return
    }
    setLeaving(true)
    timer.current = window.setTimeout(() => {
      setLesson(next)
      setLeaving(false)
      timer.current = undefined
      window.scrollTo({ top: 0, behavior: 'instant' })
    }, 145)
  }
  return <ErrorBoundary><div className={leaving ? 'page-exit' : ''}>
    <div key={lesson ? 'lesson' : 'desk'} className="page-enter">
      {lesson ? <Classroom session={lesson.session} bookmark={lesson.bookmark} onExit={() => navigate(null)} />
        : <StartScreen onStart={(session, bookmark) => navigate({ session, bookmark })} />}
    </div>
  </div></ErrorBoundary>
}
