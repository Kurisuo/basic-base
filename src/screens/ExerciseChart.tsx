import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Count } from '../components/Count'
import { format } from '../data/dates'
import { dayName, PROGRAM_SPLITS, programOf } from '../data/labels'
import { chartableExercises, describeSet, exerciseHistory, latestExercise } from '../data/lifts'
import type { Session } from '../data/lifts'
import { replay, stepFrom, targetsOf } from '../data/progression'
import { useStore } from '../data/store'
import type { Entry, Exercise } from '../data/types'

const MAX_POINTS = 12

export function ExerciseChart({ entries }: { entries: Entry[] }) {
  const exercises = useStore((state) => state.exercises)
  const options = useMemo(() => chartableExercises(exercises, entries), [exercises, entries])
  const [chosen, setChosen] = useState<string | null>(null)

  if (options.length === 0) {
    return (
      <section className="card" aria-label="Exercises">
        <h2 className="card-label">Exercises</h2>
        <p className="empty-body exercise-empty">
          Check off sets on a push, pull or legs day and each exercise shows up here, one point per session.
        </p>
      </section>
    )
  }

  // Defaults to whatever was logged most recently.
  const has = (id: string | null) => id !== null && options.some((o) => o.id === id)
  const latest = latestExercise(entries)
  const key = has(chosen) ? chosen! : has(latest) ? latest! : options[0].id

  return (
    <section className="card" aria-label="Exercises">
      <h2 className="card-label">Exercises</h2>
      {/* The visible name and arrow sit under an invisible native select, so the
          arrow hugs the name while tapping still opens the iOS picker. */}
      <label className="exercise-select">
        <span className="exercise-current" aria-hidden="true">
          {options.find((o) => o.id === key)?.name}
        </span>
        <ChevronDown size={20} strokeWidth={2.25} aria-hidden="true" />
        <select
          aria-label="Exercise"
          value={key}
          onChange={(event) => setChosen(event.target.value)}
        >
          {(['regular', 'functional'] as const).flatMap((program) =>
            // Morning mobility is stored with the functional lists; it gets its own group.
            [...PROGRAM_SPLITS[program], ...(program === 'functional' ? (['mobility'] as const) : [])].map((split) => {
            const group = options.filter((o) => o.split === split && programOf(o) === program)
            if (group.length === 0) return null
            return (
              <optgroup key={`${program}-${split}`} label={dayName(split, program)}>
                {group.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.archived ? `${o.name} (removed)` : o.name}
                  </option>
                ))}
              </optgroup>
            )
            }),
          )}
        </select>
      </label>
      <ExerciseTrend
        key={key}
        exercise={options.find((o) => o.id === key)!}
        history={exerciseHistory(entries, key)}
      />
    </section>
  )
}

