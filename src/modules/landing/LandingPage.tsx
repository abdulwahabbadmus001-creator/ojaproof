import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Banknote,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  CloudOff,
  Download,
  FileCheck2,
  Fingerprint,
  Languages,
  Mail,
  Menu,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { env } from '../../config/env'
import { FAQ_IDS, LANDING_ANCHORS, ROUTES } from '../../config/constants'
import { getFaqData, getLandingData, t } from '../../content'
import { Logo } from '../../core/Logo'
import { BottomSheet } from '../../core/components/BottomSheet'
import { IosInstallSheet } from '../../core/pwa/IosInstallSheet'
import { useInstallPrompt } from '../../core/pwa/useInstallPrompt'
import { formatNaira, nairaToKobo } from '../proof/utils/money'
import {
  DeviceIllustration,
  HeroIllustration,
  StepIllustration,
  StoryIllustration,
} from './illustrations'
import { useDocumentMeta } from './useDocumentMeta'
import './landing.css'

const featureIcons = [
  CloudOff,
  Mail,
  QrCode,
  Fingerprint,
  Volume2,
  Languages,
  Smartphone,
  Upload,
  Download,
]

const recordTypes = [
  { title: 'sale', body: 'saleBody', Icon: ShoppingBag },
  { title: 'purchase', body: 'purchaseBody', Icon: Banknote },
  { title: 'service', body: 'serviceBody', Icon: BriefcaseBusiness },
  { title: 'transfer', body: 'transferBody', Icon: Truck },
] as const

const faqIds = [
  FAQ_IDS.GETTING_STARTED,
  FAQ_IDS.HOW_VERIFICATION_WORKS,
  FAQ_IDS.DOES_OJAPROOF_VERIFY_BUSINESSES,
  FAQ_IDS.OFFLINE_SYNC,
  FAQ_IDS.PRIVACY_STORAGE,
  FAQ_IDS.VOIDING_RECEIPTS,
]

function useScrollReveal(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const elements = root.current?.querySelectorAll<HTMLElement>('[data-reveal]')
    if (!elements?.length) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12 },
    )
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [root])
}

function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)
  return (
    <>
      <header className="landing-header">
        <div className="landing-header-inner">
          <Link aria-label={t('common.appName')} className="landing-brand" to={ROUTES.HOME}>
            <Logo size={38} />
            <span>{env.appName}</span>
          </Link>
          <nav aria-label={t('landing.header.navigation')} className="landing-desktop-nav">
            <a href={LANDING_ANCHORS.FEATURES}>{t('landing.header.features')}</a>
            <a href={LANDING_ANCHORS.HOW_IT_WORKS}>{t('landing.header.howItWorks')}</a>
            <a href={LANDING_ANCHORS.FAQ}>{t('landing.header.faq')}</a>
          </nav>
          <div className="landing-header-actions">
            <Link className="landing-signin" to={ROUTES.LOGIN}>{t('landing.hero.signIn')}</Link>
            <Link className="landing-button landing-button-primary landing-header-cta" to={ROUTES.REGISTER}>
              {t('landing.header.getStarted')}
            </Link>
            <button
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t('common.actions.closeSheet') : t('landing.header.openMenu')}
              className="landing-menu-button"
              onClick={() => setMenuOpen(true)}
              type="button"
            >
              {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <BottomSheet
        onClose={closeMenu}
        open={menuOpen}
        title={t('landing.header.menuTitle')}
      >
        <nav aria-label={t('landing.header.navigation')} className="landing-mobile-nav">
          <a href={LANDING_ANCHORS.FEATURES} onClick={closeMenu}>{t('landing.header.features')}</a>
          <a href={LANDING_ANCHORS.HOW_IT_WORKS} onClick={closeMenu}>{t('landing.header.howItWorks')}</a>
          <a href={LANDING_ANCHORS.FAQ} onClick={closeMenu}>{t('landing.header.faq')}</a>
        </nav>
      </BottomSheet>
    </>
  )
}

