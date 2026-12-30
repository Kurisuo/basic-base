import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import './HoldButton.css'

const HOLD_MS = 2000

interface HoldButtonProps {
  onConfirm: () => void
  children: ReactNode
}

// Hold to confirm: for the one destructive action, where a tap is too easy to
// fire by accident and a dialog would train you to click through.
export function HoldButton({ onConfirm, children }: HoldButtonProps) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const start = () => {
    window.clearTimeout(timer.current)
    setHolding(true)
    timer.current = window.setTimeout(() => {
      setHolding(false)
      onConfirm()
    }, HOLD_MS)
  }

  const cancel = () => {
    window.clearTimeout(timer.current)
    setHolding(false)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) start()
  }

  return (
    <button
      className="hold-btn"
      data-holding={holding || undefined}
      // Keeps a held finger from also dragging the sheet.
      data-base-ui-swipe-ignore
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={onKeyDown}
      onKeyUp={cancel}
      onBlur={cancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="hold-label">{children}</span>
      <span className="hold-overlay" aria-hidden="true">
        <span className="hold-label">{children}</span>
      </span>
    </button>
  )
}
