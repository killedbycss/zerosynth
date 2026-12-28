export type Gesture = 'horizontal' | 'vertical'

export function classifyGesture(dx:number, dy:number):Gesture | null {
  if (Math.max(Math.abs(dx),Math.abs(dy))<=12) return null
  if (Math.abs(dy)>Math.abs(dx)*1.2) return 'vertical'
  if (Math.abs(dx)>Math.abs(dy)*1.2) return 'horizontal'
  return null
}

export function trackSpeed(current:number, stepDifference:number, increment:number):number {
  return Math.max(-1.5,Math.min(0,Math.round((current-stepDifference*increment)*100)/100))
}
