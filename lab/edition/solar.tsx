import {collapseCue} from '../../src/scene/collapse'
import {useMemo,useRef} from 'react'
import {useFrame,useLoader} from '@react-three/fiber'
import * as T from 'three'
import {source,stages} from '../../src/space/models'
import {vertex} from '../../src/space/surface'
import {volume} from '../../src/space/effects'
import {gasVertex,gasFragment,photosphere,corona} from '../../src/space/solar'
import {transfer,Accretion,Singularity} from '../../src/space/eclipse'
import {ramp,collapseAt} from '../../src/motion'
import {lab,fromPhase} from '../state'

import {gas,shellUniforms} from '../../src/scene/atmosphere'
function Materials({id,order,textures}:{id:number,order:number,textures:T.Texture[]}){
 const g=useRef<T.Group>(null)
 const spec=stages[id]
 const uniforms=useMemo(()=>({
   night:lab.night,heat:{value:0},wave:{value:0},outward:{value:0},opacity:{value:1},volume:{value:volume},
   reference:{value:textures[id]},phase:{value:id},radius:{value:spec.radius},discCenter:{value:new T.Vector2(.5,.5)},
   turn:{value:0},detail:{value:1},tint:{value:new T.Color(spec.tint).convertLinearToSRGB()},time:{value:0}
 }),[id,textures,spec])
 useFrame(()=>{
   const {t,fresh,stage}=lab,group=g.current!
   const a=fromPhase(stage),b=stage+1,hole=stage>=6
   const p=ramp(t,1,4.9),pair=!!stages[a].radius&&!!stages[b]?.radius
   const m=hole?collapseAt(p):null
   const common=T.MathUtils.lerp(stages[a].size,stages[b]?.size??0,p)
   let opacity=id===a?1-p:id===b?p:0
   let size=spec.radius?common:spec.size*(.58+.42*opacity)
   if(pair&&id===a)opacity=1-ramp(p,.67,1)
   if(hole&&id===a){opacity=1-ramp(p,.45,.71);size=spec.size*(m?.radius??1)}
   if(fresh){
     if(!spec.radius)opacity=0
     if(stage===1&&id===2){size=.86*ramp(t,.88,4.53);opacity=ramp(t,.94,2.48)}
     if((stage===4||stage===5)&&(id===4||id===6)){
       const shrink=stage===4?ramp(t,1.32,4.6):1
       const core=stage===5?ramp(t,1,4.9):0
       size=1.07-.84*shrink+.26*core
       opacity=id===6?ramp(shrink,.41,.9):1-ramp(shrink,.51,.95)
     }
     if(hole){
       const cue=collapseCue(a,t)
       // The expelled envelope already contains a hot central remnant.
       const core=a===5?6:a
       size=(a===5?.23:spec.size)*cue.radius
       opacity=id===core&&spec.radius?ramp(cue.radius,.01,.14):0
     }
   }
   if(!lab.solar){size=spec.size;opacity=lab.system&&id===2?1:0}
   group.visible=opacity>.001&&size>.002
   if(!group.visible)return
   group.scale.setScalar(size)
   group.rotation.z=!fresh&&hole?m!.twist:0
   if(spec.radius)group.children[0].rotation.y=t*.107
   uniforms.opacity.value=opacity
   uniforms.time.value=t
   uniforms.outward.value=Number(id===b)
   uniforms.heat.value=hole&&fresh?collapseCue(a,t).heat:(m?.heat??0)*.68+(stage===1?.42*Math.sin(p*Math.PI):0)
   uniforms.wave.value=Math.sin(p*Math.PI)*(fresh?.34:1)
 },-1)
 return <group ref={g}>
 {spec.radius?<><mesh renderOrder={order}>
   <sphereGeometry args={[1,80,56]}/><shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=uniforms}} vertexShader={vertex} fragmentShader={photosphere}/>
 </mesh>
 <mesh renderOrder={order+1}><ringGeometry args={[.99,1.9,144]}/><shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=uniforms}} vertexShader={vertex} fragmentShader={corona}/></mesh></>:
 <mesh renderOrder={order}><planeGeometry args={[2,2,80,80]}/><shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=uniforms}} vertexShader={gasVertex} fragmentShader={gasFragment}/></mesh>}
 </group>
}
export function Solar(){
 const textures=useLoader(T.TextureLoader,stages.map((_,i)=>source(130+i)))
 const root=useRef<T.Group>(null),mist=useRef<T.Mesh>(null),black=useRef<T.Group>(null)
 const fx=useMemo(()=>transfer(),[]),u=useMemo(()=>shellUniforms(lab.night),[])
 useFrame(({size})=>{
   const {solar,t,stage,fresh,system}=lab
   root.current!.visible=solar||system
   root.current!.scale.setScalar(Math.min(size.width,size.height)*(solar?.15:.084))
   const a=fromPhase(stage),b=stage+1,p=ramp(t,1,4.9),hole=solar&&stage>=6
   const collapse=collapseAt(hole?p:0)
   const weight=(k:number)=>k===a?1-p:k===b?p:0
   const cue=collapseCue(a,t)
   u.origin.value=hole?a:-1;u.pull.value=hole?cue.pull:0;u.flash.value=hole?cue.flash:0
   u.age.value=stage===5||(hole&&a===5)?4.9:t
   u.cloud.value=weight(0);u.proto.value=weight(1);u.shell.value=weight(5);u.fall.value=hole?cue.gas:0
   if(hole){
     u.cloud.value=a===0?cue.fade:0
     u.proto.value=a===1?cue.fade:0
     u.shell.value=a===5?cue.fade:0
   }
   mist.current!.visible=solar&&fresh&&u.cloud.value+u.proto.value+u.shell.value+u.fall.value>.001
   fx.collapse.value=hole?(fresh?cue.lens:p):0
   fx.time.value=t;fx.size.value=stages[a].size;fx.night.value=lab.night.value
   fx.wave.value=solar&&!fresh&&!hole?Math.sin(Math.PI*p):0
   fx.stream.value=fresh?0:collapse.stream;fx.heat.value=fresh?0:collapse.heat;fx.progress.value=p
   fx.tint.value.setHex(stages[b]?.tint??0xff913a).convertLinearToSRGB()
   black.current!.visible=hole
 },-1)
 useFrame(()=>{
   const m=black.current!.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
   m.renderOrder=20;m.material.uniforms.time.value=lab.t;m.rotation.z=.102
   m.material.uniforms.inclination.value=.114
   fx.time.value=lab.t
 })
 return <group ref={root}>
   {stages.map((_,id)=><Materials key={id} id={id} order={id*2} textures={textures}/>)}
   <mesh ref={mist} renderOrder={-1}><planeGeometry args={[5.1,5.1]}/><shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=u}} vertexShader={vertex} fragmentShader={gas}/></mesh>
   <Accretion uniforms={fx}/>
   <group ref={black}><Singularity collapse={fx.collapse} night={lab.night}/></group>
 </group>
}
