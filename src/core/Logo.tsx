import { t } from '../content'

type LogoProps = {
  size?: number
  className?: string
  showWordmark?: boolean
}

export function Logo({ size = 40, className, showWordmark = false }: LogoProps) {
  const svgElement = (
    <svg
      aria-label={t('common.appName')}
      className={className}
      role="img"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
    >
      <rect width="64" height="64" rx="18" fill="var(--logo-bg)" />
      <path
        d="M18 12h28v36l-4.7-4-4.6 4-4.7-4-4.7 4-4.6-4-4.7 4V12Z"
        fill="var(--logo-paper)"
      />
      <path
        d="m27 28 4 4 8-9"
        stroke="var(--logo-check)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 37h14"
        stroke="var(--logo-line)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )

  if (!showWordmark) return svgElement

  return (
    <span className="brand-lockup">
      {svgElement}
      <strong className="brand-wordmark">{t('common.appName')}</strong>
    </span>
  )
}
