import {test} from 'node:test'
import assert from 'node:assert/strict'
import {OrbitClock, orbitGeometry, orbitRadius, orbitAt, orbitDepth, diameters} from '../src/orbit.ts'
test('wait for the line, play one turn, then restart',()=>{
  const clock=new OrbitClock(0,Math.PI)
  const played=[]
  const step=i=>played.push(i)
  for(let i=0;i<127;i++)clock.advance(.03125,.5,step)
  assert.deepEqual(played,[])
  clock.advance(.03125,.5,step)
  assert.deepEqual(played,[0])
  for(let i=0;i<128;i++)clock.advance(.03125,.5,step)
  for(let i=0;i<64;i++)clock.advance(.03125,.25,step)
  assert.deepEqual(played,Array.from({length:65},(_,i)=>i%64))
})
test('hit-test projected orbits across the full solar cycle',()=>{
 const width=1600,height=900
 const {major,minor,tilt}=orbitGeometry(width,height)
 for(let phase=0;phase<=6;phase++)for(let i=0;i<diameters.length;i++)for(let t=0;t<6.28;t+=.1){
   const r=orbitRadius(i,phase),u=r*major*Math.cos(t),v=r*minor*Math.sin(t)
   const f=1/(1-r*Math.sin(t)*orbitDepth)
   assert.equal(orbitAt((u-v*tilt)*f,(v+u*tilt)*f,width,height,phase,Array(diameters.length).fill(true)),i)
 }
})
test('adjacent orbits leave space for hover and Saturn rings at closest approach',()=>{
 const extent=i=>diameters[i]/200*(i===5?2.17:1)
 for(let i=1;i<diameters.length;i++){
   const gap=.93*(orbitRadius(i,0)-orbitRadius(i-1,0))/(1+.45*orbitDepth)**2
   const bodies=(extent(i)+extent(i-1)+.14*Math.max(extent(i),extent(i-1)))/(1-.45*orbitDepth)
   assert.ok(gap>bodies,'pair '+i)
 }
})
test('the renderer can interpolate between audio ticks without advancing the sequencer',()=>{
  const clock=new OrbitClock(0,Math.PI)
  const initial=clock.position
  const projected=clock.angle(Math.PI,.016,.5)
  assert.equal(clock.position,initial)
  assert.equal(clock.next,0)
  clock.advance(.016,.5,()=>assert.fail('unexpected note'))
  assert.equal(clock.angle(Math.PI),projected)
})

test('portrait orbit taps track the projected world, including near-square tablets',()=>{
 for(const [width,height] of [[320,568],[390,844],[428,926],[768,1024],[820,830]]){
   const {major,minor,tilt}=orbitGeometry(width,height)
   assert.ok(Number.isFinite(Math.sqrt(major*major-minor*minor)))
   for(let i=0;i<diameters.length;i++)for(let k=0;k<48;k++){
     const r=orbitRadius(i,4),theta=k*Math.PI/24,b=Math.sin(theta)*r
     const u=Math.cos(theta)*r*major,v=b*minor,f=1/(1-b*orbitDepth)
     assert.equal(orbitAt((v+u*tilt)*f,(u-v*tilt)*f,width,height,4,diameters.map(()=>true)),i)
   }
 }
})
test('giant expands all orbits and white dwarf contracts them',()=>{
 for(let i=0;i<7;i++){
   assert.ok(orbitRadius(i,4)>orbitRadius(i,3))
   assert.ok(orbitRadius(i,3)>orbitRadius(i,2))
   assert.ok(orbitRadius(i,6)<orbitRadius(i,2))
   assert.ok(Math.abs(orbitRadius(i,3.5)-(orbitRadius(i,3)+orbitRadius(i,4))/2)<1e-9)
 }
})