function ExerciseTrend({ exercise, history }: { exercise: Exercise; history: Session[] }) {
  const sessions = history.slice(-MAX_POINTS)
  const offset = history.length - sessions.length
  const last = sessions[sessions.length - 1]
  const [activeDay, setActiveDay] = useState(last.day)
  const active = sessions.find((s) => s.day === activeDay) ?? last

  const bodyweight = exercise.bodyweight
  const targets = targetsOf(exercise)
  const plans = replay(exercise, history)
  const plan = plans[plans.length - 1]
  // The rep target each session was working toward, for the reference line.
  // Mobility holds one target; everything else follows the plan as it moved.
  const repTargets = sessions.map((_, i) =>
    exercise.split === 'mobility' ? targetsOf(exercise).repMax : plans[offset + i].repTarget,
  )

  const x = (i: number) => (sessions.length === 1 ? 50 : 6 + (i / (sessions.length - 1)) * 88)

  // Weight: a step line, because weight holds steady and then jumps.
  const weights = sessions.map((s) => s.topWeight)
  const wMin = Math.min(...weights)
  const wMax = Math.max(...weights)
  const wy = (w: number) => (wMin === wMax ? 50 : 14 + (1 - (w - wMin) / (wMax - wMin)) * 72)
  const weightPath = sessions
    .map((s, i) => (i === 0 ? `M${x(0)} ${wy(s.topWeight)}` : `H${x(i)} V${wy(s.topWeight)}`))
    .join(' ')

  // Reps: every checked set as a dot, against the rep target.
  const allReps = sessions.flatMap((s) => s.sets.map((set) => set.reps ?? 0))
  const rMin = Math.min(...allReps, targets.repMin, ...repTargets) - 1
  const rMax = Math.max(...allReps, ...repTargets) + 1
  const ry = (r: number) => 10 + (1 - (r - rMin) / (rMax - rMin)) * 80
  const targetPath = repTargets
    .map((t, i) => (i === 0 ? `M${x(0) - 4} ${ry(t)}` : `H${x(i)} V${ry(t)}`))
    .join(' ') + ` H${x(sessions.length - 1) + 4}`

  const sec = exercise.measure === 'seconds' ? ' sec' : ''
  const mobility = exercise.split === 'mobility'
  const headline = mobility ? targets.repMax : bodyweight ? plan.repTarget : (plan.weight ?? last.topWeight)
  const unit = bodyweight ? (sec ? 'second target' : 'rep target') : 'lb working weight'
  // Mobility holds its target; everything else steps up once it's hit.
  const next = mobility
    ? `Stretching holds steady: ${targets.sets} × ${targets.repMin === targets.repMax ? targets.repMax : `${targets.repMin}–${targets.repMax}`}${sec}.`
    : bodyweight
      ? plan.goUp
        ? `New target this session. Hit ${targets.sets} × ${plan.repTarget}${sec} to raise it again.`
        : `Hit ${targets.sets} × ${plan.repTarget}${sec} to raise it.`
      : plan.goUp
        ? `You've earned ${plan.weight} lb. Go up next session.`
        : `Hit ${targets.sets} × ${targets.repMax}${sec} at ${headline} lb to go up to ${stepFrom(targets, false, headline)} lb.`

  return (
    <>
      <p className="trend-value">
        <Count value={headline} className="trend-number" />
        <span className="trend-period">{unit}</span>
      </p>
      <p className="caption" data-tone={plan.goUp ? 'up' : undefined}>
        {next}
      </p>

      <div className="dual-chart">
        {!bodyweight && (
          <div className="chart-panel">
            <span className="chart-panel-label" aria-hidden="true">
              Weight, lb
            </span>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path className="weight-line" d={weightPath} vectorEffect="non-scaling-stroke" />
            </svg>
            {sessions.map((s, i) => {
              const stepUp = i > 0 && s.topWeight > sessions[i - 1].topWeight
              return (
                <span
                  key={s.day}
                  className="chart-dot"
                  data-active={s === active || undefined}
                  style={{ left: `${x(i)}%`, top: `${wy(s.topWeight)}%` }}
                  aria-hidden="true"
                >
                  {(stepUp || i === sessions.length - 1 || i === 0) && (
                    <span className="chart-dot-label" data-up={stepUp || undefined}>
                      {s.topWeight}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        )}

        <div className="chart-panel">
          <span className="chart-panel-label" aria-hidden="true">
            {sec ? 'Seconds per set' : 'Reps per set'}
          </span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="target-line" d={targetPath} vectorEffect="non-scaling-stroke" />
          </svg>
          <span
            className="target-label"
            style={{ top: `${ry(repTargets[repTargets.length - 1])}%` }}
            aria-hidden="true"
          >
            target {repTargets[repTargets.length - 1]}
            {sec}
          </span>
          {sessions.map((s, i) =>
            s.sets.map((set, j) => (
              <span
                key={`${s.day}-${j}`}
                className="rep-dot"
                data-hit={(set.reps ?? 0) >= repTargets[i] || undefined}
                style={{
                  left: `calc(${x(i)}% + ${(j - (s.sets.length - 1) / 2) * 8}px)`,
                  top: `${ry(set.reps ?? 0)}%`,
                }}
                aria-hidden="true"
              />
            )),
          )}
        </div>

        {/* One tall tap target per session, spanning both charts. */}
        {sessions.map((s, i) => {
          // Columns meet halfway between sessions and stop at the chart's edges,
          // so they tile it exactly and never push the page sideways.
          const start = i === 0 ? 0 : (x(i - 1) + x(i)) / 2
          const end = i === sessions.length - 1 ? 100 : (x(i) + x(i + 1)) / 2
          return (
            <button
              key={s.day}
              className="chart-column"
              style={
                {
                  left: `${start}%`,
                  width: `${end - start}%`,
                  '--point': `${((x(i) - start) / (end - start)) * 100}%`,
                } as CSSProperties
              }
              aria-pressed={s === active}
              aria-label={`${format.shortDate(s.day)}: ${describeSession(s)}`}
              onClick={() => setActiveDay(s.day)}
            />
          )
        })}
      </div>
      <p className="caption chart-axis" aria-hidden="true">
        <span>{format.shortDate(sessions[0].day)}</span>
        {sessions.length > 1 && <span>{format.shortDate(last.day)}</span>}
      </p>

      <p className="caption calendar-detail">
        {format.shortDate(active.day)}: {describeSession(active)}
      </p>
    </>
  )
}

/** "135 × 8, 135 × 8, 135 × 7", or "× 12, × 10" for bodyweight. */
function describeSession(session: Session): string {
  return session.sets.map((set) => describeSet(set, session.bodyweight, session.measure)).join(', ')
}
