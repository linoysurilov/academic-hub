import { useEffect, useState } from 'react'

function currentKey() {
  const now = new Date()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

/**
 * מחזיר את התאריך של היום (YYYY-MM-DD) ומתעדכן כשהיום מתחלף —
 * גם כשהאפליקציה נשארת פתוחה ברקע כמה ימים (למשל באייפד/אייפון).
 */
export function useTodayKey(): string {
  const [key, setKey] = useState(currentKey)

  useEffect(() => {
    const refresh = () => setKey((prev) => {
      const next = currentKey()
      return next === prev ? prev : next
    })
    const interval = window.setInterval(refresh, 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])

  return key
}
