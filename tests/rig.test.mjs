import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {build} from 'esbuild'

test('bust wrist joints stay within anatomical stops without frame flips',async()=>{
 const {outputFiles}=await build({entryPoints:['src/rig.ts'],bundle:true,write:false,format:'esm',platform:'node'})
 const {makeArm}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
 const bytes=readFileSync('public/models/synthesizer.glb')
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
         const step=b.quaternion.clone().normalize().angleTo(prev[i].clone().normalize())
         if(k) assert.ok(step<.19,mode+' '+b.name+' frame '+k+' rotation '+step)
         prev[i].copy(b.quaternion)
       })
     }
   }
   arm.reset()
   scene.updateMatrixWorld(true)
 }
})

test('both arms keep their pose on early launch and on both returns to settings',async()=>{
 const {outputFiles}=await build({entryPoints:['src/rig.ts'],bundle:true,write:false,format:'esm',platform:'node'})
 const {makeArm}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
 const {Group}=await import('three')
 const {ramp}=await import('../src/motion.ts')
 const bytes=readFileSync('public/models/synthesizer.glb')
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 const root=new Group()
 root.add(scene)
 root.updateMatrixWorld(true)
 const arms=[makeArm(scene,-1),makeArm(scene,1)]
 const bones=['R','L'].flatMap(s=>['clavicle','upperarm01','lowerarm01','lowerarm02','wrist','finger2-1'].map(n=>scene.getObjectByName(n+s)))
 const snapshot=()=>bones.map(b=>b.quaternion.clone())
 const check=(prev,limit)=>bones.forEach((b,i)=>assert.ok(b.quaternion.clone().normalize().angleTo(prev[i].clone().normalize())<limit,b.name+' '+b.quaternion.clone().normalize().angleTo(prev[i].clone().normalize())))
 function reset(){
   for(const a of arms)a.reset()
   root.updateMatrixWorld(true)
 }
 for(const y of [1.1,1.65]){
   root.rotation.set(0,0,0)
   root.position.set(.15,y+.022*Math.sin(3.7*1.62),0)
   for(const t of [.8,2.3,3.7]){
     reset()
     for(const a of arms){a.act(t,t,false,false);a.rememberOpening()}
     const before=snapshot()
     reset()
     for(const a of arms){a.act(0,3.7,true,false);a.blendOpening(0)}
     check(before,1e-6)
   }
   reset()
   for(const a of arms)a.rememberHome(3.7)
   const idle=snapshot()
   for(const clap of [false,true]){
     let prev
     for(let k=0;k<=180;k++){
       const t=4.4+k/60,home=ramp(t,4.03,7.32)
       root.rotation.y=clap?0:1.5*(1-home)
       root.position.y=y+.022*Math.sin(3.7*1.62)-(clap?y-.65:2)*(1-home)
       reset()
       for(const a of arms){
         if(clap)a.act(Math.min(t,5.92),t+(3.7-t)*ramp(t,5.2,7.4),false,false,true)
         else a.act(t,t,false,true)
         a.returnHome(clap?ramp(t,5.65,7.3):ramp(t,4.35,7.12))
       }
       if(prev)check(prev,.11)
       prev=snapshot()
     }
     check(idle,1e-6)
   }
 }
})
