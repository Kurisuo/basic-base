import { Check, Plus } from 'lucide-react'
import { Count } from '../components/Count'
import { GoalCheck } from '../components/GoalCheck'
import { SegmentBar } from '../components/SegmentBar'
import { addDays, format, weekOf } from '../data/dates'
import type { Day } from '../data/dates'
import { ofKind, onDay } from '../data/selectors'
import type { DayIndex } from '../data/selectors'
import { shampooStatus, washedOn } from '../data/shampoo'
import type { ShampooStatus } from '../data/shampoo'
import { useStore } from '../data/store'

interface ShampooCardProps {
  index: DayIndex
  day: Day
  today: Day
}

export function ShampooCard({ index, day, today }: ShampooCardProps) {
  const plan = useStore((state) => state.goals.shampooDays)
  const log = useStore((state) => state.log)
  const remove = useStore((state) => state.remove)

  const washed = washedOn(index, day)
  const washes = weekOf(today).filter((d) => washedOn(index, d)).length
  const status = shampooStatus(index, day, today, plan)

  // One wash a day at most, so the button is a toggle rather than a counter.
  const toggle = () => {
    if (washed) ofKind(onDay(index, day), 'shampoo').forEach((entry) => remove(entry.id))
    else log('shampoo', 1, day)
  }

  return (
    <section className="card" aria-label="Scalp shampoo">
      <div className="goal-top">
        <div>
          <h2 className="card-label goal-label">
            Scalp shampoo <GoalCheck met={washes >= plan.length} />
          </h2>
          <p className="goal-value">
            <Count value={washes} className="goal-number" />
            <span className="goal-of">of {plan.length} this week</span>
          </p>
        </div>
        <button
          className="round-btn wash-btn"
          aria-pressed={washed}
          aria-label={washed ? 'Washed. Tap to undo' : 'Mark shampoo wash'}
          onClick={toggle}
        >
          <span className="wash-icon" data-icon="plus" aria-hidden="true">
            <Plus size={22} strokeWidth={2.25} />
          </span>
          <span className="wash-icon" data-icon="check" aria-hidden="true">
            <Check size={22} strokeWidth={2.5} />
          </span>
        </button>
      </div>
      <SegmentBar value={washes} max={plan.length} segments={plan.length} label="Washes this week" />
      <p
        className="caption goal-caption"
        data-emphasis={status.kind === 'due' || status.kind === 'makeup' || undefined}
      >
        {statusText(status, day === today, today)}
      </p>
    </section>
  )
}

function statusText(status: ShampooStatus, isToday: boolean, today: Day): string {
  const when = (day: Day) => (day === addDays(today, 1) ? 'tomorrow' : format.weekday(day))
  switch (status.kind) {
    case 'washed':
      return isToday ? `Done. Next wash ${when(status.next)}` : 'Washed'
    case 'due':
      return 'Wash day'
    case 'rest':
      return `Washed yesterday, so skip today. Next wash ${when(status.next)}`
    case 'makeup':
      return `Missed ${format.weekday(status.missed)}, so wash today`
    case 'missed':
      return 'Missed this wash'
    case 'off':
      return status.next ? `Next wash ${when(status.next)}` : 'Not a wash day'
  }
}
