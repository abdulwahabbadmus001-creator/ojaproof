type SkeletonProps = { width?: string; height?: number; className?: string }

export function Skeleton({ width = '100%', height = 16, className = '' }: SkeletonProps) {
  return <div aria-hidden="true" className={`skeleton${className ? ` ${className}` : ''}`} style={{ width, height }} />
}
