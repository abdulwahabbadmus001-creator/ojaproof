import { KeyRound, LogIn, WifiOff } from 'lucide-react'
import { type FocusEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, lookupRecoveryQuestion } from '../../../api/client'
import { AUTH_INPUT_LIMITS, PIN_LENGTH, ROUTES } from '../../../config/constants'
import { getActiveLocale, t } from '../../../content'
import { BottomSheet } from '../../../core/components/BottomSheet'
import { PasteButton } from '../../../core/components/PasteButton'
import { useToast } from '../../../core/components/useToast'
import { Logo } from '../../../core/Logo'
import { PinPad } from '../components/PinPad'
import { useSession } from '../sessionContext'

function handleFieldFocus(event: FocusEvent<HTMLInputElement>): void {
  event.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

export function LoginScreen() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { signIn, resetPin, wasLoggedIn, lastBusinessName, lastUserIdentifier } = useSession()

  const [identifier, setIdentifier] = useState(lastUserIdentifier)
  const [pin, setPin] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pinError, setPinError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const [recoveryQuestion, setRecoveryQuestion] = useState('')
  const [recoveryAnswer, setRecoveryAnswer] = useState('')
  const [newPin, setNewPin] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  const [resetting, setResetting] = useState(false)

  async function handleSignIn(pinValue = pin): Promise<void> {
    const cleanId = identifier.trim()
    if (!cleanId) {
      setErrorMessage(t('errors.auth.invalidCredentials'))
      return
    }
    if (pinValue.length !== PIN_LENGTH) {
      setPinError(true)
      setErrorMessage(t('errors.auth.invalidPinFormat'))
      return
    }

    setSubmitting(true)
    setErrorMessage('')
    setPinError(false)
    try {
      await signIn(cleanId, pinValue)
      navigate(ROUTES.HOME, { replace: true })
    } catch (error) {
      setPinError(true)
      setPin('')
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setErrorMessage(t('errors.auth.invalidCredentials'))
        } else {
          setErrorMessage(error.message)
        }
      } else {
        setErrorMessage(t('errors.api.serverError'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLookupQuestion(): Promise<void> {
    const cleanId = identifier.trim()
    if (!cleanId) {
      showToast(t('errors.auth.invalidCredentials'))
      return
    }
    setLookingUp(true)
    try {
      const res = await lookupRecoveryQuestion(cleanId, getActiveLocale())
      setRecoveryQuestion(res.securityQuestion)
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t('errors.api.serverError'))
    } finally {
      setLookingUp(false)
    }
  }

  async function handleResetPin(): Promise<void> {
    const cleanId = identifier.trim()
    if (!cleanId || !recoveryAnswer.trim() || newPin.length !== PIN_LENGTH) {
      showToast(t('errors.auth.invalidPinFormat'))
      return
    }
    setResetting(true)
    try {
      await resetPin({
        identifier: cleanId,
        securityAnswer: recoveryAnswer.trim(),
        newPin,
      })
      setRecoveryOpen(false)
      navigate(ROUTES.HOME, { replace: true })
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t('errors.auth.recoveryFailed'))
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card glass-panel stack">
        <div className="auth-brand-header">
          <Logo size={36} showWordmark />
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          <h1 className="page-title">{t('auth.login.title')}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t('auth.login.subtitle')}
          </p>
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="login-identifier">{t('auth.login.identifierLabel')}</label>
            <PasteButton
              onPaste={(text) => {
                setIdentifier(text.trim().slice(0, AUTH_INPUT_LIMITS.IDENTIFIER_MAX_LENGTH))
                setErrorMessage('')
              }}
            />
          </div>
          <input
            id="login-identifier"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={AUTH_INPUT_LIMITS.IDENTIFIER_MAX_LENGTH}
            value={identifier}
            onFocus={handleFieldFocus}
            onChange={(e) => {
              setIdentifier(e.target.value)
              setErrorMessage('')
            }}
            placeholder={t('auth.login.identifierPlaceholder')}
          />
        </div>

        <PinPad
          label={t('auth.login.pinLabel')}
          value={pin}
          onChange={(next) => {
            setPin(next)
            setPinError(false)
            setErrorMessage('')
          }}
          onComplete={(completedPin) => {
            if (identifier.trim()) {
              void handleSignIn(completedPin)
            }
          }}
          disabled={submitting}
          hasError={pinError}
        />

        {errorMessage && (
          <div className="error-banner" role="alert">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={submitting || pin.length !== PIN_LENGTH || !identifier.trim()}
          onClick={() => void handleSignIn(pin)}
        >
          <LogIn size={18} />
          <span>{submitting ? t('auth.login.submittingButton') : t('auth.login.submitButton')}</span>
        </button>

        <div className="auth-links-row">
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: '40px', padding: '0.35rem 0.65rem' }}
            onClick={() => setRecoveryOpen(true)}
          >
            <KeyRound size={15} />
            <span>{t('auth.login.forgotPinButton')}</span>
          </button>

          <div className="row" style={{ gap: '0.35rem' }}>
            <span className="muted" style={{ fontSize: '0.84rem' }}>
              {t('auth.login.noAccountPrompt')}
            </span>
            <Link to={ROUTES.REGISTER} className="small-link">
              {t('auth.login.registerLink')}
            </Link>
          </div>
        </div>

        {wasLoggedIn && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => navigate(ROUTES.HOME)}
          >
            <WifiOff size={16} />
            <span>
              {t('auth.welcome.continueOfflineButton', {
                businessName: lastBusinessName || t('common.appName'),
              })}
            </span>
          </button>
        )}
      </div>

      <BottomSheet
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        title={t('auth.recovery.title')}
      >
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            {t('auth.recovery.subtitle')}
          </p>

          <div className="field">
            <label htmlFor="recovery-identifier">{t('auth.login.identifierLabel')}</label>
            <input
              id="recovery-identifier"
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={AUTH_INPUT_LIMITS.IDENTIFIER_MAX_LENGTH}
              value={identifier}
              onFocus={handleFieldFocus}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t('auth.login.identifierPlaceholder')}
            />
          </div>

          {!recoveryQuestion ? (
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={lookingUp || !identifier.trim()}
              onClick={() => void handleLookupQuestion()}
            >
              {lookingUp ? t('auth.recovery.lookingUpButton') : t('auth.recovery.lookupButton')}
            </button>
          ) : (
            <div className="stack">
              <div className="glass-panel" style={{ padding: '0.75rem' }}>
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  {t('auth.register.securityQuestionLabel')}
                </div>
                <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>{recoveryQuestion}</div>
              </div>

              <div className="field">
                <label htmlFor="recovery-answer">{t('auth.recovery.answerLabel')}</label>
                <input
                  id="recovery-answer"
                  className="input"
                  maxLength={AUTH_INPUT_LIMITS.SECURITY_ANSWER_MAX_LENGTH}
                  value={recoveryAnswer}
                  onFocus={handleFieldFocus}
                  onChange={(e) => setRecoveryAnswer(e.target.value)}
                  placeholder={t('auth.register.securityAnswerPlaceholder')}
                />
              </div>

              <PinPad
                label={t('auth.recovery.newPinLabel')}
                value={newPin}
                onChange={setNewPin}
                disabled={resetting}
              />

              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={resetting || newPin.length !== PIN_LENGTH || !recoveryAnswer.trim()}
                onClick={() => void handleResetPin()}
              >
                {resetting ? t('auth.recovery.resettingButton') : t('auth.recovery.resetButton')}
              </button>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  )
}
