import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { useMemo } from 'react'
import { Count } from '../components/Count'
import { GoalCheck } from '../components/GoalCheck'
import { SegmentBar } from '../components/SegmentBar'
import { daysBetween, format, toDay, weekdayOf, weekOf } from '../data/dates'
import type { Day } from '../data/dates'
import { dayName, dayShort, plural, PROGRAM_NAME, PROGRAM_SPLITS } from '../data/labels'
import { doneCount, lastTrained, listFor } from '../data/lifts'
import { isWorkoutDay, ofKind, onDay, total, useDayIndex } from '../data/selectors'
import { washedOn } from '../data/shampoo'
import { useStore } from '../data/store'
import type { Entry, Program, Split } from '../data/types'
import { MobilityCard } from './MobilityCard'
import { ShampooCard } from './ShampooCard'
import { SkinCard } from './SkinCard'
import './Today.css'

interface TodayProps {
  today: Day
  day: Day
  onSelectDay: (day: Day) => void
  onOpenSplit: (split: Split, program: Program) => void
  onOpenSettings: () => void
  onEditSkin: () => void
}

export function Today({ today, day, onSelectDay, onOpenSplit, onOpenSettings, onEditSkin }: TodayProps) {
  const goals = useStore((state) => state.goals)
  const log = useStore((state) => state.log)
  const remove = useStore((state) => state.remove)
  const allEntries = useStore((state) => state.entries)
  const exercises = useStore((state) => state.exercises)
  const workoutWeek = useStore((state) => state.week)
  const setWorkoutWeek = useStore((state) => state.setWeek)
  const splits = PROGRAM_SPLITS[workoutWeek]
  const index = useDayIndex()

  const isToday = day === today
  const entries = onDay(index, day)
  const week = weekOf(today)
  const workoutDays = week.filter((d) => isWorkoutDay(onDay(index, d)))
  const shampooMark = (d: Day) =>
    washedOn(index, d) ? 'washed' : goals.shampooDays.includes(weekdayOf(d)) ? 'planned' : undefined

  const water = total(entries, 'water')
  const waterEntries = ofKind(entries, 'water')
  const meals = ofKind(entries, 'meal')

  // Scans every entry, so only when they or the day change.
  const lastBySplit = useMemo(
    () => new Map(splits.map((split) => [split, lastTrained(allEntries, split, workoutWeek, day)])),
    [allEntries, day, splits, workoutWeek],
  )

  const removeLast = (list: Entry[]) => {
    const last = list.at(-1)
    if (last) remove(last.id)
  }

  return (
    <main>
      <header className="screen-header">
        <div>
          <p className="overline">{isToday ? format.fullDate(day) : format.monthDay(day)}</p>
          <h1 className="screen-title">{isToday ? 'Today' : format.weekday(day)}</h1>
        </div>
        <button className="round-btn" data-variant="ghost" aria-label="Settings" onClick={onOpenSettings}>
          <SlidersHorizontal size={22} />
        </button>
      </header>

      <div className="week" role="group" aria-label="This week">
        {week.map((d) => (
          <button
            key={d}
            className="week-day"
            disabled={d > today}
            aria-pressed={d === day}
            aria-label={[
              format.fullDate(d),
              workoutDays.includes(d) && 'workout logged',
              shampooMark(d) === 'washed' && 'shampoo done',
              shampooMark(d) === 'planned' && 'shampoo day',
            ]
              .filter(Boolean)
              .join(', ')}
            data-today={d === today || undefined}
            data-workout={workoutDays.includes(d) || undefined}
            data-shampoo={shampooMark(d)}
            onClick={() => onSelectDay(d)}
          >
            <span className="week-letter">{format.weekdayLetter(d)}</span>
            <span className="week-date">{format.dayOfMonth(d)}</span>
            <span className="week-mark" aria-hidden="true" />
          </button>
        ))}
      </div>

      {/* Keyed by day so switching days swaps the numbers instead of animating between them. */}
      <div className="stack" key={day}>
        <section className="card" aria-label="Water">
          <div className="goal-top">
            <div>
              <h2 className="card-label goal-label">
                Water <GoalCheck met={water >= goals.water} />
              </h2>
              <p className="goal-value">
                <Count value={water} className="goal-number" />
                <span className="goal-of">of {goals.water} oz</span>
              </p>
            </div>
            <div className="goal-actions">
              <button
                className="round-btn"
                aria-label="Remove last water entry"
                disabled={waterEntries.length === 0}
                onClick={() => removeLast(waterEntries)}
              >
                <Minus size={20} strokeWidth={2.25} />
              </button>
              <button
                className="round-btn"
                data-variant="fill"
                aria-label={`Add ${goals.waterStep} ounces of water`}
                onClick={() => log('water', goals.waterStep, day)}
              >
                <Plus size={22} strokeWidth={2.25} />
              </button>
            </div>
          </div>
          <SegmentBar
            value={water}
            max={goals.water}
            segments={goals.water / goals.waterStep}
            label="Water"
          />
          <p className="caption goal-caption">
            {water >= goals.water ? 'Goal reached' : `${goals.water - water} oz to go`}
          </p>
        </section>

        <section className="card" aria-label="Meals">
          <div className="goal-top">
            <div>
              <h2 className="card-label goal-label">
                Meals <GoalCheck met={meals.length >= goals.meals} />
              </h2>
              <p className="goal-value">
                <Count value={meals.length} className="goal-number" />
                <span className="goal-of">of {goals.meals}</span>
              </p>
            </div>
            <div className="goal-actions">
              <button
                className="round-btn"
                aria-label="Remove last meal"
                disabled={meals.length === 0}
                onClick={() => removeLast(meals)}
              >
                <Minus size={20} strokeWidth={2.25} />
              </button>
              <button
                className="round-btn"
                data-variant="fill"
                aria-label="Add a meal"
                onClick={() => log('meal', 1, day)}
              >
                <Plus size={22} strokeWidth={2.25} />
              </button>
            </div>
          </div>
          <SegmentBar
            value={meals.length}
            max={goals.meals}
            segments={goals.meals}
            label="Meals"
          />
          <p className="caption goal-caption">{mealCaption(meals, day)}</p>
        </section>

        <section className="card" aria-label="Movement">
          <div className="move-head">
            <h2 className="card-label goal-label">
              Movement <GoalCheck met={workoutDays.length >= goals.workouts} />
            </h2>
            <p className="caption">
              {workoutDays.length} of {plural(goals.workouts, 'workout')} this week
            </p>
          </div>
          <SegmentBar
            value={workoutDays.length}
            max={goals.workouts}
            segments={goals.workouts}
            label="Workouts this week"
          />
          {/* Rotating weeks: the switch picks which lists the day buttons open. */}
          <ToggleGroup
            className="segmented week-switch"
            aria-label="Workout week"
            value={[workoutWeek]}
            onValueChange={([value]) => value && setWorkoutWeek(value as Program)}
          >
            {(['regular', 'functional'] as const).map((p) => (
              <Toggle key={p} className="segmented-item" value={p}>
                {PROGRAM_NAME[p]} week
              </Toggle>
            ))}
          </ToggleGroup>
          <div className="splits">
            {splits.map((split) => {
              const count = doneCount(entries, split, workoutWeek, day)
              const planned = listFor(exercises, split, workoutWeek).length
              const meta =
                count > 0
                  ? `${count} of ${plural(Math.max(count, planned), 'exercise')}`
                  : sinceLast(lastBySplit.get(split) ?? null, day)
              return (
                <button
                  key={split}
                  className="split-tile"
                  data-logged={count > 0 || undefined}
                  aria-label={`${dayName(split, workoutWeek)}, ${meta}`}
                  onClick={() => onOpenSplit(split, workoutWeek)}
                >
                  <span className="split-name">{dayShort(split, workoutWeek)}</span>
                  <span className="split-meta">{meta}</span>
                </button>
              )
            })}
          </div>
        </section>

        <SkinCard index={index} day={day} today={today} onEdit={onEditSkin} />

        <MobilityCard index={index} day={day} onOpen={() => onOpenSplit('mobility', 'functional')} />

        <ShampooCard index={index} day={day} today={today} />
      </div>
    </main>
  )
}

// How long since this split was trained, counted back from the day in view.
function sinceLast(last: Day | null, day: Day): string {
  if (!last) return 'Not yet'
  const days = daysBetween(last, day)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

function mealCaption(meals: Entry[], day: Day): string {
  const last = meals.at(-1)
  if (!last) return 'Nothing logged yet'
  // A meal backfilled onto another day has no meaningful clock time.
  if (toDay(new Date(last.at)) !== day) return `${plural(meals.length, 'meal')} logged`
  return `Last at ${format.time(last.at)}`
}
