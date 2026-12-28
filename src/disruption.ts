// Scale model for the fictional shot. The bodies share a mean density;
// projected radii are art-directed and are NOT distances in metres.
// Treat the shock as an impulse and propagate the ejecta in the field
// of a central remnant. This neglects pressure and mutual gravity after launch.
const G=6.67430e-11
export const shockWidth=160,shockHeight=64
export const shockDuration=2.4
export const referenceBody=(radius=6371000,density=5514)=>{
  const mass=4*Math.PI*radius**3*density/3
  const escape=Math.sqrt(2*G*mass/radius)
  const binding=.6*G*mass*mass/radius
  return {mass,escape,binding,secondsPerUnit:radius/escape}
}

// Solve in units R and R/v_escape.  GM/(R*v_escape²) = 1/2.
// Table columns advance time and rows span a range of launch velocities.
export function ejectaTable(){
  const out=new Float32Array(shockWidth*shockHeight)
  const dt=shockDuration/(shockWidth-1)
  for(let i=0;i<shockHeight;i++){
    let r=1,v=.9+1.6*i/(shockHeight-1)
    for(let j=0;j<shockWidth;j++){
      out[i*shockWidth+j]=r-1
      v-=dt*.25/(r*r)
      r+=dt*v
      v-=dt*.25/(r*r)
    }
  }
  return out
}
