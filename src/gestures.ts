export type Gesture = 'horizontal' | 'vertical'

export function classifyGesture(dx: number, dy: number, isTouch: boolean, hasSector: boolean): Gesture | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= 12) return null
  return isTouch && hasSector && Math.abs(dy) > Math.abs(dx) * 1.2 ? 'vertical' : Math.abs(dx) > Math.abs(dy) * 1.2 ? 'horizontal' : null
}

export function swipeSectorSpeed(current: number, stepDifference: number, increment = .12): number {
  return Math.max(-1.5, Math.min(0, Math.round((current - stepDifference * increment)*100)/100))
}
