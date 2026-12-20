import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  children: ReactNode
  onClose?: () => void
  closeLabel?: string
  wide?: boolean
}
export default function DeskDialog({ title, onClose, closeLabel = '关闭', wide, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className={'desk-dialog' + (wide ? ' wide' : '')} aria-label={title}
    onCancel={e => { e.preventDefault(); onClose?.() }} onClick={e => { if (e.target === ref.current) onClose?.() }}>
    <div className="dialog-paper"><header><h2>{title}</h2>{onClose && <button className="icon-key" onClick={onClose} aria-label={closeLabel}><X size={18}/></button>}</header>{children}</div>
  </dialog>
}
