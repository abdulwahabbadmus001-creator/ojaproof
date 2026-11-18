import type { HTMLAttributes } from 'react'

type GlassCardProps = HTMLAttributes<HTMLDivElement> & {
  padded?: boolean
}

export function GlassCard({ className = '', padded = false, ...props }: GlassCardProps) {
  return (
    <div
      className={`glass-card${padded ? ' glass-card-padded' : ''}${className ? ` ${className}` : ''}`}
      {...props}
    />
  )
}
