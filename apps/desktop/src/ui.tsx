import { PageGuide, type TourPage } from '../../shared/tour'
import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Origin } from './types'

export const originName: Record<Origin, string> = {
  manual: 'Texto manual', empty: 'Conversa vazia', import: 'Importação', meet: 'Google Meet',
}

export function dateLabel(seconds: number) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(seconds * 1000)
}

export function timestamp(ms: number) {
  const seconds = Math.floor(ms / 1000)
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0'))
  return (seconds >= 3600 ? `${Math.floor(seconds / 3600)}:` : '') + parts.join(':')
}

export function Mark({ size = 34 }: { size?: number }) {
  return <img src="/recall.svg" alt="" width={size} height={size} className="brand-mark" />
}

export function Modal({ title, subtitle, onClose, children, guide }: {
  guide?: TourPage
  title: string; subtitle?: string; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog className="dialog" ref={ref} aria-labelledby="modal-title"
    onCancel={event => { event.preventDefault(); onClose() }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const bounds = event.currentTarget.getBoundingClientRect()
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
    }}>
    <header className="dialog-head">
      <div><h2 id="modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {guide && <PageGuide key={guide.id} desktop page={guide}/>}
      <button type="button" className="icon-button" title="Fechar" aria-label="Fechar" onClick={onClose}><X size={19} /></button>
    </header>
    {children}
  </dialog>
}
