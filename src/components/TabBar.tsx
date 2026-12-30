import { CalendarCheck, ChartNoAxesColumn, Target } from 'lucide-react'
import './TabBar.css'

export type Tab = 'today' | 'goals' | 'progress'

const TABS = [
  { id: 'today', label: 'Today', Icon: CalendarCheck },
  { id: 'goals', label: 'Goals', Icon: Target },
  { id: 'progress', label: 'Progress', Icon: ChartNoAxesColumn },
] as const

interface TabBarProps {
  tab: Tab
  onChange: (tab: Tab) => void
}

export function TabBar({ tab, onChange }: TabBarProps) {
  return (
    <nav className="tabbar" aria-label="Sections">
      <div className="tabbar-inner">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            className="tab"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => onChange(id)}
          >
            <Icon size={24} strokeWidth={tab === id ? 2.25 : 1.9} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  )
}
