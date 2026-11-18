import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { t } from '../../content'
import { copyTextToClipboard } from '../utils/clipboard'
import { useToast } from './useToast'

type CopyButtonProps = {
  text: string
  label?: string
  iconOnly?: boolean
  className?: string
  onCopied?: () => void
}

export function CopyButton({
  text,
  label,
  iconOnly = false,
  className = '',
  onCopied,
}: CopyButtonProps) {
  const { showToast } = useToast()
  const [copied, setCopied] = useState(false)
  const resolvedLabel = label ?? t('common.actions.copy')

  const copy = async () => {
    try {
      await copyTextToClipboard(text)
      setCopied(true)
      showToast(t('common.feedback.copied'))
      onCopied?.()
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      showToast(t('common.feedback.copyFailed'))
    }
  }

  return (
    <button
      aria-label={iconOnly ? resolvedLabel : undefined}
      className={`glass-button${iconOnly ? ' glass-button-quiet' : ''}${className ? ` ${className}` : ''}`}
      onClick={() => {
        void copy()
      }}
      type="button"
    >
      {copied ? <Check size={17} /> : <Copy size={17} />}
      {!iconOnly && resolvedLabel}
    </button>
  )
}
