import { Check, CircleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { t } from '../../content'
import { ToastContext } from './toastContext'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')

  const showToast = useCallback((nextMessage: string) => setMessage(nextMessage), [])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 2200)
    return () => window.clearTimeout(timer)
  }, [message])

  const value = useMemo(() => ({ showToast }), [showToast])
  return (
    <ToastContext.Provider value={value}>
      {children}
      {message && (
        <div aria-live="polite" className="toast-region">
          <div className="toast-message">
            {message === t('common.feedback.copied') ? (
              <Check size={17} />
            ) : (
              <CircleAlert size={17} />
            )}
            {message}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}
