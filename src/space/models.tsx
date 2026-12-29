/// <reference types="vite/client" />
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { DoubleSide, Euler, Group, RepeatWrapping, TextureLoader, Vector2, Vector3 } from 'three'
import type { Rotation } from './rotation'
import { vertex, planetFragment, ringFragment } from './surface'
import { Cloud, volume } from './effects'
import type {Transfer} from './eclipse'
import {phaseDuration,ramp} from '../motion'
import { photosphere, corona, gasVertex, gasFragment } from './solar'

const plates = import.meta.glob('../../new referenses/image {130,131,132,133,134,135,136}.png', { eager:true, import:'default' })
export const source = (id:number) => plates['../../new referenses/image ' + id + '.png'] as string

// Equirectangular maps in attachment order.
export const planets = [
  {name:'Эреб', map:"./space/maps/13.png", relief:1.75, air:0x544e47, tilt:.12},
  {name:'Селена', map:"./space/maps/16.png", relief:1.15, air:0xffdfae, tilt:-.18},
  {name:'Гея', map:"./space/maps/15.png", relief:1.32, air:0x7dc7ff, tilt:.27},
  {name:'Гефест', map:"./space/maps/11.png", relief:.85, air:0xf58342, tilt:-.16},
  {name:'Гипатия', map:"./space/maps/17.png", relief:.48, air:0xe6b1d3, tilt:.09},
  {name:'Кронос', map:"./space/maps/12.png", relief:.84, air:0xf8c59d, tilt:.39},
  {name:'Эфир', map:"./space/maps/14.png", relief:1.38, air:0x96edff, tilt:-.66},
]
export const stages = [
  {name:'Туманность', tint:0x65d8ff, radius:0, size:1.57},
  {name:'Протозвезда', tint:0xff8734, radius:0, size:1.52},
  {name:'Молодое Солнце', tint:0xff960c, radius:.398, size:.86},
  {name:'Зрелое Солнце', tint:0xff6504, radius:.389, size:.91},
  {name:'Красный гигант', tint:0xf43609, radius:.367, size:1.07},
  {name:'Сброс оболочки', tint:0x66dfff, radius:0, size:1.57},
  {name:'Белый карлик', tint:0xa5ccff, radius:.238, size:.49},
]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const rgb = (hex:number) => new Vector3(hex >> 16, (hex >> 8) & 255, hex & 255).divideScalar(255)

export type BeamLight={start:{value:Vector3};end:{value:Vector3};power:{value:number}}
type ModelProps = { beam?:BeamLight; night?:{value:number}; moving:boolean; index:number; detail:boolean; rotation:Rotation; speed:number }

export function Planet({index,detail,rotation,speed,moving,night,beam}:ModelProps) {
  const globe = useRef<Group>(null)
  const [large,setLarge] = useState(detail)
  useEffect(() => {
    if (detail) return setLarge(true)
    if (!large) return
    const timer = window.setTimeout(()=>setLarge(false),880)
    return () => clearTimeout(timer)
  },[detail,large])
  const spec = planets[index]
  const texture=useLoader(TextureLoader,spec.map)
  if(texture.wrapS!==RepeatWrapping){
    texture.wrapS=RepeatWrapping
    texture.anisotropy=4
    texture.needsUpdate=true
  }
  const tilt = useMemo(() => new Euler(index===5 ? .34 : .05,0,spec.tilt,'ZXY'),[index,spec])
  const uniforms = useMemo(() => ({
    reference:{value:texture},
    body:{value:index},grain:{value:volume},
    beamStart:beam?.start??{value:new Vector3()},
    beamEnd:beam?.end??{value:new Vector3()},
    power:beam?.power??{value:0},
    atmosphere:{value:rgb(spec.air)},
    relief:{value:spec.relief},
    night:night??{value:0},
    light:{value:new Vector3(index===0 ? .68 : -.68,.5,.89).normalize()},
    axis:{value:new Vector3(0,1,0).applyEuler(tilt)},
    saturation:{value:Number(moving)},
    detail:{value:0},
    time:{value:0},
  }),[texture,spec,index,tilt,night,beam])
  useFrame((_,dt) => {
    if (!globe.current) return
    const elapsed = Math.min(dt,.12)
    if (moving&&!reduced.matches){
      rotation.update(elapsed,speed)
      uniforms.time.value+=elapsed
    }
    globe.current.rotation.y=rotation.angle
    const body=globe.current.parent?.parent
    const size = body?.scale.x ?? 0
    if(night&&body){
      const key=uniforms.light.value
      key.set(index===0?.68:-.68,.5,.89).normalize()
      const pos=body.position
      const f=(.79+.21*night.value)*ramp(pos.length(),24,115)
      if(f>0){
        const d=Math.max(1,pos.length())
        key.set(key.x*(1-f)-f*pos.x/d,key.y*(1-f)-f*pos.y/d,key.z*(1-f)+f*(.18-pos.z/d)).normalize()
      }
    }
    uniforms.detail.value = Number(size>48)
    uniforms.saturation.value += (Number(moving)-uniforms.saturation.value)*(reduced.matches ? 1 : 1-Math.exp(-elapsed*5))
  })
  return <group rotation={tilt}>
    <group ref={globe}>
      <mesh name="planet-surface">
        <sphereGeometry args={large ? [1,160,96] : [1,32,22]}/>
        <shaderMaterial onUpdate={material => { material.uniforms = uniforms }} vertexShader={vertex} fragmentShader={planetFragment}/>
      </mesh>
    </group>
    {index===5 && <mesh rotation-x={-Math.PI/2}>
      <ringGeometry args={[1.24,2.17,240]}/>
      <shaderMaterial side={DoubleSide} forceSinglePass transparent depthWrite={false} onUpdate={material => { material.uniforms = uniforms }}
        vertexShader={vertex} fragmentShader={ringFragment}/>
    </mesh>}
  </group>
}

