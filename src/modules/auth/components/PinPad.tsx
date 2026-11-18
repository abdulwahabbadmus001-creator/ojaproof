import { Delete } from 'lucide-react'
import { PIN_LENGTH } from '../../../config/constants'
import { t } from '../../../content'

type PinPadProps = {
  value: string
  onChange: (nextPin: string) => void
  onComplete?: (pin: string) => void
  disabled?: boolean
  hasError?: boolean
  label: string
}

const KEYPAD_DIGITS: ReadonlyArray<string> = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const ZERO_DIGIT = '0'

function triggerHaptic(durationMs = 15): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs)
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

function dismissSystemKeyboard(): void {
  if (typeof document === 'undefined') return
  const active = document.activeElement
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active instanceof HTMLSelectElement
  ) {
    active.blur()
  }
}

export function PinPad({
  value,
  onChange,
  onComplete,
  disabled = false,
  hasError = false,
  label,
}: PinPadProps) {
  function handleDigit(digit: string): void {
    dismissSystemKeyboard()
    if (disabled || value.length >= PIN_LENGTH) return
    triggerHaptic(15)
    const next = `${value}${digit}`
    onChange(next)
    if (next.length === PIN_LENGTH && onComplete) {
      onComplete(next)
    }
  }

  function handleBackspace(): void {
    dismissSystemKeyboard()
    if (disabled || value.length === 0) return
    triggerHaptic(10)
    onChange(value.slice(0, -1))
  }

  function handleClear(): void {
    dismissSystemKeyboard()
    if (disabled || value.length === 0) return
    triggerHaptic(20)
    onChange('')
  }

  return (
    <div className="pin-pad-container" role="group" aria-label={t('auth.pinPad.groupLabel')}>
      <div className="pin-pad-label">{label}</div>
      <input
        type="password"
        inputMode="none"
        readOnly
        tabIndex={-1}
        aria-label={t('auth.pinPad.displayAria')}
        className="visually-hidden"
        value={value}
      />
      <div
        className={`pin-dots-row ${hasError ? 'pin-shake' : ''}`}
        aria-live="polite"
        aria-readonly="true"
      >
        {Array.from({ length: PIN_LENGTH }, (_, idx) => {
          const filled = idx < value.length
          return (
            <span
              key={idx}
              className={`pin-dot ${filled ? 'pin-dot-filled' : ''}`}
              aria-label={filled ? t('auth.pinPad.dotFilled') : t('auth.pinPad.dotEmpty')}
            />
          )
        })}
      </div>

      <div className="pin-keys-grid">
        {KEYPAD_DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="pin-key glass-panel"
            disabled={disabled}
            onClick={() => handleDigit(digit)}
            aria-label={t('auth.pinPad.digitKey', { digit })}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          className="pin-key pin-key-action glass-panel"
          disabled={disabled || value.length === 0}
          onClick={handleClear}
        >
          {t('auth.pinPad.clearKey')}
        </button>

        <button
          type="button"
          className="pin-key glass-panel"
          disabled={disabled}
          onClick={() => handleDigit(ZERO_DIGIT)}
          aria-label={t('auth.pinPad.digitKey', { digit: ZERO_DIGIT })}
        >
          {ZERO_DIGIT}
        </button>

        <button
          type="button"
          className="pin-key pin-key-action glass-panel"
          disabled={disabled || value.length === 0}
          onClick={handleBackspace}
          aria-label={t('auth.pinPad.backspaceKey')}
        >
          <Delete size={20} />
        </button>
      </div>
    </div>
  )
}
