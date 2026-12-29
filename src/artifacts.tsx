import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {memo,useMemo,useRef} from 'react'
import * as T from 'three'
import {metalFragment,metalVertex,models} from './metal'
import {volume} from './space/effects'
import {Singularity} from './space/eclipse'

export type Manifest={onArrival?:(id:number)=>void;dark?:boolean;blocked:React.RefObject<boolean>;attack:number;countdown:React.RefObject<number>;safe:boolean;delivery:number;gravity:number;impact:number}

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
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
 const {width,height}=useThree(s=>s.size)
 const root=useRef<T.Group>(null)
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

