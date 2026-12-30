import { useEffect, useState } from 'react'
import { toDay } from '../data/dates'
import type { Day } from '../data/dates'

// An installed app can sit open across midnight, so re-read the date whenever
// it comes back to the foreground and once a minute while it stays there.
export function useToday(): Day {
  const [today, setToday] = useState(() => toDay(new Date()))

  useEffect(() => {
    const check = () => setToday(toDay(new Date()))
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [])

  return today
}
