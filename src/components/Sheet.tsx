import { Drawer } from '@base-ui/react/drawer'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import './Sheet.css'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** A fixed tall sheet, so it doesn't jump as its content grows. */
  tall?: boolean
  children: ReactNode
}

// Bottom sheet built on Base UI's Drawer, which supplies the 1:1 drag, the
// flick-to-dismiss velocity check, focus trapping and the keyboard handling.
export function Sheet({ open, onOpenChange, title, description, tall, children }: SheetProps) {
  const popupRef = useRef<HTMLDivElement>(null)

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="sheet-backdrop" />
          <Drawer.Viewport className="sheet-viewport">
            {/* Focus the sheet itself: landing on a number input would pop the keyboard. */}
            <Drawer.Popup
              ref={popupRef}
              className="sheet"
              data-tall={tall || undefined}
              initialFocus={popupRef}
            >
              <div className="sheet-handle" aria-hidden="true" />
              <Drawer.Content className="sheet-content">
                <Drawer.Title className="sheet-title">{title}</Drawer.Title>
                {description && (
                  <Drawer.Description className="sheet-description">{description}</Drawer.Description>
                )}
                {children}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  )
}
