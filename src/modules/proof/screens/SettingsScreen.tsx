import {
  CircleHelp,
  Database,
  Download,
  FileText,
  HardDrive,
  LogIn,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  APP_EVENTS,
  EXTERNAL_URLS,
  ROUTES,
  SETTING_KEYS,
  SUPPORTED_LOCALES,
  THEMES,
  type SupportedLocale,
  type ThemeMode,
} from '../../../config/constants'
import { env } from '../../../config/env'
import { getActiveLocale, setActiveLocale, t } from '../../../content'
import { BottomSheet } from '../../../core/components/BottomSheet'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'
import { useToast } from '../../../core/components/useToast'
import { IosInstallSheet } from '../../../core/pwa/IosInstallSheet'
import { useInstallPrompt } from '../../../core/pwa/useInstallPrompt'
import { useSession } from '../../auth/sessionContext'
import {
  clearAllLocalData,
  clearAppShellCaches,
  clearSyncedReceipts,
  exportCleanDatabase,
  getAllReceipts,
  getSetting,
  getUnsyncedReceiptCount,
  importCleanDatabase,
  parseAndValidateCleanImport,
  saveSetting,
  type CleanImportPreview,
} from '../db/repository'

function applyTheme(theme: ThemeMode): void {
  if (theme === THEMES[0]) delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
}

