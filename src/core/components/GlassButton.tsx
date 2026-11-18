import type { ButtonHTMLAttributes } from 'react'

type GlassButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet'
}

export function GlassButton({ className = '', variant = 'secondary', ...props }: GlassButtonProps) {
  return <button className={`glass-button glass-button-${variant}${className ? ` ${className}` : ''}`} {...props} />
}
