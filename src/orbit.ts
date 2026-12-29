// Orthogonal axes before perspective projection. The reference ray points left.
export function orbitGeometry(width:number,height:number){
  const major=width<height?Math.max(width*.94,Math.min(height*.675,width*2.1)):Math.min(width*.96,height*2.1)
  const minor=Math.min(width,height)*.93
  const tilt=.065
  const portrait=width<height
  function angle(x:number,y:number){
    const u=portrait?y:x, v=portrait?x:y
    return Math.atan2((v-u*tilt)/minor,(u+v*tilt)/major)
  }
  return {major,minor,tilt,angle,ray:angle(-1,0)}
}
export function angleDelta(from:number,to:number){
  return Math.atan2(Math.sin(to-from),Math.cos(to-from))
}

// One orbit contains four bars of 16 sixteenth notes at the current tempo.
// Negative positions count down to the first passage through the ray.
export const stepsPerOrbit=64
export class OrbitClock {
  position:number
  next=0
  constructor(theta:number,ray:number){
    const turn=Math.PI*2
    this.position=-(((ray-theta)%turn+turn)%turn)/turn*stepsPerOrbit
  }
  advance(seconds:number,beat:number,play:(step:number,age:number)=>void){
    const interval=beat/4
    this.position+=seconds/interval
    // Do not replay a backlog after a suspended audio context.
    this.next=Math.max(this.next,Math.ceil(this.position-.1/interval))
    while(this.next<=this.position){
      play(this.next%stepsPerOrbit,(this.position-this.next)*interval)
      this.next++
    }
  }
  angle(ray:number,secondsSinceTick=0,beat=1){
    const position=this.position+secondsSinceTick*4/beat
    return ray+position*Math.PI*2/stepsPerOrbit
  }
}

// Undo perspective and tilt to identify an orbit even when its planet is far away.
export function orbitAt(x:number,y:number,width:number,height:number,phase:number,present:boolean[],offset=orbitOffset(phase)){
  const {major,minor,tilt}=orbitGeometry(width,height)
  const u=width<height?y:x,v=width<height?x:y
  const a=(u+v*tilt)/(major*(1+tilt*tilt))
  const b=(v-u*tilt)/(minor*(1+tilt*tilt))
  const depth=orbitDepth
  const radius=Math.hypot(a,b)/(1+b*depth)
  let closest=-1,limit=9/minor
  present.forEach((on,i)=>{
    const error=Math.abs(radius-(radii[i]+offset))
    if(on&&error<limit){closest=i;limit=error}
  })
  return closest
}
// Normalized to the short side. Preserve the spacing between adjacent paths.
export const orbitDepth=.04
export const diameters=[1.8,2.5,2.9,2.3,5.1,2.5,3.4]
export const radii=[.11,.142,.178,.212,.264,.338,.398]
const offsets=[.008,.007,.003,.006,.013,.009,0]
export function orbitRadius(i:number,phase:number){return radii[i]+orbitOffset(phase)}
export function orbitOffset(phase:number){
  const index=Math.max(0,Math.min(6,phase)),a=Math.floor(index)
  return offsets[a]+(offsets[Math.min(6,a+1)]-offsets[a])*(index-a)
}

// Visual transport. A turn lasts 16 beats, as in the audio sequencer.
export const phaseRates=[.65,.85,1,1.15,1.3,.8,.5]
export const initialSettings=()=>diameters.map(()=>({present:true,orbit:0,spin:0}))
export function advanceOrbit(theta:number,dt:number,speed:number,phase:number,gravity:number){
  const turns=Math.min(.12,dt)*speed*phaseRates[phase]*gravity/10
  return (theta+turns*2*Math.PI)%(Math.PI*2)
}