function DemoCard() {
  const sample = getLandingData().demo.sample
  const [amount, setAmount] = useState((sample.amountKobo / 100).toFixed(2))
  const [fingerprint, setFingerprint] = useState('')
  const [baseline, setBaseline] = useState('')
  const [demoError, setDemoError] = useState(false)
  const hasSubtleCrypto = Boolean(globalThis.crypto?.subtle)

  useEffect(() => {
    let active = true
    const subtle = globalThis.crypto?.subtle
    if (!subtle) return

    const digest = async (amountKobo: number): Promise<string> => {
      const payload = JSON.stringify({ ...sample, amountKobo })
      const bytes = await subtle.digest('SHA-256', new TextEncoder().encode(payload))
      return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 12)
    }

    void Promise.all([digest(sample.amountKobo), digest(nairaToKobo(amount))])
      .then(([original, current]) => {
        if (!active) return
        setDemoError(false)
        setBaseline(original)
        setFingerprint(current)
      })
      .catch(() => {
        if (active) setDemoError(true)
      })

    return () => {
      active = false
    }
  }, [amount, sample])

  const setDemoAmount = (value: string) => {
    setAmount(value)
    setFingerprint('')
    setDemoError(false)
  }
  const reset = () => setDemoAmount((sample.amountKobo / 100).toFixed(2))

  return (
    <div className="landing-demo-card glass-panel">
      <div className="landing-demo-receipt">
        <div className="landing-demo-receipt-head">
          <span className="landing-icon-tile"><FileCheck2 aria-hidden="true" /></span>
          <div>
            <strong>{t('landing.hero.sampleTitle')}</strong>
            <span>{t('landing.hero.sampleNumber')}</span>
          </div>
          <BadgeCheck aria-hidden="true" className="landing-demo-badge" />
        </div>
        <div className="landing-demo-line">
          <span>{sample.item}</span>
          <strong>{formatNaira(nairaToKobo(amount))}</strong>
        </div>
        <label className="landing-demo-label" htmlFor="landing-demo-amount">
          {t('landing.demo.amountLabel')}
        </label>
        <div className="landing-demo-input-row">
          <span aria-hidden="true">{t('landing.nigeria.currency')}</span>
          <input
            id="landing-demo-amount"
            inputMode="decimal"
            onChange={(event) => setDemoAmount(event.target.value)}
            type="number"
            min="0"
            step="0.01"
            value={amount}
          />
          <button className="landing-reset-button" onClick={reset} type="button">
            {t('landing.demo.reset')}
          </button>
        </div>
        <div
          aria-live="polite"
          className={`landing-demo-status ${
            !hasSubtleCrypto || demoError
              ? 'is-unavailable'
              : !fingerprint
                ? 'is-pending'
                : fingerprint === baseline ? 'is-matching' : 'is-altered'
          }`}
          role="status"
        >
          {!hasSubtleCrypto || demoError
            ? t('landing.demo.statusUnavailable')
            : !fingerprint
              ? t('landing.demo.pending')
              : fingerprint === baseline
                ? t('landing.demo.statusMatches')
                : t('landing.demo.statusAltered')}
        </div>
        <div className="landing-fingerprint">
          <span><Fingerprint aria-hidden="true" />{t('landing.demo.fingerprintLabel')}</span>
          <code>{fingerprint || t('landing.demo.pending')}</code>
        </div>
      </div>
      <p className="landing-demo-note">{t('landing.demo.note')}</p>
    </div>
  )
}

