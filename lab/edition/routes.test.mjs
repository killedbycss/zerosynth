import test from 'node:test'
import assert from 'node:assert/strict'
import {body,distance,motion,plan,at} from '../../src/scene/routes.ts'
import {ramp} from '../../src/motion.ts'

test('projected cruise, gates and firing lane clear moving bodies including rings',()=>{
 let runs=0,aborts=0
 for(const [w,h] of [[354,1104],[390,844],[768,1024],[720,720],[1024,768],[1422,800],[1920,1080],[3440,1440]]){
   for(const offset of [0,.62,2.4,4.12])for(const escape of [0,.43]){
     const path=plan(w,h,true,escape,offset)
     if(!path){
       if(!escape&&!offset)assert.fail('standard route blocked '+w)
       aborts++;continue
     }
     runs++
     for(let j=0;j<580;j++){
       const t=j/60,ship=at(path,motion(t))
       for(let i=0;i<8;i++){
         const b=body(i,t,w,h,offset,escape*ramp(t,3,6.8))
         assert.ok(Math.hypot(ship.x-b.x,ship.y-b.y)>b.r+.064)
         if(t<2.1||t>=7.78){
           const gate=at(path,t<2.1?-.077:.079)
           assert.ok(Math.hypot(gate.x-b.x,gate.y-b.y)>b.r+.081)
         }
         if(t>6.84&&t<7.19&&(i!==4||escape))
           assert.ok(distance(ship,at(path,path.length+.065),b)>b.r+.006)
       }
     }
   }
 }
 console.log({runs,aborts})
})

import {collapseCue} from '../../src/scene/collapse.ts'
test('seven independent collapse paths finish with the same stable lens',()=>{
 const paths=new Set()
 for(let source=0;source<7;source++){
   let lens=0
   for(let frame=0;frame<=360;frame++){
     const c=collapseCue(source,frame/60)
     assert.ok(Object.values(c).every(Number.isFinite))
     assert.ok(c.lens>=lens&&c.lens<=1)
     lens=c.lens
     if(frame<=60)assert.deepEqual([lens,c.pull,c.flash,c.gas,c.radius],[0,0,0,0,1])
     if(frame>=294)assert.deepEqual([lens,c.gas,c.fade,c.flash],[1,0,0,0])
   }
   paths.add(JSON.stringify(collapseCue(source,2.8)))
 }
 assert.equal(paths.size,7)
})
