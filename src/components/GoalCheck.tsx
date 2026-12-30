import { Check } from 'lucide-react'
import './GoalCheck.css'

// Stays mounted so reaching a goal and undoing it both transition.
export function GoalCheck({ met }: { met: boolean }) {
  return (
    <>
      <span className="goal-check" data-met={met || undefined} aria-hidden="true">
        <Check size={12} strokeWidth={3.5} />
      </span>
      {met && <span className="sr-only">Goal reached</span>}
    </>
  )
}
