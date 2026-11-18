import type { ReactNode } from 'react'

type FormFieldProps = {
  label: string
  error?: string
  action?: ReactNode
  children: ReactNode
}

export function FormField({ label, error, action, children }: FormFieldProps) {
  return (
    <div className="field">
      <div className="field-label-row"><label>{label}</label>{action}</div>
      {children}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  )
}
