import {Tether} from './tether'
import type {BeamLight} from './space/models'
import {memo,useEffect,useMemo,useRef} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import * as T from 'three'
import {attackDuration,passDuration,ramp,turtlePath,firingStation,handoff,bypassSun,cruiserTrack} from './motion'
import {metalFragment,metalVertex,models} from './metal'
import {volume} from './space/effects'
import {Engines,Cannon,Jump,ropeVertex,ropeFragment} from './space/optics'
import {Impact,debris} from './vfx'
import {Singularity} from './space/eclipse'

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
export type Manifest={dark?:boolean;attack:number;countdown:React.RefObject<number>;safe:boolean;delivery:number;gravity:number;impact:number}

const finishes={ship:'CRUISER',leg:'LEG',head:'HEAD',jaw:'HEAD',shell:'SHELL'}
type Scalar={value:number}
function Metal({part,bend,charge,night}:{night?:Scalar;part:keyof typeof finishes;bend?:Scalar;charge?:Scalar}){
 const uniforms=useMemo(()=>({night:night??{value:0},grain:{value:volume},bend:bend??{value:0},charge:charge??{value:0}}),[bend,charge,night])
 return <mesh geometry={models()[part]} dispose={null}>
   <shaderMaterial defines={{[finishes[part]]:1}} onUpdate={m=>{m.uniforms=uniforms}}
    vertexShader={metalVertex} fragmentShader={metalFragment} side={T.DoubleSide}/>
 </mesh>
}

function Turtle({effort,night,gape}:{effort?:Scalar;night?:Scalar;gape?:Scalar}){
 const body=useRef<T.Group>(null),jaw=useRef<T.Group>(null)
 const legs=useMemo(()=>Array.from({length:4},()=>({value:0})),[])
 const stroke=useRef(0)
 useFrame((_,dt)=>{
   if(reduced||!body.current?.parent?.visible)return
   const load=effort?.value??0
   stroke.current+=Math.min(.12,dt)*(1.67-load*.46)
   const phase=stroke.current
   const t=phase-.16*Math.sin(phase*2)
   body.current.position.y=-.042*load*Math.cos(phase*2-.54)
   const nodes=body.current.children
   body.current.rotation.y=-.11+.046*Math.cos(t*2-.38)
   body.current.rotation.x=-1.09+.062*Math.sin(t)
   nodes[1].rotation.y=-.16+.038*Math.sin(t*2+.57)+load*.154
   nodes[1].rotation.z=.045*Math.cos(t)-load*.04
   if(jaw.current)jaw.current.rotation.y=(gape?.value??0)*.29
   for(let i=0;i<4;i++){
     const side=i%2?-1:1
     const a=t+(i>=2?-.37:0)+((i===0||i===3)?0:Math.PI)
     const lift=Math.max(0,Math.sin(a))
     nodes[2+i].rotation.set(side*lift*.27,.27*Math.cos(a),side*.21*Math.cos(a),'ZXY')
     legs[i].value=-.48*Math.cos(a-.45)
   }
 })
 return <group ref={body} rotation-x={-1.09}>
   <Metal night={night} part="shell"/><group position={[.69,0,-.06]}>
    <group position={[-.69,0,.06]}>
      <Metal night={night} part="head"/>
      <group ref={jaw} position={[1.27,0,-.048]}><group position={[-1.27,0,.048]}><Metal night={night} part="jaw"/></group></group>
    </group>
   </group>
   {[1,-1,1,-1].map((s,i)=>{
     const r=i>=2?.92:1
     return <group position={[i>=2?-.599:.558,s*(i>=2?.291:.321),-.117]} scale={[r,r*s,r]} key={i}><Metal night={night} part="leg" bend={legs[i]}/></group>
   })}
 </group>
}
const Model=memo(function Model({kind}:{kind:number}){
 return kind===0?<group rotation={[.29,-.29,0]}><Metal part="ship"/></group>:kind===1?<Turtle/>:<Singularity/>
})
function Icons(){
 const root=useRef<T.Group>(null)
 const {width,height}=useThree(s=>s.size)
 useFrame(({clock})=>{
   root.current!.children.forEach((node,i)=>{
     node.position.x=(i-1)*(width-height)/2
     node.scale.setScalar(height*[.231,.207,.234][i])
     node.rotation.z=(i===2?.03:.54)+(reduced?0:Math.sin(clock.elapsedTime*.8+i)*.09)
     node.rotation.y=reduced?0:.16*Math.sin(clock.elapsedTime+i)
   })
 })
 return <group ref={root}>{[0,1,2].map(i=><group key={i}><Model kind={i}/></group>)}</group>
}
// Keep the thumbnails resident. A pointer resting over an artifact must
// never drive a second WebGL scene throughout a flight.
export const ArtifactIcons=memo(function ArtifactIcons(){
 return <div className="artifact-icons"><Canvas frameloop="demand" orthographic camera={{position:[0,0,72],near:.01,far:150}} dpr={[1,1.5]}><Icons/></Canvas></div>
})

