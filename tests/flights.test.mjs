import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bypassSun,destroyerTrack,firingStation} from '../src/motion.ts'
import {orbitGeometry,orbitDepth,orbitRadius,diameters} from '../src/orbit.ts'
import {ejectaTable,shockHeight,shockWidth,referenceBody} from './support/disruption.ts'
import {palmScroll} from '../src/palm-input.js'

test('all seven inclinations and phases, including portrait and both jump directions, clear the solar disc',()=>{
 for(const [w,h] of [[390,844],[1024,768],[1920,1080],[768,768],[3440,1440]]){
   const {major,minor,tilt}=orbitGeometry(w,h)
   const unit=Math.min(w,h)
   for(let phase=0;phase<7;phase++)for(let i=0;i<diameters.length;i++)for(let a=0;a<360;a++){
     const r=orbitRadius(i,phase),b=r*Math.sin(a*Math.PI/180)
     const u=r*Math.cos(a*Math.PI/180)*major,v=b*minor
     const k=(1-unit*.12/(h*1.4))/(1-b*orbitDepth)
     const x=(w<h?v+u*tilt:u-v*tilt)*k,y=(w<h?u-v*tilt:v+u*tilt)*k
     for(const flank of [-1,1]){
       const s=firingStation(x,y,unit,flank)
       // Even with the nose pointed inwards, the two jumps and the
       // hull remain outside the exclusion zone.
       assert.ok((Math.hypot(s.x,s.y)-(.148+.009+.06)*unit)>.095*unit)
       for(const t of [-.44,0,.25,.5,.75,1])
         assert.ok(Math.hypot(x+t*(s.x-x),y+t*(s.y-y))>.09*unit)
       const y2=bypassSun(x,y,unit,flank)
       assert.ok((Math.hypot(x,y2)-unit*.047)/1.18>unit*.11)
     }
   }
 }
 for(let i=0;i<=200;i++){
   const path=destroyerTrack(8,i/100)
   assert.ok(path.scale>=0&&path.scale<=1)
 }
})
test('reference binding energy and radial deceleration',()=>{
 const m=referenceBody()
 assert.ok(m.escape>11100&&m.escape<11250&&m.binding>2.2e32&&m.binding<2.3e32)
 const table=ejectaTable()
 for(let i=0;i<shockHeight;i++){
   const k=i*shockWidth
   assert.equal(table[k],0)
   for(let j=k+2;j<k+shockWidth;j++){
     assert.ok(table[j]>table[j-1])
     assert.ok(table[j]-table[j-1]<=table[j-1]-table[j-2]+1e-6)
   }
 }
})
test('palm strokes lock direction and reject jitter, clenching and lost tracking',()=>{
 const scan=palmScroll()
 function palm(x,y){
   return Array.from({length:21},(_,i)=>({x:x+(i===4?.14:i===5?-.06:i===17?.06:0),y:y-(i===0?0:i%4===0?.27:.11)}))
 }
 for(let i=0;i<10;i++)assert.equal(scan([palm(.5+.001*i,.6)],i*50,1),undefined)
 assert.deepEqual(scan([palm(.51,.46)],500,1),{axis:'vertical',step:1})
 assert.equal(scan([],550,1),undefined)
 scan([palm(.56,.5)],600,1)
 assert.deepEqual(scan([palm(.42,.5)],660,1),{axis:'horizontal',step:1})
})

test('the complete jump including recoil clears the sun, even with a centred target',()=>{
 const station=firingStation(0,0,1,1)
 const radius=Math.hypot(station.x,station.y)
 for(let i=0;i<=980;i++){
   const s=i/100
   const path=destroyerTrack(Math.min(8,s),Math.max(0,s-8))
   // Worst case, moving straight inwards. Max hull extent .06, recoil .009.
   assert.ok(radius-Math.abs(path.shift)-.009-.06*path.scale>.095)
 }
})
test('the tow corridor protects the whole animal on approach and departure',()=>{
 for(let ix=-400;ix<=400;ix+=2)for(let iy=-400;iy<=400;iy+=5)for(const lane of [-1,1]){
   const y=bypassSun(ix,iy,1000,lane)
   assert.ok((Math.hypot(ix,y)-47)/1.2>95)
 }
})
test('pinching fires once per hold and rejects malformed input',()=>{
 const scan=palmScroll()
 const pts=Array.from({length:21},(_,i)=>({x:.5+(i===5?-.06:i===17?.06:0),y:.6-(i===0?0:i%4===0?.27:.11)}))
 assert.equal(scan([[...pts.slice(0,20),null]],0,1),undefined)
 assert.equal(scan([pts],40,1),undefined)
 assert.equal(scan([pts],165,1),'pinch')
 assert.equal(scan([pts],300,1),undefined)
 pts[4].x+=.15
 scan([pts],365,1)
 pts[4].x-=.15
 scan([pts],416,1)
 assert.equal(scan([pts],531,1),'pinch')
})
