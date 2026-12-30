export const duration={setup:3.7,intro:6.95,play:0,end:7.4}
export type Mode=keyof typeof duration
export const smooth=(v:number)=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)}
export const ramp=(t:number,a:number,b:number)=>smooth((t-a)/(b-a))

export function finale(t:number){
  return {
    reach:ramp(t,.05,2.3),
    grip:ramp(t,2.6,3.85)-ramp(t,4.7,6.05),
    sun:1-ramp(t,2.42,3.61),
    visible:ramp(t,0,1.2)*(1-ramp(t,6.52,duration.end))
  }
}

export const passDuration=21.5
export const attackDuration=8
export const evaded=(initial:number,speed:number)=>Math.abs(speed-initial)>=.24
export function turtlePath(p:number,x:number,y:number,width:number,unit:number){
  const reach=ramp(p,0,.5),depart=ramp(p,.5,1)
  return {
    x:x-(1-reach)*(width*.58+unit*.404+x)+depart*(width*.65-x),
    y:y-unit*.075-unit*.095*Math.sin(p*2*Math.PI)*Math.abs(Math.sin(p*2*Math.PI))
  }
}

// The little finger initiates the grasp. The thumb closes last and releases first.
export function fingerGrip(t:number,finger:number){
  const tuck=[.31,.18,.115,.05,0][finger]
  const release=[0,.085,.155,.235,.32][finger]
  return ramp(t,2.52+tuck,3.55+tuck)*(1-ramp(t,4.61+release,5.78+release))
}

export function ignition(t:number){
 const squeeze=ramp(t,2.78,3.54)
 const ignite=ramp(t,3.54,3.93)
 const settle=ramp(t,3.93,5.83)
 const flare=Math.exp(-((t-3.73)**2)/.024)
 return {
   radius:.79*ramp(t,1.08,2.68)-.44*squeeze+1.19*ignite-.54*settle,
   flare,
   feed:ramp(t,.41,1.67)*(1-ramp(t,3.54,4.42)),
   release:ramp(t,3.56,5.27),
 }
}

export const phaseDuration=2.25
// A reversible clock: toggling gravity mid-collapse changes only the direction.
// The shell begins stripping before the core passes behind the growing shadow.
export function collapseAt(t:number){
  const loss=ramp(t,.04,.69)
  const heat=ramp(t,.04,.4)*(1-ramp(t,.42,.72))
  return {
    radius:1-.15*ramp(t,0,.34)-.85*ramp(t,.24,.69),
    twist:loss*loss*1.67,
    heat,
    stream:ramp(t,.03,.38)*(1-ramp(t,.53,.96)),
    night:ramp(t,.025,.395)
  }
}

// The whole firing segment lies in the outer half-plane through the target.
// Its radial projection can therefore never be less than the nearer endpoint.
export function firingStation(x:number,y:number,unit:number,side:number){
 const d=Math.hypot(x,y)
 if(d<unit*.0001)return {x:0,y:side*.318*unit}
 const normal=Math.min(.113*unit,d)/d, tangent=side*.318*unit/d
 return {x:x*normal-y*tangent,y:y*normal+x*tangent}
}

export const handoff=.59
export function towPath(p:number,x:number,y:number,width:number,unit:number,side:number){
 const u=Math.min(1,p/handoff)
 const lead=(width*.56+unit*.414+side*x)
 const coast=(1-u)**2*(1+.55*u)
 const lift=.022*unit*Math.sin(Math.PI*u)**2
 return {x:x-side*lead*coast,y:y+lift}
}

// In camera space the maximum projected solar body radius is .091 of
// the short side. Reserve another .07 for the entire moving silhouette.
// A wide, level corridor with a smooth shoulder avoids a sudden swerve.
export function bypassSun(x:number,y:number,unit:number,lane:number){
  const shoulder=1-ramp(Math.abs(x)/unit,.185,.37)
  const minimum=.194*unit
  const diff=minimum-lane*y
  const lift=.5*(diff+Math.hypot(diff,.018*unit))
  return y+lane*shoulder*lift
}

// The prow leads both jumps. Even at maximum displacement, the station
// radius minus displacement leaves room for the hull and the solar disc.
export function destroyerTrack(seconds:number,exit:number){
  const arrive=ramp(seconds,.23,.64)
  const jump=ramp(exit,1.24,1.65)
  const drift=.043*(1-ramp(seconds,.6,6.86))
  const shift=.105*(1-arrive)+drift-.016*ramp(exit,0,1.32)-.127*jump
  const intensity=Math.sin(Math.PI*arrive)**2+Math.sin(Math.PI*jump)**2
  const scale=ramp(seconds,.22,.41)*(1-ramp(exit,1.48,1.65))
  return {shift,intensity,scale}
}
