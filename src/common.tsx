import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Stone } from './Board.tsx'
import type { Color } from './go.ts'

export function Coach({ children }: { children: ReactNode }) {
  return (
    <section className="coach" aria-label="Mochi’s guide">
      {children}
    </section>
  )
}
export function Heading({ text }: { text: string }) {
  return (
    <h1>
      {text}
      {!/[!?]$/.test(text) && <span className="stop" aria-hidden />}
    </h1>
  )
}

export function Status({
  color,
  children,
  tools,
}: {
  color?: Color
  children: ReactNode
  tools?: ReactNode
}) {
  return (
    <div className="board-status">
      <span aria-live="polite">
        {color && <Stone color={color} />}
        {children}
      </span>
      {tools}
    </div>
  )
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button className="icon close" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