type SolarProps = {night?:{value:number};fx?:Transfer;phase:number; detail:boolean; angle:number}

export function SolarCycle({phase,detail,angle,fx,night}:SolarProps) {
  const [layers,setLayers] = useState([phase])
  const current = useRef(phase)
  const prior = useRef(phase)
  useEffect(() => {
    useLoader.preload(TextureLoader,source(130+(phase+1)%stages.length))
  },[phase])
  useEffect(() => {
    if (current.current===phase) return
    prior.current=current.current
    current.current = phase
    setLayers(previous => [...previous.filter(i=>i!==phase).slice(-2),phase])
  },[phase])
  return <>{layers.map((i,order) => <Suspense key={i} fallback={null}>
    <Sun night={night} fx={fx} solidPair={!!stages[phase].radius&&!!stages[i===phase?prior.current:i].radius} phase={i} detail={detail} angle={angle} order={order} showing={i===phase}
      remove={() => setLayers(previous => previous.filter(layer => layer!==i || layer===current.current))}/>
  </Suspense>)}</>
}

function Sun({phase,detail,angle,showing,order,remove,fx,night,solidPair}:SolarProps & {
  solidPair:boolean; showing:boolean; order:number; remove:()=>void
}) {
  const layer = useRef<Group>(null)
  const progress = useRef(order===0 ? 1 : 0)
  const opacity = useMemo(()=>({value:progress.current}),[])
  const star = useRef<Group>(null)
  const spec = stages[phase]
  const texture = useLoader(TextureLoader,source(130+phase))
  const uniforms = useMemo(() => ({
    night:fx?.night??night??{value:0}, heat:fx?.heat??{value:0},wave:fx?.wave??{value:0},
    outward:{value:0},opacity, volume:{value:volume}, reference:{value:texture}, phase:{value:phase}, radius:{value:spec.radius},
    discCenter:{value:new Vector2(.5,.5)}, turn:{value:0},
    detail:{value:Number(detail)}, tint:{value:rgb(spec.tint)}, time:{value:0},
  }),[texture,spec,phase,fx,night])
  useFrame((_,dt) => {
    const step = reduced.matches ? 1 : Math.min(.12,dt)/phaseDuration
    progress.current = Math.max(0,Math.min(1,progress.current+(showing ? step : -step)))
    const fraction = progress.current
    opacity.value = fraction*fraction*(3-2*fraction)
    uniforms.outward.value=Number(showing)
    if (layer.current){
      // Both surfaces follow one radius so the limb never doubles during a
      // change of temperature. Gas clouds expand independently of the core.
      const size=spec.radius&&fx ? fx.size.value : spec.size*(.58+.42*opacity.value)
      const ignition=showing&&spec.radius&&!solidPair ? ramp(fraction,0,.8) : 1
      layer.current.scale.setScalar(size*(1+.032*(fx?.wave.value??0))*ignition)
      if(!showing&&solidPair)opacity.value=ramp(fraction,0,.33)
    }
    if (!showing && fraction===0) remove()
    uniforms.detail.value = Number(detail)
    uniforms.turn.value = angle
    if (reduced.matches) return
    uniforms.time.value += Math.min(dt,.12)
    if (star.current) star.current.rotation.y = uniforms.time.value*.107
  })
  if(fx&&!spec.radius)return null
  return <group ref={layer} renderOrder={order+1}>
    {spec.radius ? <>
      <group rotation-y={angle}>
        <group ref={star} renderOrder={order+1}>
          <mesh>
            <sphereGeometry args={detail ? [1,96,64] : [1,44,28]}/>
            <shaderMaterial transparent depthWrite={false} onUpdate={material => { material.uniforms = uniforms }} vertexShader={vertex} fragmentShader={photosphere}/>
          </mesh>
        </group>
      </group>
      <mesh position-z={-.01}>
        <ringGeometry args={[.99,1.9,144]}/>
        <shaderMaterial transparent depthWrite={false} onUpdate={material => { material.uniforms = uniforms }} vertexShader={vertex} fragmentShader={corona}/>
      </mesh>
    </> : <>
      <mesh renderOrder={-1}>
        <planeGeometry args={detail ? [2,2,104,104] : [2,2,34,34]}/>
        <shaderMaterial transparent side={DoubleSide} forceSinglePass depthWrite={false}
          onUpdate={material => { material.uniforms = uniforms }} vertexShader={gasVertex} fragmentShader={gasFragment}/>
      </mesh>
      <Cloud opacity={opacity} phase={phase} texture={texture} detail={detail} angle={angle}/>
    </>}
  </group>
}
