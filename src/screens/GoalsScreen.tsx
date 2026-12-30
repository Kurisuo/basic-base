import { Check, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { SegmentBar } from '../components/SegmentBar'
import { format } from '../data/dates'
import type { Day } from '../data/dates'
import { formatValue, goalStatus, isBehind } from '../data/lifeGoals'
import type { GoalStatus } from '../data/lifeGoals'
import { plural } from '../data/labels'
import { useStore } from '../data/store'
import type { LifeGoal } from '../data/types'
import './GoalsScreen.css'

interface GoalsScreenProps {
  today: Day
  /** Opens the goal sheet: on a goal to update it, or with null for a new one. */
  onOpenGoal: (id: string | null) => void
}

export function GoalsScreen({ today, onOpenGoal }: GoalsScreenProps) {
  const goals = useStore((state) => state.lifeGoals)
  const statuses = goals.map((goal) => ({ goal, status: goalStatus(goal, today) }))
  const active = statuses.filter((g) => !g.status.reached)
  const reached = statuses.filter((g) => g.status.reached)

  return (
    <main>
      <header className="screen-header">
        <div>
          <p className="overline">Numbers worth reaching</p>
          <h1 className="screen-title">Goals</h1>
        </div>
        <button
          className="round-btn"
          data-variant="fill"
          aria-label="New goal"
          onClick={() => onOpenGoal(null)}
        >
          <Plus size={22} strokeWidth={2.25} />
        </button>
      </header>

      <div className="stack goals-stack">
        {goals.length === 0 && (
          <section className="card empty">
            <h2 className="empty-title">Set your first goal</h2>
            <p className="empty-body">
              A number to reach by a date, like money saved or your bodyweight. You update it
              when it changes.
            </p>
            <button className="primary-btn" onClick={() => onOpenGoal(null)}>
              Add a goal
            </button>
          </section>
        )}

        {active.map(({ goal, status }) => (
          <GoalCard key={goal.id} goal={goal} status={status} onOpen={() => onOpenGoal(goal.id)} />
        ))}

        <TodoCard />

        {reached.length > 0 && (
          <details className="reached">
            <summary className="reached-summary">
              <span>Reached</span>
              <span className="caption">{plural(reached.length, 'goal')}</span>
              <ChevronRight size={18} className="reached-chevron" aria-hidden="true" />
            </summary>
            <div className="stack">
              {reached.map(({ goal, status }) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  status={status}
                  onOpen={() => onOpenGoal(goal.id)}
                />
              ))}
            </div>
          </details>
        )}
      </div>
    </main>
  )
}

interface GoalCardProps {
  goal: LifeGoal
  status: GoalStatus
  onOpen: () => void
}

function GoalCard({ goal, status, onOpen }: GoalCardProps) {
  const fmt = (n: number) => formatValue(n, goal.unit)
  const behind = isBehind(goal, status)

  return (
    <section className="card" aria-label={goal.name}>
      <button
        className="goal-card-btn"
        onClick={onOpen}
        aria-label={`${goal.name}: ${fmt(status.current)} of ${fmt(goal.target)} by ${format.shortDateYear(goal.deadline)}. Update`}
      >
        <span className="goal-card-head">
          <span className="card-label">{goal.name}</span>
          <span className="caption">by {format.shortDateYear(goal.deadline)}</span>
        </span>
        <span className="goal-value">
          <span className="goal-number life-number">{fmt(status.current)}</span>
          <span className="goal-of">of {fmt(goal.target)}</span>
        </span>
      </button>
      <SegmentBar
        value={Math.round(status.fraction * 100)}
        max={100}
        segments={10}
        label={`${goal.name} progress`}
      />
      <p className="caption goal-caption" data-emphasis={behind || undefined}>
        {statusText(status, behind, fmt)}
      </p>
    </section>
  )
}

function statusText(status: GoalStatus, behind: boolean, fmt: (n: number) => string): string {
  if (status.reached) return 'Goal reached'
  if (status.daysLeft < 0) return `Deadline passed · ${fmt(status.remaining)} to go`
  const rate = status.rate ? ` · ${fmt(status.rate.amount)} a ${status.rate.per} to finish` : ''
  if (behind) return `${fmt(status.behind)} behind pace${rate}`
  return `On pace${rate}`
}

function TodoCard() {
  const todos = useStore((state) => state.todos)
  const add = useStore((state) => state.addTodo)
  const toggle = useStore((state) => state.toggleTodo)
  const clearDone = useStore((state) => state.clearDoneTodos)
  const restore = useStore((state) => state.restoreTodos)
  const [text, setText] = useState('')

  // Open ones first, each group in the order added.
  const sorted = [...todos.filter((t) => !t.done), ...todos.filter((t) => t.done)]
  const doneCount = todos.length - todos.filter((t) => !t.done).length

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) return
    add(text)
    setText('')
  }

  return (
    <section className="card" aria-label="To-do">
      <div className="todo-head">
        <h2 className="card-label">To-do</h2>
        {doneCount > 0 && (
          <button
            className="text-btn"
            data-tone="quiet"
            onClick={() => {
              const cleared = clearDone()
              toast(`Cleared ${plural(cleared.length, 'to-do')}`, {
                id: 'todos',
                action: { label: 'Undo', onClick: () => restore(cleared) },
              })
            }}
          >
            Clear done
          </button>
        )}
      </div>
      {sorted.length > 0 && (
        <ul className="todos">
          {sorted.map((todo) => (
            <li key={todo.id}>
              <button className="todo" aria-pressed={todo.done} onClick={() => toggle(todo.id)}>
                <span className="skin-check" aria-hidden="true">
                  <Check size={14} strokeWidth={3} />
                </span>
                <span className="todo-text">{todo.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="todo-add" onSubmit={submit}>
        <input
          className="field-input"
          aria-label="New to-do"
          placeholder="Add a to-do"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="submit"
          className="round-btn"
          data-variant="fill"
          aria-label="Add to-do"
          disabled={!text.trim()}
        >
          <Plus size={20} strokeWidth={2.25} />
        </button>
      </form>
    </section>
  )
}
