import { useEffect, useState } from 'react'
import { APP_EVENTS } from '../../../config/constants'
import { getReceiptCountPending } from '../db/repository'

export function usePendingCount(): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let active = true
    const refresh = () => {
      void getReceiptCountPending().then((nextCount) => {
        if (active) setCount(nextCount)
      })
    }
    refresh()
    window.addEventListener(APP_EVENTS.DATA_CHANGE, refresh)
    return () => {
      active = false
      window.removeEventListener(APP_EVENTS.DATA_CHANGE, refresh)
    }
  }, [])

  return count
}
