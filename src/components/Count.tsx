import NumberFlow from '@number-flow/react'

// Logging happens many times a day, so digits settle well under 300ms rather
// than at the library's slower default. Reduced motion is respected by default.
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const spin = { duration: 250, easing: EASE_OUT }
const fade = { duration: 150, easing: EASE_OUT }

interface CountProps {
  value: number
  className?: string
}

export function Count({ value, className }: CountProps) {
  return (
    <NumberFlow
      value={value}
      className={className}
      transformTiming={spin}
      spinTiming={spin}
      opacityTiming={fade}
    />
  )
}
