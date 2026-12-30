import './SegmentBar.css'

interface SegmentBarProps {
  value: number
  max: number
  segments: number
  label: string
}

// The one progress motif in the app: a goal split into equal segments that
// fill as you log. Going past the goal leaves the bar full.
export function SegmentBar({ value, max, segments, label }: SegmentBarProps) {
  const count = Math.max(1, Math.min(16, Math.round(segments)))
  const perSegment = max / count

  return (
    <div
      className="segbar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      {Array.from({ length: count }, (_, i) => {
        const fill = Math.max(0, Math.min(1, (value - i * perSegment) / perSegment))
        return (
          <span key={i} className="segbar-seg">
            <span className="segbar-fill" style={{ transform: `scaleX(${fill})` }} />
          </span>
        )
      })}
    </div>
  )
}
