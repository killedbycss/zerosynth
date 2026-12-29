import test from 'node:test'
import assert from 'node:assert/strict'
import {palmScroll,palmDrive,palmInput} from '../src/palm-input.js'

function hand(x=.5,y=.6){
 const p=Array.from({length:21},()=>({x,y}))
 for(let j=0;j<5;j++)for(let k=0;k<4;k++)
   p[j*4+k+1]={x:x+(j-2)*.05,y:y-.07-.06*k}
 p[4].x-=.12
 return p
}
test('mirrored palm motion changes the intended axis and resets on tracking loss',()=>{
 const track=palmScroll()
 track([hand()],0)
 assert.deepEqual(track([hand(.38)],75),{axis:'horizontal',step:1})
 assert.equal(track([],110),undefined)
 track([hand()],165)
 assert.deepEqual(track([hand(.5,.41)],235),{axis:'vertical',step:1})
})
test('a held pinch emits one action and fist requires a continuous hold',()=>{
 const track=palmScroll(),drive=palmDrive(),p=hand()
 p[4]=p[8]
 assert.equal(track([p],10),undefined)
 assert.equal(track([p],130),'pinch')
 assert.equal(track([p],270),undefined)
 for(const k of [8,12,16,20])p[k]={...p[k-3]}
 assert.equal(drive([p],310),0)
 assert.equal(drive([p],470),-1)
 assert.equal(drive([],500),0)
})
test('two converging hands trigger a clap only once',()=>{
 const recognize=palmInput()
 assert.equal(recognize([hand(.2),hand(.8)],10,'clap'),undefined)
 assert.equal(recognize([hand(.4),hand(.6)],90,'clap'),'clap')
 assert.equal(recognize([hand(.4),hand(.6)],150,'clap'),undefined)
})

import {conductor} from '../src/palm-input.js'
test('a held pinch selects orbits without accelerating and releases cleanly',()=>{
 const drive=conductor()
 const pinch=y=>{const p=hand(.5,y);p[4]=p[8];return p}
 assert.equal(drive([pinch(.6)],0),undefined)
 assert.deepEqual(drive([pinch(.46)],120),{kind:'select',step:1})
 assert.deepEqual(drive([pinch(.62)],350),{kind:'select',step:-1})
 assert.equal(drive([],400),undefined)
})
test('one hand controls speed, pairs change a stage only once per pose',()=>{
 const run=conductor()
 const fist=x=>{const p=hand(x);for(const i of [8,12,16,20])p[i]={...p[i-3]};return p}
 for(const [step,make] of [[1,hand],[-1,fist]]){
   const base=step>0?0:3000
   run([make(.4)],base)
   assert.deepEqual(run([make(.4)],base+350),{kind:'speed',step})
   const pair=[make(.22),make(.78)]
   run(pair,base+520);run(pair,base+750)
   assert.deepEqual(run(pair,base+1080),{kind:'phase',step})
   assert.equal(run(pair,base+1400),undefined)
   run([],base+1800)
 }
})
test('clap wins over phase change',()=>{
 const run=conductor()
 run([hand(.2),hand(.8)],10)
 assert.equal(run([hand(.4),hand(.6)],110),'clap')
})
test('pinch survives a missed frame and ignores jitter',()=>{
 const run=conductor()
 const pinch=y=>{const p=hand(.5,y);p[4]=p[8];return [p]}
 run(pinch(.6),0)
 assert.equal(run(pinch(.59),50),undefined)
 run([],100)
 assert.deepEqual(run(pinch(.52),160),{kind:'select',step:1})
})
