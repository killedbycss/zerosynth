import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Tether} from './support/tether.ts'
import {advanceOrbit} from '../src/orbit.ts'

test('silent orbit follows phase and gravity at different frame rates',()=>{
 for(const fps of [15,30,60,120]){
   let a=0
   for(let i=0;i<5*fps;i++)a=advanceOrbit(a,1/fps,1,2,1)
   assert.ok(Math.abs(a-Math.PI)<1e-10)
 }
 assert.equal(advanceOrbit(0,.1,1,4,2),advanceOrbit(0,.1,2,4,1))
 assert.equal(advanceOrbit(2,.1,0,2,1),2)
})
test('unhooked cable follows the jaw without shrinking to zero or following the planet',()=>{
 for(const fps of [12,30,60,120]){
   const rope=new Tether(),mouth=new Vector3(130,70,30),world=new Vector3(0,0,0)
   rope.update(mouth,world,33,800,false,1/fps)
   const tip=rope.nodes.at(-1)
   world.x=-2000
   for(let i=1;i<=3*fps;i++){
     mouth.x+=200/fps
     rope.update(mouth,world,33,800,true,1/fps)
     assert.ok(rope.nodes[0].equals(mouth))
     assert.ok(tip.distanceTo(mouth)<270)
   }
   assert.ok(tip.x>500 && tip.distanceTo(mouth)>90)
 }
})
