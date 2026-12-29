import {test} from 'node:test'
import assert from 'node:assert/strict'
import {steer} from '../src/scene/swim.ts'
import {diameters,orbitRadius} from '../src/orbit.ts'

test('flippers and shell keep clear of moving planets, rings and star',()=>{
 for(const rate of [30,60])for(const dir of [-1,1]){
   let last=null
   for(let j=0;j<rate*21.5;j++){
     const t=j/rate
     const discs=diameters.map((size,i)=>{
       const a=i*2.1+t*(i+1)*.095,d=orbitRadius(i,3)
       return {x:Math.cos(a)*d*1.73,y:Math.sin(a)*d,r:size/200*(i===5?2.17:1)}
     })
     discs.push({x:0,y:0,r:.095})
     const p=steer({x:dir*(1-t/10.75),y:.13*Math.sin(t*.85)},last,discs,1/rate,t<12.685?.025:0)
     for(const b of discs){
       assert.ok(Math.hypot((p.x-b.x)/(b.r+.106),(p.y-b.y)/(b.r+.056))>=.99999)
       if(t<12.685)assert.ok(Math.hypot(p.x-b.x,p.y+.071-b.y)>=b.r+.0339)
     }
     last=p
   }
 }
})