export function SettingsScreen() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { session, lastBusinessName, signOut } = useSession()
  const importInput = useRef<HTMLInputElement>(null)

  const [theme, setTheme] = useState<ThemeMode>(THEMES[0])
  const [locale, setLocale] = useState<SupportedLocale>(getActiveLocale())
  const [importPreview, setImportPreview] = useState<CleanImportPreview>()
  const [importing, setImporting] = useState(false)

  const [storageEstimate, setStorageEstimate] = useState<{
    usageMb: string
    quotaMb: string
  } | null>(null)
  const [persistentGranted, setPersistentGranted] = useState(false)
  const [unsyncedCount, setUnsyncedCount] = useState(0)

  const [clearAllOpen, setClearAllOpen] = useState(false)
  const [confirmWordInput, setConfirmWordInput] = useState('')
  const [clearingAll, setClearingAll] = useState(false)

  const [logoutOpen, setLogoutOpen] = useState(false)
  const [eraseOnLogout, setEraseOnLogout] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [iosSheetOpen, setIosSheetOpen] = useState(false)
  const { canInstall, isInstalled, isIos, isIosSafari, promptInstall } = useInstallPrompt()

  const requiredConfirmWord = t('settings.storage.clearAllConfirmWord')

  useEffect(() => {
    let active = true
    async function loadSettingsAndStorage() {
      try {
        const [savedTheme, savedLocale, unsynced, allReceipts] = await Promise.all([
          getSetting(SETTING_KEYS.THEME),
          getSetting(SETTING_KEYS.LOCALE),
          getUnsyncedReceiptCount(),
          getAllReceipts(),
        ])
        if (!active) return

        setUnsyncedCount(unsynced)

        if (savedTheme === THEMES[1] || savedTheme === THEMES[2]) {
          setTheme(savedTheme)
          applyTheme(savedTheme)
        } else {
          setTheme(THEMES[0])
          applyTheme(THEMES[0])
        }

        if (
          savedLocale &&
          (SUPPORTED_LOCALES as readonly string[]).includes(savedLocale)
        ) {
          setLocale(savedLocale as SupportedLocale)
        }

        if (typeof navigator !== 'undefined' && navigator.storage) {
          if (typeof navigator.storage.estimate === 'function') {
            const est = await navigator.storage.estimate()
            if (active && typeof est.usage === 'number' && typeof est.quota === 'number') {
              setStorageEstimate({
                usageMb: (est.usage / (1024 * 1024)).toFixed(2),
                quotaMb: (est.quota / (1024 * 1024)).toFixed(0),
              })
            }
          }
          if (allReceipts.length > 0 && typeof navigator.storage.persist === 'function') {
            const granted = await navigator.storage.persist()
            if (active) setPersistentGranted(granted)
          } else if (typeof navigator.storage.persisted === 'function') {
            const persisted = await navigator.storage.persisted()
            if (active) setPersistentGranted(persisted)
          }
        }
      } catch {
        if (active) showToast(t('settings.appearance.loadError'))
      }
    }

    void loadSettingsAndStorage()
    const onDataChange = () => {
      void loadSettingsAndStorage()
    }
    window.addEventListener(APP_EVENTS.DATA_CHANGE, onDataChange)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, onDataChange)
    }
  }, [showToast])

  const changeTheme = async (value: ThemeMode) => {
    setTheme(value)
    applyTheme(value)
    try {
      await saveSetting(SETTING_KEYS.THEME, value)
    } catch {
      showToast(t('settings.appearance.saveError'))
    }
  }

  const changeLocale = async (nextLocale: SupportedLocale) => {
    setLocale(nextLocale)
    setActiveLocale(nextLocale)
    try {
      await saveSetting(SETTING_KEYS.LOCALE, nextLocale)
    } catch {
      showToast(t('settings.appearance.saveError'))
    }
  }

  const downloadData = async () => {
    try {
      const data = await exportCleanDatabase()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${env.exportFilenamePrefix}-backup-${new Date().toISOString().slice(0, 10)}.json`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      showToast(t('settings.data.exportSuccess'))
    } catch {
      showToast(t('settings.data.exportError'))
    }
  }

  const readImport = async (file?: File) => {
    if (!file) return
    try {
      const text = await file.text()
      const preview = await parseAndValidateCleanImport(text, file.size)
      setImportPreview(preview)
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('settings.data.readFileError'))
    } finally {
      if (importInput.current) importInput.current.value = ''
    }
  }

  const confirmImport = async () => {
    if (!importPreview) return
    setImporting(true)
    try {
      const { added, skipped } = await importCleanDatabase(importPreview.bundle)
      setImportPreview(undefined)
      showToast(t('settings.data.importResultToast', { added, skipped }))
    } catch {
      showToast(t('settings.data.importError'))
    } finally {
      setImporting(false)
    }
  }

  const handleClearCache = async () => {
    await clearAppShellCaches()
    showToast(t('settings.storage.clearCacheSuccess'))
  }

  const handleClearSynced = async () => {
    const count = await clearSyncedReceipts()
    showToast(t('settings.storage.clearSyncedSuccess', { count }))
  }

  const handleConfirmClearAll = async () => {
    if (confirmWordInput.trim().toUpperCase() !== requiredConfirmWord.toUpperCase()) return
    setClearingAll(true)
    try {
      await clearAllLocalData()
      setClearAllOpen(false)
      setConfirmWordInput('')
      showToast(t('settings.storage.clearAllSuccess'))
      navigate(ROUTES.WELCOME, { replace: true })
    } finally {
      setClearingAll(false)
    }
  }

  const handleConfirmLogout = async () => {
    setSigningOut(true)
    try {
      await signOut(eraseOnLogout)
      setLogoutOpen(false)
      navigate(ROUTES.WELCOME, { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <>
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle', { appName: env.appName })}
      />
      <div className="page-stack">
        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('settings.appearance.title')}</h2>
          <div
            className="theme-options"
            role="group"
            aria-label={t('settings.appearance.themeAria')}
          >
            {(
              [
                {
                  value: THEMES[0],
                  label: t('settings.appearance.system'),
                  icon: <Sun size={18} />,
                },
                {
                  value: THEMES[1],
                  label: t('settings.appearance.light'),
                  icon: <Sun size={18} />,
                },
                {
                  value: THEMES[2],
                  label: t('settings.appearance.dark'),
                  icon: <Moon size={18} />,
                },
              ] as const
            ).map((option) => (
              <button
                aria-pressed={theme === option.value}
                className={
                  theme === option.value ? 'theme-option selected' : 'theme-option'
                }
                key={option.value}
                onClick={() => {
                  void changeTheme(option.value)
                }}
                type="button"
              >
                {option.icon}
                <span>{option.label}</span>
              </button>
            ))}
          </div>

          <div className="field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="settings-language-select">
              {t('settings.appearance.languageTitle')}
            </label>
            <select
              id="settings-language-select"
              aria-label={t('settings.appearance.languageAria')}
              value={locale}
              onChange={(e) => void changeLocale(e.target.value as SupportedLocale)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {t(`auth.register.languages.${loc}`)}
                </option>
              ))}
            </select>
          </div>
        </GlassCard>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('settings.data.title')}</h2>
          <p className="muted export-description">
            {t('settings.data.description', { appName: env.appName })}
          </p>
          <div className="settings-actions">
            <GlassButton
              onClick={() => {
                void downloadData()
              }}
            >
              <Download size={17} /> {t('settings.data.exportJsonButton')}
            </GlassButton>
            <GlassButton onClick={() => importInput.current?.click()}>
              <Upload size={17} /> {t('settings.data.importJsonButton')}
            </GlassButton>
            <input
              accept="application/json,.json"
              aria-label={t('settings.data.chooseBackupAria')}
              className="visually-hidden"
              onChange={(event) => {
                void readImport(event.target.files?.[0])
              }}
              ref={importInput}
              type="file"
            />
          </div>
        </GlassCard>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('settings.storage.title')}</h2>
          <p className="muted export-description">{t('settings.storage.description')}</p>

          <div className="glass-panel stack" style={{ padding: '0.75rem', gap: '0.35rem' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <HardDrive size={16} />
              <strong style={{ fontSize: '0.88rem' }}>
                {storageEstimate
                  ? t('settings.storage.usageText', storageEstimate)
                  : t('settings.storage.usageUnavailable')}
              </strong>
            </div>
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              {persistentGranted
                ? t('settings.storage.persistentGranted')
                : t('settings.storage.persistentDefault')}
            </span>
          </div>

          <div className="stack" style={{ gap: '0.6rem', marginTop: '0.75rem' }}>
            <GlassButton onClick={() => void handleClearCache()}>
              <Database size={16} /> {t('settings.storage.clearCacheButton')}
            </GlassButton>
            <GlassButton onClick={() => void handleClearSynced()}>
              <Trash2 size={16} /> {t('settings.storage.clearSyncedButton')}
            </GlassButton>
            <GlassButton
              className="void-action"
              onClick={() => {
                setConfirmWordInput('')
                setClearAllOpen(true)
              }}
            >
              <Trash2 size={16} /> {t('settings.storage.clearAllButton')}
            </GlassButton>
          </div>
        </GlassCard>

        <GlassCard className="form-card">
          <h2 className="form-section-title">{t('settings.account.title')}</h2>
          {session ? (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <p className="muted" style={{ margin: 0 }}>
                {t('settings.account.signedInAs', {
                  identifier:
                    session.profile.phoneNumber ||
                    session.profile.ojaTag ||
                    session.profile.firstName,
                })}
              </p>
              <GlassButton
                onClick={() => {
                  setEraseOnLogout(false)
                  setLogoutOpen(true)
                }}
              >
                <LogOut size={16} /> {t('auth.logout.button')}
              </GlassButton>
            </div>
          ) : (
            <div className="stack" style={{ gap: '0.65rem' }}>
              <p className="muted" style={{ margin: 0 }}>
                {t('settings.account.offlineModeAs', {
                  businessName: lastBusinessName || env.appName,
                })}
              </p>
              <div className="settings-actions">
                <Link className="glass-button glass-button-primary" to={ROUTES.LOGIN}>
                  <LogIn size={16} /> {t('settings.account.signInButton')}
                </Link>
                <GlassButton
                  onClick={() => {
                    setEraseOnLogout(false)
                    setLogoutOpen(true)
                  }}
                >
                  <LogOut size={16} /> {t('auth.logout.button')}
                </GlassButton>
              </div>
            </div>
          )}
        </GlassCard>

        <GlassCard className="form-card">
          <div className="stack" style={{ gap: '0.55rem' }}>
            {!isInstalled && (canInstall || isIos) && (
              <GlassButton
                variant="primary"
                onClick={() => {
                  if (canInstall) {
                    void promptInstall()
                  } else if (isIos) {
                    setIosSheetOpen(true)
                  }
                }}
              >
                <Smartphone size={16} />
                <span>{t('common.pwa.installButton')}</span>
              </GlassButton>
            )}
            <Link to={ROUTES.FAQ} className="small-link row" style={{ gap: '0.45rem' }}>
              <CircleHelp size={16} /> {t('settings.more.faqTitle')}
            </Link>
            <Link to={ROUTES.PRIVACY} className="small-link row" style={{ gap: '0.45rem' }}>
              <ShieldCheck size={16} /> {t('settings.more.privacyTitle')}
            </Link>
            <Link to={ROUTES.TERMS} className="small-link row" style={{ gap: '0.45rem' }}>
              <FileText size={16} /> {t('settings.more.termsTitle')}
            </Link>
            <a
              href={EXTERNAL_URLS.mailtoSupport(env.supportEmail)}
              className="small-link row"
              style={{ gap: '0.45rem' }}
            >
              <Mail size={16} /> {env.supportEmail}
            </a>
          </div>
        </GlassCard>

        <GlassCard className="settings-note">
          <strong>{t('settings.offlineNoteTitle')}</strong>
          <p>{t('settings.offlineNoteDescription')}</p>
        </GlassCard>
      </div>

      <BottomSheet
        onClose={() => setImportPreview(undefined)}
        open={Boolean(importPreview)}
        title={t('settings.importSheet.title')}
      >
        <div className="import-sheet">
          <div>
            <h2>{t('settings.importSheet.heading')}</h2>
            <p>{t('settings.importSheet.description')}</p>
          </div>
          <div className="import-counts">
            <span>
              {t('settings.importSheet.newReceiptsCount', {
                count: importPreview?.newReceiptsCount ?? 0,
              })}
            </span>
            <span>
              {t('settings.importSheet.duplicateSkippedCount', {
                count: importPreview?.duplicateReceiptsCount ?? 0,
              })}
            </span>
            <span>
              {t('settings.importSheet.customersCount', {
                count: importPreview?.customersCount ?? 0,
              })}
            </span>
          </div>
          <GlassButton
            disabled={importing}
            onClick={() => {
              void confirmImport()
            }}
            variant="primary"
          >
            {importing
              ? t('settings.importSheet.importingButton')
              : t('settings.importSheet.confirmButton')}
          </GlassButton>
          <GlassButton
            disabled={importing}
            onClick={() => setImportPreview(undefined)}
          >
            {t('common.actions.cancel')}
          </GlassButton>
        </div>
      </BottomSheet>

      <BottomSheet
        open={clearAllOpen}
        onClose={() => setClearAllOpen(false)}
        title={t('settings.storage.clearAllSheetTitle')}
      >
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            {t('settings.storage.clearAllSheetWarning', { count: unsyncedCount })}
          </p>
          <div className="field">
            <label htmlFor="clear-all-confirm-input">
              {t('settings.storage.clearAllConfirmLabel', {
                word: requiredConfirmWord,
              })}
            </label>
            <input
              id="clear-all-confirm-input"
              className="input mono"
              value={confirmWordInput}
              onChange={(e) => setConfirmWordInput(e.target.value)}
              placeholder={requiredConfirmWord}
            />
          </div>
          <GlassButton
            variant="primary"
            disabled={
              clearingAll ||
              confirmWordInput.trim().toUpperCase() !==
                requiredConfirmWord.toUpperCase()
            }
            onClick={() => void handleConfirmClearAll()}
          >
            {t('settings.storage.clearAllConfirmButton')}
          </GlassButton>
          <GlassButton
            disabled={clearingAll}
            onClick={() => setClearAllOpen(false)}
          >
            {t('common.actions.cancel')}
          </GlassButton>
        </div>
      </BottomSheet>

      <BottomSheet
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title={t('auth.logout.sheetTitle', { appName: env.appName })}
      >
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            {t('auth.logout.sheetDescription')}
          </p>

          <label className="glass-panel radio-option-card">
            <input
              type="radio"
              name="logout-data-mode"
              checked={!eraseOnLogout}
              onChange={() => setEraseOnLogout(false)}
            />
            <div>
              <strong>{t('auth.logout.keepOptionTitle')}</strong>
              <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>
                {t('auth.logout.keepOptionDesc')}
              </p>
            </div>
          </label>

          <label className="glass-panel radio-option-card">
            <input
              type="radio"
              name="logout-data-mode"
              checked={eraseOnLogout}
              onChange={() => setEraseOnLogout(true)}
            />
            <div>
              <strong>{t('auth.logout.eraseOptionTitle')}</strong>
              <p className="muted" style={{ margin: '0.2rem 0 0', fontSize: '0.82rem' }}>
                {t('auth.logout.eraseOptionDesc')}
              </p>
            </div>
          </label>

          {eraseOnLogout && unsyncedCount > 0 && (
            <div className="error-banner" role="alert">
              {t('auth.logout.unsyncedWarning', { count: unsyncedCount })}
            </div>
          )}

          <GlassButton
            variant="primary"
            disabled={signingOut}
            onClick={() => void handleConfirmLogout()}
          >
            {signingOut ? t('auth.logout.signingOut') : t('auth.logout.confirmButton')}
          </GlassButton>
          <GlassButton
            disabled={signingOut}
            onClick={() => setLogoutOpen(false)}
          >
            {t('common.actions.cancel')}
          </GlassButton>
        </div>
      </BottomSheet>

      <IosInstallSheet
        open={iosSheetOpen}
        onClose={() => setIosSheetOpen(false)}
        isIosSafari={isIosSafari}
      />
    </>
  )
}
