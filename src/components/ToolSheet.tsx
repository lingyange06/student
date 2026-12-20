import type { ToolPanel } from '../types'
import DeskDialog from './DeskDialog'

export default function ToolSheet({ panel, onClose }: { panel: ToolPanel | null; onClose: () => void }) {
  if (!panel) return null
  return <DeskDialog title={panel.title} onClose={onClose}><blockquote className="paper-quote">{panel.body}</blockquote>
    <p>{panel.note}</p><div className="dialog-actions"><button className="green-key" onClick={onClose}>继续讲解</button></div>
  </DeskDialog>
}
