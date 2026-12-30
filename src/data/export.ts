import { toDay } from './dates'
import { VERSION } from './migrations'
import { useStore } from './store'

// Everything lives only on this phone, so this is the way to keep a copy.
// On iPhone the share sheet can save it to Files or send it anywhere; where
// file sharing isn't available it downloads instead.
export async function exportData(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { entries, exercises, goals, skinSteps, lifeGoals, todos, week } = useStore.getState()
  const json = JSON.stringify(
    { app: 'basic-base', version: VERSION, exportedAt: new Date().toISOString(), state: { entries, exercises, goals, skinSteps, lifeGoals, todos, week } },
    null,
    2,
  )
  const name = `basic-base-${toDay(new Date())}.json`
  const file = new File([json], name, { type: 'application/json' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Basic Base data' })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Sharing failed for another reason: fall through to a download.
    }
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
