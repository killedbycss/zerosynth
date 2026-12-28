import {test} from 'node:test'
import assert from 'node:assert/strict'
import {traceRays,critical,maxImpact} from '../src/space/rays.ts'
import {collapseAt} from '../src/motion.ts'

test('rays on opposite sides of the shadow are captured or escape',()=>{
 const width=701,height=513
 const data=traceRays(width,height)
 const at=(b,y)=>data[y*width+Math.round(b/maxImpact*(width-1))]
 assert.ok(data.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
 assert.equal(at(critical-.2,height-1),1)
 assert.equal(at(critical+.5,height-1),0)
 // At pi a deflected ray is still on the far side of the disc.
 assert.ok(at(4,256)>0)
 assert.ok(at(4,256)<at(4,128))
})
test('stellar collapse is continuous and leaves no exposed gap or residual flare',()=>{
 assert.deepEqual(collapseAt(0),{radius:1,twist:0,heat:0,stream:0,night:0})
 assert.equal(collapseAt(1).radius,0)
 assert.equal(collapseAt(1).night,1)
 assert.equal(collapseAt(1).stream,0)
 assert.equal(collapseAt(1).heat,0)
 for(let i=1;i<=1000;i++){
   const a=collapseAt((i-1)/1000),b=collapseAt(i/1000)
   assert.ok(a.radius>=b.radius)
   if(i<510)assert.ok(b.radius+b.stream>.8)
   for(const k of Object.keys(a))assert.ok(Math.abs(a[k]-b[k])<.01)
 }
})

import {firingStation,handoff,towPath} from '../src/motion.ts'
test('the beam stays outside the solar radius for all orbital angles',()=>{
 for(const side of [-1,1]) for(let i=0;i<360;i++){
   const x=Math.cos(i*Math.PI/180),y=Math.sin(i*Math.PI/180)
   for(const distance of [.093,.28,.44,.86]){
     const s=firingStation(x*distance,y*distance,1,side)
     for(let k=0;k<=32;k++){
       const f=k/32
       assert.ok(Math.hypot(s.x*f+x*distance*(1-f),s.y*f+y*distance*(1-f))>.092)
     }
   }
 }
})
test('tow arrives on either side with the velocity of the moving orbit',()=>{
 for(const sign of [1,-1]){
   const path=t=>towPath(t,101+50*t,85-30*t,1200,800,sign)
   const a=path(handoff-.00001), b=path(handoff)
   assert.ok(Math.abs((b.x-a.x)/.00001-50)<.1)
   assert.ok(Math.abs((b.y-a.y)/.00001+30)<.1)
 }
})
