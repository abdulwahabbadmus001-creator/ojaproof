import { createContext, useContext } from 'react'
import type { RegisterPayload } from '../../api/client'
import type { AuthSessionPayload } from '../proof/db/types'

export type SessionContextValue = {
  session: AuthSessionPayload | null
  loading: boolean
  wasLoggedIn: boolean
  requiresSignIn: boolean
  lastBusinessName: string
  lastUserIdentifier: string
  signIn: (identifier: string, pin: string) => Promise<AuthSessionPayload>
  register: (payload: RegisterPayload) => Promise<AuthSessionPayload>
  resetPin: (payload: {
    identifier: string
    securityAnswer: string
    newPin: string
  }) => Promise<AuthSessionPayload>
  signOut: (eraseLocalData: boolean) => Promise<void>
  refreshSession: () => Promise<void>
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) {
    throw new Error('useSession must be used within SessionProvider')
  }
  return ctx
}
