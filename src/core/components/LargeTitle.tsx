import { useEffect, useState, type ReactNode } from 'react'

type LargeTitleProps = {
  title: string
  subtitle?: string
  action?: ReactNode
}

export function LargeTitle({ title, subtitle, action }: LargeTitleProps) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 26)
    updateScroll()
    window.addEventListener('scroll', updateScroll, { passive: true })
    return () => window.removeEventListener('scroll', updateScroll)
  }, [])

  return (
    <header className={`large-title-wrap${scrolled ? ' is-scrolled' : ''}`}>
      <div className="screen-heading-row">
        <h1 className="large-title">{title}</h1>
        {action}
      </div>
      {!scrolled && subtitle && <p className="large-title-subtitle">{subtitle}</p>}
    </header>
  )
}
