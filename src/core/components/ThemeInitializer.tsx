import { useEffect } from 'react'
import { SETTING_KEYS, THEMES } from '../../config/constants'
import { t } from '../../content'
import { getSetting } from '../../modules/proof/db/repository'
import { useToast } from './useToast'

export function ThemeInitializer() {
  const { showToast } = useToast()

  useEffect(() => {
    let active = true
    void getSetting(SETTING_KEYS.THEME)
      .then((theme) => {
        if (!active) return
        if (theme === THEMES[1] || theme === THEMES[2]) {
          document.documentElement.dataset.theme = theme
        } else {
          delete document.documentElement.dataset.theme
        }
      })
      .catch(() => showToast(t('errors.settings.themeLoadFailed')))
    return () => {
      active = false
    }
  }, [showToast])

  return null
}
