import {test} from 'node:test'
import assert from 'node:assert/strict'
import {duration,evaded,finale,passDuration,turtlePath} from '../src/motion.ts'

test('the hand grips the Sun once, then opens empty before fading',()=>{
  assert.equal(finale(0).visible,0)
  assert.equal(finale(2.4).reach,1)
  assert.equal(finale(2.4).sun,1)
  assert.equal(finale(4.2).grip,1)
  assert.equal(finale(4.2).sun,0)
  assert.deepEqual(finale(6.3),{reach:1,grip:0,sun:0,visible:1})
  assert.equal(finale(duration.end).visible,0)
  for(let i=0;i<740;i++){
    const a=finale(i/100), b=finale((i+1)/100)
    assert.ok(a.sun>=b.sun)
    for(const key of Object.keys(a))assert.ok(Math.abs(a[key]-b[key])<.02,key)
  }
})
test('one speed step in either direction avoids the destroyer',()=>{
  for(let step=0;step<=8;step++){
    const speed=step*.25
    assert.ok(!evaded(speed,speed))
    if(step>0)assert.ok(evaded(speed,speed-.25))
    if(step<8)assert.ok(evaded(speed,speed+.25))
  }
})
test('turtle passes underneath the orbit at release without a position jump',()=>{
  for(const x of [-640,0,640]){
    const path=t=>turtlePath(t/passDuration,x,20,1440,900)
    const drop=passDuration/2
    assert.ok(path(0).x<-720 && path(passDuration).x>720)
    assert.equal(path(drop).x,x)
    assert.ok(Math.abs(path(drop).y+900*.075-20)<1e-8)
    assert.ok(Math.abs(path(drop-.01).x-path(drop+.01).x)<.1)
  }
})

import {fingerGrip,ignition} from '../src/motion.ts'
import {FrameBudget,renderScale} from '../src/frame-budget.ts'

test('fingers close in sequence with thumb last, and reopen thumb first',()=>{
  const digits=[0,1,2,3,4]
  for(const t of [3.03,5.19]){
    const curl=digits.map(i=>fingerGrip(t,i))
    assert.ok(curl.every((v,i)=>!i||curl[i-1]<v))
  }
  for(const i of digits){
    assert.equal(fingerGrip(4.2,i),1)
    assert.equal(fingerGrip(6.2,i),0)
  }
})
test('the core contracts before ignition and settles at the orbital radius',()=>{
  assert.ok(ignition(3.54).radius<ignition(2.78).radius)
  assert.equal(ignition(3.73).flare,1)
  assert.ok(ignition(3.94).radius>1.5)
  assert.equal(ignition(duration.intro).radius,1)
  assert.equal(ignition(duration.intro).feed,0)
})
test('limit fill rate without changing the model, avoid oscillation after a cut',()=>{
  for(const [quality,pixels] of [1050000,3400000,6500000].entries()){
    const ratio=renderScale(3840,2160,quality)
    assert.ok(3840*2160*ratio**2<=pixels+1)
  }
  const budget=new FrameBudget()
  for(let i=0;i<30;i++)budget.sample(.033)
  assert.equal(budget.level,0)
  for(let i=0;i<55;i++)budget.sample(.033)
  assert.equal(budget.level,1)
  for(let i=0;i<330;i++)budget.sample(1/60)
  assert.equal(budget.level,1)
  for(let i=0;i<1000;i++)budget.sample(1/60)
  assert.equal(budget.level,0)
})
