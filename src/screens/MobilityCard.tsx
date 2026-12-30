import { Count } from '../components/Count'
import { GoalCheck } from '../components/GoalCheck'
import { SegmentBar } from '../components/SegmentBar'
import type { Day } from '../data/dates'
import { doneCount, listFor } from '../data/lifts'
import { onDay } from '../data/selectors'
import type { DayIndex } from '../data/selectors'
import { useStore } from '../data/store'
import './MobilityCard.css'

interface MobilityCardProps {
  index: DayIndex
  day: Day
  onOpen: () => void
}

// Morning mobility is part of every day, like skincare, whichever workout week
// it is. Its stretches live in the functional lists; this card opens them.
export function MobilityCard({ index, day, onOpen }: MobilityCardProps) {
  const exercises = useStore((state) => state.exercises)
  const total = listFor(exercises, 'mobility', 'functional').length
  const done = doneCount(onDay(index, day), 'mobility', 'functional', day)
  const left = Math.max(total - done, 0)

  return (
    <section className="card" aria-label="Morning mobility">
      <div className="goal-top">
        <div>
          <h2 className="card-label goal-label">
            Mobility <GoalCheck met={total > 0 && left === 0} />
          </h2>
          <p className="goal-value">
            <Count value={done} className="goal-number" />
            <span className="goal-of">of {total}</span>
          </p>
        </div>
      </div>
      {total > 0 && <SegmentBar value={done} max={total} segments={total} label="Mobility" />}
      <div className="mobility-foot">
        <p className="caption">
          {total === 0
            ? 'No stretches on the list'
            : left === 0
              ? 'Morning mobility done'
              : done === 0
                ? 'About 10 to 15 minutes, after warming up'
                : `${left} to go`}
        </p>
        <button className="text-btn" onClick={onOpen}>
          {done === 0 ? 'Start' : 'Open'}
        </button>
      </div>
    </section>
  )
}