export function LandingPage() {
  const mainRef = useRef<HTMLElement>(null)
  const [iosSheetOpen, setIosSheetOpen] = useState(false)
  const { canInstall, isInstalled, isIos, isIosSafari, promptInstall } = useInstallPrompt()
  const faqData = getFaqData()
  const landingData = getLandingData()
  const faqEntries = faqIds
    .map((id) => faqData.entries.find((entry) => entry.id === id))
    .filter((entry) => entry !== undefined)

  useScrollReveal(mainRef)
  useDocumentMeta()

  const handleInstall = async () => {
    if (canInstall) await promptInstall()
    else setIosSheetOpen(true)
  }

  return (
    <div className="landing-page">
      <a className="landing-skip-link" href={LANDING_ANCHORS.MAIN}>{t('landing.header.skipToContent')}</a>
      <div aria-hidden="true" className="landing-ambient" />
      <LandingHeader />
      <main id="landing-main" ref={mainRef}>
        <section className="landing-hero landing-section">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy" data-reveal>
              <p className="landing-eyebrow">{t('landing.hero.eyebrow')}</p>
              <h1>{t('landing.hero.title')}</h1>
              <p className="landing-hero-subtitle">{t('landing.hero.subtitle')}</p>
              <div className="landing-hero-actions">
                <Link className="landing-button landing-button-primary" to={ROUTES.REGISTER}>
                  {t('landing.hero.create')}<ArrowRight aria-hidden="true" />
                </Link>
                <Link className="landing-button landing-button-secondary" to={ROUTES.LOGIN}>
                  {t('landing.hero.signIn')}
                </Link>
                {!isInstalled && (canInstall || isIos) && (
                  <button className="landing-button landing-button-quiet" onClick={() => void handleInstall()} type="button">
                    <Download aria-hidden="true" />{t('landing.hero.install')}
                  </button>
                )}
              </div>
              <ul className="landing-chips">
                {landingData.hero.chips.map((chip) => (
                  <li key={chip}><Check aria-hidden="true" />{chip}</li>
                ))}
              </ul>
            </div>
            <div className="landing-hero-visual" data-reveal>
              <HeroIllustration title={t('landing.hero.sampleTitle')} />
              <span className="landing-verified-pill"><BadgeCheck aria-hidden="true" />{t('landing.hero.verified')}</span>
            </div>
          </div>
          <a aria-label={t('landing.hero.scrollHint')} className="landing-scroll-hint" href={LANDING_ANCHORS.PROBLEM}>
            <ArrowDown aria-hidden="true" />
          </a>
        </section>

        <section className="landing-section landing-problem" id="problem">
          <div className="landing-container" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.problem.label')}</p>
              <h2>{t('landing.problem.title')}</h2>
              <p>{t('landing.problem.body')}</p>
            </div>
            <div className="landing-story-grid">
              {landingData.problem.frames.map((frame, index) => (
                <article className="landing-story-card glass-panel" key={frame.title}>
                  <StoryIllustration title={frame.title} variant={index} />
                  <div><h3>{frame.title}</h3><p>{frame.caption}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section" id="how-it-works">
          <div className="landing-container" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.steps.kicker')}</p>
              <h2>{t('landing.steps.title')}</h2>
            </div>
            <div className="landing-steps-grid">
              {landingData.steps.items.map((step, index) => (
                <article className="landing-step-card" key={step.title}>
                  <span className="landing-step-number">{String(index + 1).padStart(2, '0')}</span>
                  <StepIllustration title={step.title} variant={index} />
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-demo-section">
          <div className="landing-container landing-demo-grid" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.demo.label')}</p>
              <h2>{t('landing.demo.title')}</h2>
              <p>{t('landing.demo.body')}</p>
            </div>
            <DemoCard />
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-container" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.recordTypes.eyebrow')}</p>
              <h2>{t('landing.recordTypes.title')}</h2>
            </div>
            <div className="landing-record-grid">
              {recordTypes.map(({ title, body, Icon }) => (
                <article className="landing-record-card glass-panel" key={title}>
                  <span className="landing-icon-tile"><Icon aria-hidden="true" /></span>
                  <h3>{t(`landing.recordTypes.${title}`)}</h3>
                  <p>{t(`landing.recordTypes.${body}`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-devices-section">
          <div className="landing-container" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.devices.eyebrow')}</p>
              <h2>{t('landing.devices.title')}</h2>
            </div>
            <div className="landing-devices-grid">
              <figure><DeviceIllustration device="phone" title={t('landing.devices.phone')} /><figcaption>{t('landing.devices.phone')}</figcaption></figure>
              <figure><DeviceIllustration device="tablet" title={t('landing.devices.tablet')} /><figcaption>{t('landing.devices.tablet')}</figcaption></figure>
              <figure><DeviceIllustration device="desktop" title={t('landing.devices.desktop')} /><figcaption>{t('landing.devices.desktop')}</figcaption></figure>
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-container" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.features.eyebrow')}</p>
              <h2>{t('landing.features.title')}</h2>
            </div>
            <div className="landing-features-grid">
              {landingData.features.items.map((feature, index) => {
                const Icon = featureIcons[index]
                return (
                  <article className="landing-feature-card glass-panel" key={feature}>
                    <Icon aria-hidden="true" />
                    <span>{feature}</span>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-section landing-nigeria">
          <div className="landing-container landing-nigeria-grid" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow">{t('landing.nigeria.eyebrow')}</p>
              <h2>{t('landing.nigeria.title')}</h2>
            </div>
            <div className="landing-nigeria-cards">
              <article className="landing-local-card glass-panel">
                <Banknote aria-hidden="true" />
                <span>{t('landing.nigeria.amountLabel')}</span>
                <strong>{formatNaira(landingData.demo.sample.amountKobo)}</strong>
              </article>
              <article className="landing-local-card glass-panel">
                <Smartphone aria-hidden="true" />
                <span>{t('landing.nigeria.phoneLabel')}</span>
                <strong>{t('landing.nigeria.phoneLocal')}</strong>
                <span className="landing-phone-conversion">{t('landing.nigeria.phoneInternational')}</span>
              </article>
              <article className="landing-local-card glass-panel">
                <Languages aria-hidden="true" />
                <span>{t('landing.nigeria.languagesLabel')}</span>
                <ul className="landing-language-chips">
                  {landingData.nigeria.languages.map((language) => <li key={language}>{language}</li>)}
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-section landing-trust">
          <div className="landing-container landing-trust-grid" data-reveal>
            <article className="landing-trust-card glass-panel">
              <ShieldCheck aria-hidden="true" />
              <h2>{t('landing.trust.title')}</h2>
              <p>{t('landing.trust.body')}</p>
              <p>{t('landing.trust.issuerDisclosure')}</p>
            </article>
            <article className="landing-trust-card glass-panel">
              <Check aria-hidden="true" />
              <h2>{t('landing.trust.privacyTitle')}</h2>
              <ul>{landingData.trust.privacyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
            </article>
          </div>
        </section>

        <section className="landing-section" id="faq">
          <div className="landing-container landing-faq-layout" data-reveal>
            <div className="landing-section-heading">
              <p className="landing-eyebrow"><CircleHelp aria-hidden="true" />{t('landing.faq.eyebrow')}</p>
              <h2>{t('landing.faq.title')}</h2>
              <Link className="landing-text-link" to={ROUTES.FAQ}>
                {t('landing.faq.all')}<ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <div className="landing-faq-list">
              {faqEntries.map((item) => (
                <details className="landing-faq-item glass-panel" key={item.id}>
                  <summary>
                    <span>{item.question.replace(/\{\{\s*appName\s*\}\}/g, env.appName)}</span>
                    <ChevronDown aria-hidden="true" />
                  </summary>
                  <p>{item.answer.replace(/\{\{\s*appName\s*\}\}/g, env.appName)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-final">
          <div className="landing-container" data-reveal>
            <div className="landing-final-band">
              <div><p className="landing-eyebrow">{env.appName}</p><h2>{t('landing.final.title')}</h2></div>
              <div className="landing-hero-actions">
                <Link className="landing-button landing-button-primary" to={ROUTES.REGISTER}>
                  {t('landing.final.create')}<ArrowRight aria-hidden="true" />
                </Link>
                <Link className="landing-button landing-button-secondary" to={ROUTES.LOGIN}>{t('landing.final.signIn')}</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <Link aria-label={t('common.appName')} className="landing-brand" to={ROUTES.HOME}>
            <Logo size={34} /><span>{env.appName}</span>
          </Link>
          <nav aria-label={t('landing.footer.navigation')} className="landing-footer-links">
            <Link to={ROUTES.FAQ}>{t('landing.footer.faq')}</Link>
            <Link to={ROUTES.PRIVACY}>{t('landing.footer.privacy')}</Link>
            <Link to={ROUTES.TERMS}>{t('landing.footer.terms')}</Link>
            <a href={`mailto:${env.supportEmail}`}>{t('landing.footer.support')}</a>
            {env.ojaflowUrl && <a href={env.ojaflowUrl} rel="noreferrer" target="_blank">{t('landing.footer.ojaflow')}</a>}
          </nav>
          <p>{t('landing.footer.copyright', { year: new Date().getFullYear() })}</p>
        </div>
      </footer>
      <IosInstallSheet open={iosSheetOpen} onClose={() => setIosSheetOpen(false)} isIosSafari={isIosSafari} />
    </div>
  )
}
