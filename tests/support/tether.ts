import {Vector3} from 'three'

// A chain of short links. On release the planet end inherits the velocity
// of the last loaded frame. Keep the other end locked to the moving jaw.
export class Tether {
  readonly links=24
  readonly nodes=Array.from({length:this.links+1},()=>new Vector3())
  private previous=this.nodes.map(()=>new Vector3())
  private step=new Vector3()
  private jaw=new Vector3()
  private lengths=new Float32Array(this.links)
  private loaded=false
  private lastDt=1/60

  update(start:Vector3,end:Vector3,sag:number,unit:number,free:boolean,delta:number){
    const dt=Math.max(.001,Math.min(.1,delta))
    if(!free||!this.loaded){
      for(let i=0;i<=this.links;i++){
        const u=i/this.links
        const p=this.nodes[i]
        this.previous[i].copy(p)
        p.lerpVectors(start,end,u)
        const bend=Math.sin(Math.PI*u)
        p.y-=sag*bend
        p.z+=unit*.037*bend
        if(!this.loaded)this.previous[i].copy(p)
        if(i)this.lengths[i-1]=p.distanceTo(this.nodes[i-1])
      }
      this.loaded=true
      this.lastDt=dt
      return
    }
    const steps=Math.ceil(dt*120),h=dt/steps
    this.jaw.copy(this.nodes[0])
    for(let n=1;n<=steps;n++){
      this.nodes[0].lerpVectors(this.jaw,start,n/steps)
      for(let i=1;i<=this.links;i++){
        const p=this.nodes[i],last=this.previous[i]
        this.step.subVectors(p,last).multiplyScalar(Math.exp(-2*h)*h/this.lastDt)
        last.copy(p)
        p.add(this.step)
        p.y-=unit*.056*h*h
      }
      this.lastDt=h
      // Resolve length from the mouth outwards, propagating a release wave.
      for(let pass=0;pass<6;pass++)for(let i=1;i<=this.links;i++){
        const p=this.nodes[i],q=this.nodes[i-1]
        this.step.subVectors(p,q)
        const distance=Math.max(1e-6,this.step.length())
        this.step.multiplyScalar((1-this.lengths[i-1]/distance)*(i===1?1:.5))
        p.sub(this.step)
        if(i>1)q.add(this.step)
      }
    }
  }
}
