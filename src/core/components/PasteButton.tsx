import { ClipboardPaste } from 'lucide-react'
import { t } from '../../content'
import { useToast } from './useToast'

type PasteButtonProps = {
  onPaste: (text: string) => void
  label?: string
}

export function PasteButton({ onPaste, label }: PasteButtonProps) {
  const { showToast } = useToast()
  const resolvedLabel = label ?? t('common.actions.paste')

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      onPaste(text)
    } catch {
      showToast(t('common.feedback.pasteHint'))
    }
  }

  return (
    <button
      aria-label={resolvedLabel}
      className="paste-button"
      onClick={() => {
        void paste()
      }}
      type="button"
    >
      <ClipboardPaste size={16} />
      {resolvedLabel}
    </button>
  )
}
