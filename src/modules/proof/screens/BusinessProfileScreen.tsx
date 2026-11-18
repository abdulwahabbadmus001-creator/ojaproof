import { Camera, Save } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { DEFAULT_BUSINESS_ID, DEFAULT_RECEIPT_PREFIX } from '../../../config/constants'
import { env } from '../../../config/env'
import { t } from '../../../content'
import { CopyButton } from '../../../core/components/CopyButton'
import { FormField } from '../../../core/components/FormField'
import { GlassButton } from '../../../core/components/GlassButton'
import { GlassCard } from '../../../core/components/GlassCard'
import { PageHeader } from '../../../core/components/PageHeader'
import { useToast } from '../../../core/components/useToast'
import { Logo } from '../../../core/Logo'
import { getBusiness, saveBusiness } from '../db/repository'
import type { BusinessProfile } from '../db/types'

const emptyBusiness: BusinessProfile = {
  id: DEFAULT_BUSINESS_ID,
  name: '',
  phone: '',
  email: '',
  address: '',
  receiptPrefix: DEFAULT_RECEIPT_PREFIX,
  logoBase64: '',
}

export function BusinessProfileScreen() {
  const { showToast } = useToast()
  const [profile, setProfile] = useState<BusinessProfile>(emptyBusiness)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    void getBusiness()
      .then((business) => {
        if (active) {
          setProfile(business)
          setLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false)
          showToast(t('settings.business.loadError'))
        }
      })
    return () => {
      active = false
    }
  }, [showToast])

  const update = (field: keyof Omit<BusinessProfile, 'id'>, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }))
  }

  const loadLogo = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast(t('settings.business.chooseImageError'))
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      const ratio = Math.min(256 / bitmap.width, 256 / bitmap.height, 1)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
      const context = canvas.getContext('2d')
      if (!context) throw new Error(t('settings.business.resizeError'))
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const dataUrl = canvas.toDataURL('image/png')
      if (new Blob([dataUrl]).size > env.maxLogoKb * 1024) {
        showToast(t('settings.business.logoTooLargeError', { maxKb: env.maxLogoKb }))
        return
      }
      update('logoBase64', dataUrl)
    } catch {
      showToast(t('settings.business.resizeError'))
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      await saveBusiness({
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        email: profile.email.trim(),
        address: profile.address.trim(),
        receiptPrefix: profile.receiptPrefix.trim() || DEFAULT_RECEIPT_PREFIX,
        logoBase64: profile.logoBase64,
      })
      showToast(t('settings.business.saveSuccess'))
    } catch {
      showToast(t('settings.business.saveError'))
    } finally {
      setSaving(false)
    }
  }

  const businessDetails = [profile.name, profile.phone, profile.email, profile.address]
    .filter(Boolean)
    .join('\n')

  return (
    <>
      <PageHeader
        title={t('settings.business.title')}
        subtitle={t('settings.business.subtitle')}
      />
      <form
        className="page-stack"
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <GlassCard className="form-card business-logo-card">
          <div className="business-logo-preview">
            {profile.logoBase64 ? (
              <img alt={t('settings.business.logoAlt')} src={profile.logoBase64} />
            ) : (
              <Logo size={60} />
            )}
          </div>
          <div className="business-logo-info">
            <strong>{t('settings.business.logoTitle')}</strong>
            <span>{t('settings.business.logoHint', { maxKb: env.maxLogoKb })}</span>
          </div>
          <label className="glass-button logo-upload-button">
            <Camera size={17} /> {t('settings.business.uploadButton')}
            <input
              accept="image/*"
              aria-label={t('settings.business.uploadAria')}
              onChange={(event) => {
                void loadLogo(event.target.files?.[0])
              }}
              type="file"
            />
          </label>
        </GlassCard>
        <GlassCard className="form-card">
          <div className="form-fields">
            <FormField label={t('settings.business.nameLabel')}>
              <input
                aria-label={t('settings.business.nameLabel')}
                autoComplete="organization"
                disabled={loading}
                onChange={(event) => update('name', event.target.value)}
                placeholder={t('settings.business.namePlaceholder')}
                value={profile.name}
              />
            </FormField>
            <FormField label={t('settings.business.phoneLabel')}>
              <input
                aria-label={t('settings.business.phoneLabel')}
                autoComplete="tel"
                disabled={loading}
                inputMode="tel"
                onChange={(event) => update('phone', event.target.value)}
                placeholder={t('settings.business.phonePlaceholder')}
                type="tel"
                value={profile.phone}
              />
            </FormField>
            <FormField label={t('settings.business.emailLabel')}>
              <input
                aria-label={t('settings.business.emailLabel')}
                autoComplete="email"
                disabled={loading}
                inputMode="email"
                onChange={(event) => update('email', event.target.value)}
                placeholder={t('settings.business.emailPlaceholder')}
                type="email"
                value={profile.email}
              />
            </FormField>
            <FormField label={t('settings.business.addressLabel')}>
              <textarea
                aria-label={t('settings.business.addressLabel')}
                disabled={loading}
                onChange={(event) => update('address', event.target.value)}
                placeholder={t('settings.business.addressPlaceholder')}
                value={profile.address}
              />
            </FormField>
            <FormField label={t('settings.business.prefixLabel')}>
              <input
                aria-label={t('settings.business.prefixLabel')}
                disabled={loading}
                maxLength={4}
                onChange={(event) => update('receiptPrefix', event.target.value.toUpperCase())}
                placeholder={t('settings.business.prefixPlaceholder')}
                value={profile.receiptPrefix}
              />
            </FormField>
          </div>
          {businessDetails && (
            <div className="business-copy-row">
              <span className="muted">{t('settings.business.copyDetailsLabel')}</span>
              <CopyButton text={businessDetails} />
            </div>
          )}
        </GlassCard>
        <GlassButton disabled={loading || saving} type="submit" variant="primary">
          <Save size={17} />{' '}
          {saving ? t('settings.business.savingButton') : t('settings.business.saveButton')}
        </GlassButton>
      </form>
    </>
  )
}
