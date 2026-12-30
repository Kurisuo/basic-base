import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { Check, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Count } from '../components/Count'
import { GoalCheck } from '../components/GoalCheck'
import type { Day } from '../data/dates'
import { plural } from '../data/labels'
import { isWorkoutDay, onDay } from '../data/selectors'
import type { DayIndex } from '../data/selectors'
import { doneStepIds, stepsFor, timeOfDay } from '../data/skin'
import { useStore } from '../data/store'
import type { SkinTime } from '../data/types'
import './SkinCard.css'

interface SkinCardProps {
  index: DayIndex
  day: Day
  today: Day
  onEdit: () => void
}

const TIME_NAME: Record<SkinTime, string> = { am: 'Morning', pm: 'Night' }

// Shows the routine that fits the clock today, and the morning for past days.
// iOS keeps the app open for hours, so the clock is re-read when it comes back.
function useTimeOfDay(): SkinTime {
  const [time, setTime] = useState(() => timeOfDay(new Date()))
  useEffect(() => {
    const check = () => setTime(timeOfDay(new Date()))
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return time
}

export function SkinCard({ index, day, today, onEdit }: SkinCardProps) {
  const steps = useStore((state) => state.skinSteps)
  const toggle = useStore((state) => state.toggleSkinStep)
  const completeAll = useStore((state) => state.completeSkinSteps)
  const clock = useTimeOfDay()
  const auto: SkinTime = day === today ? clock : 'am'
  // A pick holds until the clock moves on to the other routine.
  const [picked, setPicked] = useState<{ time: SkinTime; auto: SkinTime } | null>(null)
  const time = picked && picked.auto === auto ? picked.time : auto
  const setTime = (next: SkinTime) => setPicked({ time: next, auto })

  const entries = onDay(index, day)
  const done = doneStepIds(entries)
  const am = stepsFor(steps, 'am', day)
  const pm = stepsFor(steps, 'pm', day)
  const shown = time === 'am' ? am : pm
  const countDone = (list: typeof am) => list.filter((s) => done.has(s.id)).length
  const shownDone = countDone(shown)
  const allDone = countDone(am) === am.length && countDone(pm) === pm.length && am.length + pm.length > 0
  const left = shown.length - shownDone

  // After a workout, the sweat is worth washing off at night.
  const rinse = time === 'pm' && isWorkoutDay(entries) && left > 0

  return (
    <section className="card" aria-label="Skincare">
      <div className="goal-top">
        <div>
          <h2 className="card-label goal-label">
            Skincare <GoalCheck met={allDone} />
          </h2>
          <p className="goal-value">
            <Count value={shownDone} className="goal-number" />
            <span className="goal-of">of {shown.length}</span>
          </p>
        </div>
        <ToggleGroup
          className="segmented skin-times"
          aria-label="Routine"
          value={[time]}
          onValueChange={([value]) => value && setTime(value as SkinTime)}
        >
          {(['am', 'pm'] as const).map((t) => {
            const list = t === 'am' ? am : pm
            const complete = list.length > 0 && countDone(list) === list.length
            return (
              <Toggle
                key={t}
                className="segmented-item skin-time"
                value={t}
                aria-label={`${TIME_NAME[t]} routine${complete ? ', done' : ''}`}
                data-complete={complete || undefined}
              >
                {t === 'am' ? <Sun size={16} strokeWidth={2.25} /> : <Moon size={16} strokeWidth={2.25} />}
                {t.toUpperCase()}
              </Toggle>
            )
          })}
        </ToggleGroup>
      </div>

      {shown.length === 0 ? (
        <p className="skin-empty">No {TIME_NAME[time].toLowerCase()} steps today.</p>
      ) : (
        <ul className="skin-steps">
          {shown.map((step) => {
            const checked = done.has(step.id)
            return (
              <li key={step.id}>
                <button
                  className="skin-step"
                  aria-pressed={checked}
                  onClick={() => toggle(step.id, day)}
                >
                  <span className="skin-check" aria-hidden="true">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <span className="skin-text">
                    <span className="skin-name">{step.name || 'Untitled step'}</span>
                    {step.product && <span className="skin-product">{step.product}</span>}
                    {step.tip && !checked && <span className="skin-tip">{step.tip}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="skin-foot">
        <p className="caption" data-emphasis={rinse || undefined}>
          {shown.length === 0
            ? ''
            : rinse
              ? 'Workout logged, so cleanse well tonight'
              : left === 0
                ? `${TIME_NAME[time]} routine done`
                : `${plural(left, 'step')} left`}
        </p>
        <div className="skin-actions">
          {left > 1 && (
            <button
              className="text-btn"
              onClick={() => completeAll(shown.map((s) => s.id), day)}
            >
              Done all
            </button>
          )}
          <button className="text-btn" data-tone="quiet" onClick={onEdit}>
            Edit
          </button>
        </div>
      </div>
    </section>
  )
}
