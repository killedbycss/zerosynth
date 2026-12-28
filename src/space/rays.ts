// Schwarzschild null rays in units of the Schwarzschild radius. The screen
// coordinate is the impact parameter b. Rotational symmetry lets us integrate
// once per column, then look up u = 1/r at either crossing of the disc plane.
export const critical = 1.5*Math.sqrt(3)
export const maxImpact = 14
export function traceRays(width:number,height:number){
  const data=new Float32Array(width*height)
  const h=2*Math.PI/(height-1)
  const acceleration=(u:number)=>u*(1.5*u-1)
  for(let x=0;x<width;x++){
    const b=maxImpact*x/(width-1)
    let u=0, v=1/b
    if(!b) continue
    for(let y=1;y<height;y++){
      // Fourth-order Runge-Kutta for u'' + u = 3u²/2.
      const a=acceleration(u)
      const k=v+h*a*.5
      const c=acceleration(u+h*v*.5)
      const l=v+h*c*.5
      const d=acceleration(u+h*k*.5)
      const m=v+h*d
      const e=acceleration(u+h*l)
      u+=h*(v+2*k+2*l+m)/6
      v+=h*(a+2*c+2*d+e)/6
      if(u<=0)break
      data[y*width+x]=Math.min(1,u)
      // Keep captured rays opaque beyond the horizon. Interpolating to
      // zero would make a spurious bright copy of the disc there.
      if(u>=1){
        for(let j=y+1;j<height;j++)data[j*width+x]=1
        break
      }
    }
  }
  return data
}
