export const revolution = 2 * Math.PI
const duration = 7

// Keep the axial orientation independent of camera changes and mesh lifetimes.
export class Rotation {
  angle = 0
  private tour: number | null = null

  turn(delta: number) {
    this.tour = null
    this.angle = (this.angle + delta) % revolution
  }

  inspect() {
    this.tour = 0
  }

  update(dt: number, speed: number) {
    if (this.tour === null) {
      this.turn(dt * speed)
      return
    }
    const ease = (x: number) => x * x * (3 - 2 * x)
    const next = Math.min(1, this.tour + dt / duration)
    this.angle = (this.angle + revolution * (ease(next) - ease(this.tour))) % revolution
    this.tour = next === 1 ? null : next
  }
}
