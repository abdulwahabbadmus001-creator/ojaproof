import { UserPlus } from 'lucide-react'
import { type FocusEvent, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, fetchRecoveryQuestions } from '../../../api/client'
import {
  AUTH_INPUT_LIMITS,
  PIN_LENGTH,
  ROUTES,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from '../../../config/constants'
import { getActiveLocale, t } from '../../../content'
import { PasteButton } from '../../../core/components/PasteButton'
import { Logo } from '../../../core/Logo'
import { PinPad } from '../components/PinPad'
import { useSession } from '../sessionContext'

function handleFieldFocus(event: FocusEvent<HTMLInputElement | HTMLSelectElement>): void {
  event.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

export function RegisterScreen() {
  const navigate = useNavigate()
  const { register } = useSession()

  const fallbackQuestions = useMemo(
    () => [
      t('auth.register.defaultQuestions.market'),
      t('auth.register.defaultQuestions.item'),
      t('auth.register.defaultQuestions.alias'),
      t('auth.register.defaultQuestions.customer'),
      t('auth.register.defaultQuestions.street'),
    ],
    [],
  )

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLocale>(getActiveLocale())
  const [questions, setQuestions] = useState<string[]>(fallbackQuestions)
  const [securityQuestion, setSecurityQuestion] = useState(fallbackQuestions[0] ?? '')
  const [securityAnswer, setSecurityAnswer] = useState('')
  const [pin, setPin] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [pinError, setPinError] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let active = true
    async function loadQuestions() {
      try {
        const list = await fetchRecoveryQuestions(preferredLanguage)
        if (!active) return
        if (list.length > 0) {
          setQuestions(list)
          setSecurityQuestion((prev) => (list.includes(prev) ? prev : list[0]))
        }
      } catch {
        // Keep fallback questions if offline or endpoint unreachable
      }
    }
    void loadQuestions()
    return () => {
      active = false
    }
  }, [preferredLanguage])

  async function handleSubmit(): Promise<void> {
    if (!firstName.trim()) {
      setErrorMessage(t('errors.validation.firstNameRequired'))
      return
    }
    if (!lastName.trim()) {
      setErrorMessage(t('errors.validation.lastNameRequired'))
      return
    }
    if (!phone.trim()) {
      setErrorMessage(t('errors.validation.phoneRequired'))
      return
    }
    if (securityAnswer.trim().length < 2) {
      setErrorMessage(t('errors.validation.securityAnswerRequired'))
      return
    }
    if (pin.length !== PIN_LENGTH) {
      setPinError(true)
      setErrorMessage(t('errors.auth.invalidPinFormat'))
      return
    }

    setSubmitting(true)
    setErrorMessage('')
    setPinError(false)
    try {
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        preferredLanguage,
        pin,
        securityQuestion,
        securityAnswer: securityAnswer.trim(),
      })
      navigate(ROUTES.HOME, { replace: true })
    } catch (error) {
      setPinError(true)
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setErrorMessage(t('errors.auth.phoneAlreadyRegistered'))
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

  return (
    <div className="auth-shell">
      <div className="auth-card glass-panel stack">
        <div className="auth-brand-header">
          <Logo size={36} showWordmark />
        </div>

        <div className="stack" style={{ gap: '0.35rem' }}>
          <h1 className="page-title">{t('auth.register.title')}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t('auth.register.subtitle')}
          </p>
        </div>

        <div className="field">
          <div className="field-label-row">
            <label htmlFor="register-phone">{t('auth.register.phoneLabel')}</label>
            <PasteButton
              onPaste={(text) => {
                setPhone(text.trim().slice(0, AUTH_INPUT_LIMITS.PHONE_MAX_LENGTH))
                setErrorMessage('')
              }}
            />
          </div>
          <input
            id="register-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={AUTH_INPUT_LIMITS.PHONE_MAX_LENGTH}
            value={phone}
            onFocus={handleFieldFocus}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t('auth.register.phonePlaceholder')}
          />
        </div>

        <div className="grid-2 auth-name-grid">
          <div className="field">
            <label htmlFor="register-first-name">{t('auth.register.firstNameLabel')}</label>
            <input
              id="register-first-name"
              className="input"
              maxLength={AUTH_INPUT_LIMITS.NAME_MAX_LENGTH}
              value={firstName}
              onFocus={handleFieldFocus}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t('auth.register.firstNamePlaceholder')}
              autoComplete="given-name"
            />
          </div>
          <div className="field">
            <label htmlFor="register-last-name">{t('auth.register.lastNameLabel')}</label>
            <input
              id="register-last-name"
              className="input"
              maxLength={AUTH_INPUT_LIMITS.NAME_MAX_LENGTH}
              value={lastName}
              onFocus={handleFieldFocus}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={t('auth.register.lastNamePlaceholder')}
              autoComplete="family-name"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="register-language">{t('auth.register.languageLabel')}</label>
          <select
            id="register-language"
            className="select"
            value={preferredLanguage}
            onFocus={handleFieldFocus}
            onChange={(e) => setPreferredLanguage(e.target.value as SupportedLocale)}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc} value={loc}>
                {t(`auth.register.languages.${loc}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="register-security-question">
            {t('auth.register.securityQuestionLabel')}
          </label>
          <select
            id="register-security-question"
            className="select"
            value={securityQuestion}
            onFocus={handleFieldFocus}
            onChange={(e) => setSecurityQuestion(e.target.value)}
          >
            {questions.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="register-security-answer">{t('auth.register.securityAnswerLabel')}</label>
          <input
            id="register-security-answer"
            className="input"
            maxLength={AUTH_INPUT_LIMITS.SECURITY_ANSWER_MAX_LENGTH}
            value={securityAnswer}
            onFocus={handleFieldFocus}
            onChange={(e) => setSecurityAnswer(e.target.value)}
            placeholder={t('auth.register.securityAnswerPlaceholder')}
          />
        </div>

        <PinPad
          label={t('auth.register.pinLabel')}
          value={pin}
          onChange={(next) => {
            setPin(next)
            setPinError(false)
            setErrorMessage('')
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
          disabled={
            submitting ||
            pin.length !== PIN_LENGTH ||
            !firstName.trim() ||
            !lastName.trim() ||
            !phone.trim() ||
            !securityAnswer.trim()
          }
          onClick={() => void handleSubmit()}
        >
          <UserPlus size={18} />
          <span>{submitting ? t('auth.register.submittingButton') : t('auth.register.submitButton')}</span>
        </button>

        <p className="muted auth-legal-copy">
          <span>{t('auth.register.legalPrefix')}</span>
          <Link to={ROUTES.PRIVACY} className="small-link">
            {t('auth.register.privacyLink')}
          </Link>
          <span>{t('auth.register.andText')}</span>
          <Link to={ROUTES.TERMS} className="small-link">
            {t('auth.register.termsLink')}
          </Link>
        </p>

        <div className="row" style={{ justifyContent: 'center', gap: '0.35rem' }}>
          <span className="muted" style={{ fontSize: '0.84rem' }}>
            {t('auth.register.haveAccountPrompt')}
          </span>
          <Link to={ROUTES.LOGIN} className="small-link">
            {t('auth.register.loginLink')}
          </Link>
        </div>
      </div>
    </div>
  )
}