type FlightProps={overview:boolean;night:Scalar;beam:BeamLight;events:Manifest;groups:React.RefObject<(T.Group|null)[]>;age:React.RefObject<{key:number;age:number;side:number}>}
export function Flights({overview,events,groups,age,night,beam:light}:FlightProps){
 const root=useRef<T.Group>(null)
 // Prepare the hidden flight and fracture programs before their first draw.
 const gl=useThree(s=>s.gl),camera=useThree(s=>s.camera)
 useEffect(()=>{
   const group=root.current
   if(!group)return
   const timer=window.setTimeout(()=>{
     if(root.current===group)void gl.compileAsync(group,camera)
   },280)
   return ()=>window.clearTimeout(timer)
 },[gl,camera])
 const cable=useMemo(()=>({
   tether:new Tether(),start:new T.Vector3(),end:new T.Vector3(),
   axis:new T.Vector3(0,1,0),direction:new T.Vector3(),matrix:new T.Object3D()
 }),[])
 const dynamics=useMemo(()=>({jump:{value:0},charge:{value:0},thrust:{value:1},effort:{value:0},gape:{value:0},tip:new T.Vector3()}),[])
 const transit=useRef({previous:-1,exit:10,impact:0,goal:new T.Vector3(),last:new T.Vector3(),side:1,flank:1,lane:1,tow:0,bearing:0,scale:1,direction:0,progress:0})
 const fragments=useMemo(debris,[])
 const burstAge=fragments.age
 const {width,height}=useThree(s=>s.size)
 useFrame(({clock},dt)=>{
   const s=transit.current
   if(events.attack<0&&s.previous<0&&s.exit>=1.65&&age.current.age>=passDuration&&
      s.impact===events.impact&&burstAge.value>=4.95){
     root.current!.visible=false
     light.power.value=0
     return
   }
   const [ship,animal,rope,burst,beam,jump]=root.current!.children
   const unit=Math.min(width,height)
   const t=clock.elapsedTime
   const {attack,safe,delivery}=events
   const arrival=age.current.age
   const target=groups.current[attack]
   const z=unit*.12
   const projection=1-z/(height*1.4)
   const {charge:power,thrust,tip,effort}=dynamics
   light.power.value=power.value=0
   const sun=groups.current[groups.current.length-1]
   // Zooming back from the close-up can briefly enlarge the star.
   root.current!.visible=overview&&(!sun||sun.scale.x+Math.hypot(sun.position.x,sun.position.y)<unit*.095)
   dynamics.jump.value=0
   beam.visible=false
   if(attack>=0&&target&&events.countdown.current<=attackDuration){
     const factor=projection/(1-target.position.z/(height*1.4))
     if(s.previous!==attack){
       s.side=target.position.x>=0?-1:1
       s.flank=-s.side*(target.position.y>=0?1:-1)
       s.exit=0;s.progress=0;s.direction=s.side>0?Math.PI+.52:-.52
       s.goal.copy(target.position).multiplyScalar(factor)
       const entry=firingStation(s.goal.x,s.goal.y,unit,s.flank)
       s.bearing=Math.atan2(entry.y,entry.x)
       s.direction=Math.atan2(s.goal.y-entry.y,s.goal.x-entry.x)
     }
     if(!safe&&overview)s.goal.copy(target.position).multiplyScalar(factor)
     const seconds=attackDuration-events.countdown.current
     // Interpolate between game clock ticks without moving the impact deadline.
     s.progress=T.MathUtils.clamp(s.progress+dt,seconds,seconds+.052)
     const a=s.progress
     const charge=ramp(a,5.12,7.08)
     const station=firingStation(s.goal.x,s.goal.y,unit,s.flank)
     const path=cruiserTrack(a,0)
     // A slow drift for stationary targets. Slew only when the orbit
     // moves, reaching the tangent before emission.
     const error=Math.atan2(station.y,station.x)-s.bearing
     s.bearing+=Math.atan2(Math.sin(error),Math.cos(error))*Math.min(1,dt*.72+ramp(a,4.1,6.55))
     const range=Math.hypot(station.x,station.y)
     const px=range*Math.cos(s.bearing)
     const py=range*Math.sin(s.bearing)
     dynamics.jump.value=path.intensity
     ship.position.set(px,py,z)
     const dx=s.goal.x-px,dy=s.goal.y-py
     const heading=Math.atan2(dy,dx)
     const globe=target.getObjectByName('planet-surface') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>|undefined
     if(globe&&overview&&target.scale.x>.01){
       globe.updateWorldMatrix(true,false)
       fragments.inversePose.value.setFromMatrix4(globe.matrixWorld).invert()
       fragments.surface.value=globe.material.uniforms.reference.value
       fragments.sat.value=globe.material.uniforms.saturation.value
       fragments.offset.value=attack===1?.097:.25
       fragments.radius.value=target.scale.x*factor/(unit*.158)
       fragments.axis.value.set(dx,dy).normalize()
     }
     // Unwrap heading to keep the bank continuous across the atan branch cut.
     const previous=s.direction
     const turn=Math.atan2(Math.sin(heading-previous),Math.cos(heading-previous))
     s.direction=previous+turn*ramp(a,.96,5.12)*Math.min(1,dt*5+ramp(a,4.32,5.38))
     const recoil=ramp(a,6.86,7.1)*(1-ramp(a,7.1,7.84))
     ship.position.x-=Math.cos(s.direction)*(path.shift+recoil*.009)*unit
     ship.position.y-=Math.sin(s.direction)*(path.shift+recoil*.009)*unit
     s.scale=unit*.021*path.scale
     ship.rotation.set(-.61-.09*ramp(a,0,8),-.12*(1-charge),s.direction,'ZXY')
     ship.scale.setScalar(s.scale)
     s.last.copy(ship.position).multiplyScalar(1/unit)
     power.value=charge
     thrust.value=.52+.16*charge+path.intensity*2.6
     if(charge>0){
       const firing=ramp(a,6.86,7.16)
       // Project the muzzle into the same plane as the target, including roll.
       ship.localToWorld(tip.set(1.754,0,0))
       const depth=tip.z+unit*.005
       const correction=(height*1.4-depth)/(height*1.4-z)
       const x=s.goal.x*correction-tip.x,y=s.goal.y*correction-tip.y
       const bore=safe?0:ramp(a,7.16,7.69)
       const breakthrough=safe?0:ramp(a,7.68,7.9)
       const distance=Math.hypot(x,y)
       const radius=target.scale.x*factor*correction
       const length=safe?distance*firing:(distance-radius)*firing+2*radius*bore+radius*2.7*breakthrough
       const reach=length/Math.max(.001,distance)
       if(firing>0){
         const scale=height*1.4/(height*1.4-depth)
         light.start.value.set(tip.x*scale,tip.y*scale,0)
         light.end.value.set((tip.x+x*reach)*scale,(tip.y+y*reach)*scale,0)
         light.power.value=firing
       }
       beam.visible=true
       beam.position.set(tip.x,tip.y,depth)
       beam.rotation.z=Math.atan2(y,x)
       const [core,source,contact,exit]=beam.children
       const channel=(core as T.Mesh<T.BufferGeometry,T.ShaderMaterial>).material.uniforms.channel.value
       channel.set(distance-radius,radius,length,Number(!safe))
       core.scale.set(length,unit*(.059+.003*Math.sin(t*47)),1)
       core.position.x=length*.5
       const flare=unit*charge*(1+.06*Math.sin(t*17))
       source.scale.set(.21*flare,.132*flare,1)
       exit.position.x=distance+radius
       exit.scale.setScalar(unit*.126*breakthrough)
       contact.position.x=safe?length:Math.min(length,distance-radius)
       contact.scale.setScalar(safe?0:unit*.104*ramp(a,7.12,7.3)*(1-.43*bore))
     }
   }else if(s.exit<1.65){
     s.exit+=Math.min(.12,dt)
     const path=cruiserTrack(8,s.exit)
     dynamics.jump.value=path.intensity
     ship.position.copy(s.last).multiplyScalar(unit)
     ship.position.x-=unit*path.shift*Math.cos(s.direction)
     ship.position.y-=unit*path.shift*Math.sin(s.direction)
     ship.scale.setScalar(unit*.021*path.scale)
     thrust.value=.68+2.8*ramp(s.exit,.58,1.5)
   }
   s.previous=events.countdown.current>attackDuration?-1:attack
   ship.visible=(attack>=0||s.exit<1.65)&&ship.scale.x>.001
   jump.visible=dynamics.jump.value>.001
   if(jump.visible){
     jump.position.copy(ship.position)
     jump.rotation.z=s.direction
     jump.scale.set(unit*.42,unit*.095,1)
   }
   animal.visible=arrival<passDuration
   rope.visible=false
   if(animal.visible){
     const p=arrival/passDuration
     const anchor=delivery%10===8?null:groups.current[delivery%10]?.position
     if(s.tow!==delivery){
       s.tow=delivery
       s.lane=anchor&&anchor.y<0?-1:1
     }
     const path=turtlePath(p,0,unit*.21,width,unit)
     const side=anchor?(age.current.side||1):1
     const tension=1-ramp(p,handoff-.075,handoff+.017)
     effort.value=anchor?tension:0
     dynamics.gape.value=anchor ? .09+.05*tension : 0
     const coast=ramp(p,handoff-.065,1)
     const stroke=Math.sin(arrival*2.42-.54)
     if(anchor){
       const lead=unit*(.107+.0016*stroke)
       const lift=unit*(.064+.0025*stroke-.009*(1-tension))
       const altitude=T.MathUtils.clamp(anchor.y+s.lane*lift,-height*.36,height*.36)
       animal.position.set(
         T.MathUtils.lerp(anchor.x+side*lead,side*(width*.53+unit*.235),coast),
         altitude+(s.lane*height*.23-altitude)*coast+.018*unit*Math.sin(coast*Math.PI),anchor.z+unit*(.028-.123*coast))
     }else animal.position.set(path.x,path.y,0)
     animal.position.y=bypassSun(animal.position.x,animal.position.y,unit,s.lane)
     animal.rotation.z=side*(.034+.019*stroke+.24*ramp(p,handoff,.92))
     animal.rotation.x=.044*Math.cos(arrival*1.5)
     animal.rotation.y=side*(-.215+.49*coast)
     const size=unit*.37*(.063-.012*coast)
     animal.scale.set(side*size,size,size)
     if(anchor){
       rope.visible=true
       const {start,end,tether,axis,direction,matrix}=cable
       const head=animal.children[0].children[1]
       head.localToWorld(start.set(.93,-.081,.028))
       // The attachment point stays on the near limb even as the line slackens.
       const radius=groups.current[delivery%10]!.scale.x
       end.set(.919*side,.138,.37).normalize().multiplyScalar(radius).add(anchor)
       tether.update(start,end,unit*(.016+.007*(1-tension)),unit,p>handoff,dt)
       const line=rope as T.InstancedMesh
       for(let k=1;k<=line.count;k++){
         const point=tether.nodes[k],last=tether.nodes[k-1]
         direction.subVectors(point,last)
         matrix.position.lerpVectors(point,last,.5)
         matrix.scale.set(Math.max(.54,unit*.00069),direction.length()*1.08,Math.max(.54,unit*.00069))
         matrix.quaternion.setFromUnitVectors(axis,direction.normalize())
         matrix.updateMatrix()
         line.setMatrixAt(k-1,matrix.matrix)
       }
       line.instanceMatrix.needsUpdate=true
     }
   }
   if(events.impact!==s.impact){
     s.impact=events.impact
     burst.position.copy(s.goal);burst.position.z=z
     burst.scale.setScalar(unit*.158)
     burstAge.value=0
   }
   else burstAge.value+=Math.min(.1,dt)
   burst.visible=burstAge.value<4.95
   if(burst.visible){
     burst.children[1].visible=burstAge.value<3.12
     burst.children[2].visible=burstAge.value<1.96
     burst.children[3].visible=burstAge.value<3.0
   }
   if(burst.visible&&attack<0){
     light.end.value.copy(burst.position).multiplyScalar(1/projection)
     light.end.value.z=0
     light.start.value.copy(light.end.value)
     light.power.value=1.5*Math.exp(-burstAge.value*1.72)+2.65*Math.exp(-Math.abs(burstAge.value-3.05)*6)
   }
 })
 return <group ref={root}>
 <group visible={false}><Metal part="ship" night={night} charge={dynamics.charge}/><Engines thrust={dynamics.thrust}/></group>
 <group visible={false}><Turtle night={night} effort={dynamics.effort} gape={dynamics.gape}/></group>
 <instancedMesh args={[undefined,undefined,cable.tether.links]} frustumCulled={false}>
   <cylinderGeometry args={[1,1,1,8]}/><shaderMaterial vertexShader={ropeVertex} fragmentShader={ropeFragment} uniforms={{night}}/>
 </instancedMesh>
 <group><Impact uniforms={fragments}/></group>
 <Cannon/>
 <Jump intensity={dynamics.jump}/>
 </group>
}
