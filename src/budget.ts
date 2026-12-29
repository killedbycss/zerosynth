export function renderScale(width:number,height:number,quality:number){
  const budget=[800000,1950000,4100000][quality]
  const limit=[.92,1.35,2][quality]
  return Math.min(limit,Math.sqrt(budget/(width*height)))
}

// Pixel density only. Keep geometry, texture resolution, UI and audio unchanged.
// Hysteresis avoids chasing the frame rate during camera cuts and shader uploads.
export class FrameBudget {
  cooldown=0
  elapsed=0
  frames=0
  slow=0
  good=0
  level=0
  sample(dt:number){
    if(dt<=0||dt>1)return
    if(this.cooldown>0){this.cooldown-=dt;return}
    this.elapsed+=dt
    this.frames++
    if(dt>.022)this.slow++
    if(this.elapsed<2)return
    const fps=this.frames/this.elapsed
    const before=this.level
    if(fps<58||this.slow>this.frames*.105){
      this.level=Math.min(2,this.level+1)
      this.good=0
    }else if(fps>59&&this.slow<=1){
      if(++this.good>=8){this.level=Math.max(0,this.level-1);this.good=0}
    }else this.good=0
    this.frames=this.elapsed=this.slow=0
    if(before!==this.level){this.cooldown=1;return this.level}
  }
}
