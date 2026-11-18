import { useEffect, useRef, type ReactNode } from 'react'
import { t } from '../../content'

type BottomSheetProps = {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  const dragStartY = useRef<number | undefined>(undefined)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = dialogRef.current
    const focusableSelector =
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const focusFirst = () => {
      const first = dialog?.querySelector<HTMLElement>(focusableSelector)
      if (first) first.focus()
      else dialog?.focus()
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    focusFirst()
    window.addEventListener('keydown', handleEscape)
    dialog?.addEventListener('keydown', handleTab)
    return () => {
      window.removeEventListener('keydown', handleEscape)
      dialog?.removeEventListener('keydown', handleTab)
      previousFocus?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="bottom-sheet-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-label={title ?? t('common.actions.options')}
        aria-modal="true"
        className="bottom-sheet"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <button
          aria-label={t('common.actions.closeSheet')}
          className="sheet-handle"
          onClick={() => onCloseRef.current()}
          onPointerDown={(event) => {
            dragStartY.current = event.clientY
          }}
          onPointerUp={(event) => {
            if (dragStartY.current !== undefined && event.clientY - dragStartY.current > 80) {
              onCloseRef.current()
            }
            dragStartY.current = undefined
          }}
          type="button"
        />
        <div className="sheet-content">
          {title && <h2 className="section-title" style={{ marginTop: 0 }}>{title}</h2>}
          {children}
        </div>
      </section>
    </div>
  )
}
