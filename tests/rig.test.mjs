import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {build} from 'esbuild'

test('bust wrist joints stay within anatomical stops without frame flips',async()=>{
 const {outputFiles}=await build({entryPoints:['src/rig.ts'],bundle:true,write:false,format:'esm',platform:'node'})
 const {makeArm}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
 const bytes=readFileSync('public/bust.glb')
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 scene.updateMatrixWorld()
 for(const sign of [-1,1]){
   const side=sign>0?'L':'R'
   const arm=makeArm(scene,sign)
   const wrist=scene.getObjectByName('wrist'+side)
   const rest=wrist.quaternion.clone()
   const bones=['wrist','lowerarm01','lowerarm02','finger2-1','finger3-2','finger1-1'].map(n=>scene.getObjectByName(n+side))
   for(const mode of ['opening','formation','closing','clap']){
     const prev=bones.map(b=>b.quaternion.clone())
     for(let k=0;k<=420;k++){
       arm.reset()
       scene.updateMatrixWorld(true)
       arm.act(k/60,k/60,mode==='formation',mode==='closing',mode==='clap')
       assert.ok(rest.angleTo(wrist.quaternion)<.491)
       bones.forEach((b,i)=>{
         const step=b.quaternion.angleTo(prev[i])
         if(k) assert.ok(step<.19,mode+' '+b.name+' frame '+k+' rotation '+step)
         prev[i].copy(b.quaternion)
       })
     }
   }
   arm.reset()
   scene.updateMatrixWorld(true)
 }
})
