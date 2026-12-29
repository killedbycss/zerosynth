import test from 'node:test'
import assert from 'node:assert/strict'
import {phaseWheel} from '../src/phase-wheel.ts'
test('a horizontal gesture advances only once through inertia',()=>{
 const scroll=phaseWheel()
 assert.equal(scroll(3,30,0),undefined)
 assert.equal(scroll(10,1,20),0)
 assert.equal(scroll(16,2,32),1)
 for(let t=48;t<500;t+=16)assert.equal(scroll(36,0,t),0)
 assert.equal(scroll(0,2,510),0)
 assert.equal(scroll(-40,0,525),-1)
 assert.equal(scroll(-40,0,850),-1)
 assert.equal(scroll(0,20,1100),undefined)
})
