import { useState } from 'react'
import { addDays, format, weekdayOf, weekOf } from '../data/dates'
import type { Day } from '../data/dates'
import { plural } from '../data/labels'
import { isWorkoutDay, onDay, total, useDayIndex } from '../data/selectors'
import type { DayIndex } from '../data/selectors'
import { washedOn } from '../data/shampoo'
import { useStore } from '../data/store'
import type { Goals } from '../data/types'
import { ExerciseChart } from './ExerciseChart'
import './Progress.css'

const CALENDAR_WEEKS = 4

interface ProgressProps {
  today: Day
  onGoToToday: () => void
}

export function Progress({ today, onGoToToday }: ProgressProps) {
  const entries = useStore((state) => state.entries)
  const goals = useStore((state) => state.goals)
  const index = useDayIndex()

  return (
    <main>
      <header className="screen-header">
        <div>
          <p className="overline">Your basics over time</p>
          <h1 className="screen-title">Progress</h1>
        </div>
      </header>

      {entries.length === 0 ? (
        <section className="card empty">
          <h2 className="empty-title">Log your first day</h2>
          <p className="empty-body">
            Your consistency and weekly totals show up here once you start logging.
          </p>
          <button className="primary-btn" onClick={onGoToToday}>
            Go to Today
          </button>
        </section>
      ) : (
        <div className="stack progress-stack">
          <Consistency today={today} index={index} goals={goals} />
          <ExerciseChart entries={entries} />
        </div>
      )}
    </main>
  )
}

/** 0 nothing logged, 1 some, 2 goal met. */
type Level = 0 | 1 | 2

function levelOf(value: number, goal: number): Level {
  if (value >= goal) return 2
  return value > 0 ? 1 : 0
}

interface ConsistencyProps {
  today: Day
  index: DayIndex
  goals: Goals
}

function Consistency({ today, index, goals }: ConsistencyProps) {
  const [active, setActive] = useState<Day | null>(null)

  // Whole weeks, oldest first, so every column is the same weekday.
  const days = Array.from({ length: CALENDAR_WEEKS }, (_, i) =>
    weekOf(addDays(today, -7 * (CALENDAR_WEEKS - 1 - i))),
  ).flat()
  const elapsed = days.filter((day) => day <= today)

  const habits = [
    {
      name: 'Water',
      level: (day: Day) => levelOf(total(onDay(index, day), 'water'), goals.water),
    },
    {
      name: 'Meals',
      level: (day: Day) => levelOf(total(onDay(index, day), 'meal'), goals.meals),
    },
    {
      name: 'Workout',
      level: (day: Day): Level => (isWorkoutDay(onDay(index, day)) ? 2 : 0),
    },
    {
      name: 'Shampoo',
      level: (day: Day): Level => (washedOn(index, day) ? 2 : 0),
      // Measured against planned wash days, not every day.
      outOf: elapsed.filter((day) => goals.shampooDays.includes(weekdayOf(day))).length,
      unit: 'wash day',
    },
  ]

  const detail = (day: Day) => {
    const entries = onDay(index, day)
    return `${format.shortDate(day)}: ${total(entries, 'water')} oz, ${plural(
      total(entries, 'meal'),
      'meal',
    )}, ${isWorkoutDay(entries) ? 'workout' : 'no workout'}${washedOn(index, day) ? ', washed' : ''}`
  }

  return (
    <section className="card" aria-label="Consistency">
      <div className="progress-head">
        <h2 className="card-label">Consistency</h2>
        <p className="caption legend" aria-hidden="true">
          <span className="legend-swatch" data-level="1" />
          Some
          <span className="legend-swatch" data-level="2" />
          Goal met
        </p>
      </div>

      {/* Hover previews a day with a mouse; a tap selects it and it stays selected.
          Every calendar shows the same days, so only the first is read out and
          in the tab order; each of its days is labelled with the full detail. */}
      <div
        className="calendars"
        onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
      >
        {habits.map((habit, h) => {
          const met = elapsed.filter((day) => habit.level(day) === 2).length
          const readOut = h === 0
          return (
            <div key={habit.name} className="calendar">
              <h3 className="calendar-name">{habit.name}</h3>
              <div
                className="calendar-grid"
                role={readOut ? 'group' : undefined}
                aria-label={readOut ? `Days in the last ${CALENDAR_WEEKS} weeks` : undefined}
                aria-hidden={readOut ? undefined : 'true'}
              >
                {days.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className="calendar-cell"
                    data-level={day > today ? 'future' : habit.level(day)}
                    data-active={day === active || undefined}
                    disabled={day > today}
                    tabIndex={readOut ? undefined : -1}
                    aria-label={readOut && day <= today ? detail(day) : undefined}
                    aria-pressed={readOut && day <= today ? day === active : undefined}
                    onPointerEnter={(event) =>
                      event.pointerType === 'mouse' && day <= today && setActive(day)
                    }
                    onClick={() => day <= today && setActive(day)}
                  >
                    <span />
                  </button>
                ))}
              </div>
              <p className="caption">
                {met} of {plural(habit.outOf ?? elapsed.length, habit.unit ?? 'day')}
              </p>
            </div>
          )
        })}
      </div>

      <p className="caption calendar-detail">
        {active ? detail(active) : `Last ${CALENDAR_WEEKS} weeks. Tap a day for details.`}
      </p>
    </section>
  )
}
