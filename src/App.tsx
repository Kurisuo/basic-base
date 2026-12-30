import { useState } from 'react'
import { Toaster } from 'sonner'
import { TabBar } from './components/TabBar'
import type { Tab } from './components/TabBar'
import { startOfWeek } from './data/dates'
import type { Day } from './data/dates'
import type { Program, Split } from './data/types'
import { useToday } from './hooks/useToday'
import { GoalsScreen } from './screens/GoalsScreen'
import { Progress } from './screens/Progress'
import { Today } from './screens/Today'
import { LifeGoalSheet } from './sheets/LifeGoalSheet'
import { SettingsSheet } from './sheets/SettingsSheet'
import { SkinSheet } from './sheets/SkinSheet'
import { SplitSheet } from './sheets/SplitSheet'

// Sits just above the tab bar, clear of the home indicator.
const TOAST_OFFSET = { bottom: 'calc(var(--tabbar-h) + var(--safe-bottom) + 0.75rem)' }

export default function App() {
  const today = useToday()
  const [tab, setTab] = useState<Tab>('today')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [skinOpen, setSkinOpen] = useState(false)
  // Session remounts the sheet's fields each time it opens.
  const [goalSheet, setGoalSheet] = useState<{ open: boolean; id: string | null; session: number }>({
    open: false,
    id: null,
    session: 0,
  })
  // The day is fixed when the sheet opens, so a sheet left open across
  // midnight keeps logging to the day it was opened for.
  const [splitSheet, setSplitSheet] = useState<{
    open: boolean
    split: Split
    program: Program
    session: number
    day: Day
  }>({
    open: false,
    split: 'push',
    program: 'regular',
    session: 0,
    day: today,
  })

  // A picked day only holds while it is still in the current week; otherwise
  // the view follows today, including across midnight.
  const [picked, setPicked] = useState<Day | null>(null)
  const pickedIsCurrent =
    picked !== null && picked <= today && startOfWeek(picked) === startOfWeek(today)
  const day = pickedIsCurrent ? picked : today

  // The Today tab always lands on today, which also makes it the way back
  // from a past day.
  const changeTab = (next: Tab) => {
    setTab(next)
    setPicked(null)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <div className="app">
        {tab === 'today' ? (
          <Today
            today={today}
            day={day}
            onSelectDay={(next) => setPicked(next === today ? null : next)}
            onOpenSplit={(split, program) =>
              setSplitSheet((sheet) => ({ open: true, split, program, session: sheet.session + 1, day }))
            }
            onOpenSettings={() => setSettingsOpen(true)}
            onEditSkin={() => setSkinOpen(true)}
          />
        ) : tab === 'goals' ? (
          <GoalsScreen
            today={today}
            onOpenGoal={(id) =>
              setGoalSheet((sheet) => ({ open: true, id, session: sheet.session + 1 }))
            }
          />
        ) : (
          <Progress today={today} onGoToToday={() => changeTab('today')} />
        )}
      </div>

      <TabBar tab={tab} onChange={changeTab} />

      <SplitSheet
        open={splitSheet.open}
        onOpenChange={(open) => setSplitSheet((sheet) => ({ ...sheet, open }))}
        split={splitSheet.split}
        program={splitSheet.program}
        day={splitSheet.day}
        isToday={splitSheet.day === today}
        session={splitSheet.session}
      />
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} today={today} />
      <SkinSheet open={skinOpen} onOpenChange={setSkinOpen} today={today} />
      <LifeGoalSheet
        open={goalSheet.open}
        onOpenChange={(open) => setGoalSheet((sheet) => ({ ...sheet, open }))}
        goalId={goalSheet.id}
        session={goalSheet.session}
        today={today}
      />

      <Toaster
        className="toaster"
        theme="system"
        position="bottom-center"
        offset={TOAST_OFFSET}
        mobileOffset={TOAST_OFFSET}
        toastOptions={{ duration: 4000 }}
      />
    </>
  )
}
