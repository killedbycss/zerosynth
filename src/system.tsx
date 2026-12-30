import {Cadence} from './render-cadence'
import {Singularity,transfer} from './space/eclipse'
import {renderScale} from './frame-budget'
import {FrameStats,showFps,stress} from './performance'
import {ramp,finale,ignition,phaseDuration,passDuration,handoff,type Mode} from './motion'
import type {Manifest} from './artifacts'
import {Flights} from './scene/flights'
import {Mist} from './scene/mist'
import {shellUniforms} from './scene/atmosphere'
import {collapseCue} from './scene/collapse'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber'
import { Group, TextureLoader } from 'three'
import { Planet, planets, stages, SolarCycle, solarTextures } from './space/models'
import type { Rotation } from './space/rotation'
import {advanceOrbit,type initialSettings} from './orbit'
import {orbitGeometry,orbitOffset,radii,orbitDepth,diameters as sizes} from './orbit'

const tracePoints=Array.from({length:129},(_,k)=>[Math.cos(k*Math.PI/64),Math.sin(k*Math.PI/64)])
const angles = [.6, 2.7, 4.12, 1.28, 5.34, 3.78, .45]

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
type Settings = ReturnType<typeof initialSettings>

const sunIndex = planets.length
const slots = planets.map(p=>p.name).concat('sun')
const ease = (t:number) => t*t*(3-2*t)
const mix = (a:number,b:number,t:number) => a+(b-a)*t

type OrbitProps = Pick<ViewProps,'quality'|'time'|'mode'|'events'|'railVisible'|'settings'|'rotations'|'phase'|'angle'> & {
  buttons: React.RefObject<(HTMLButtonElement | null)[]>
  spread:React.MutableRefObject<number>
  dot:React.RefObject<SVGCircleElement|null>
  path:React.RefObject<SVGPathElement|null>
  hovered:number
  selected:number
}

function SolarThumb({phase,night}:{phase:number,night:{value:number}}){
 const [u]=useState(()=>shellUniforms(night))
 if(stages[phase].radius)return <SolarCycle night={night} phase={phase} detail={false} angle={0}/>
 u.cloud.value=Number(phase===0)
 u.proto.value=Number(phase===1)
 u.shell.value=Number(phase===5)
 u.age.value=4.9
 return <group scale={.69}><Mist uniforms={u} detail={false} thumbnail/>
   {phase===5&&<group scale={.47}><SolarCycle night={night} phase={6} detail={false} angle={0}/></group>}
 </group>
}
function Orbits({quality,mode,time,events,railVisible,spread,dot,path,buttons,settings,hovered,phase,rotations,selected,angle}:OrbitProps) {
  const groups = useRef<(Group | null)[]>([])
  const {width,height} = useThree(state => state.size)
  const {major,minor,tilt,ray}=orbitGeometry(width,height)
  const unit = Math.min(width,height)/100
  const spacing = Math.min(68,height*.073,width*.106)
  const active=planets.map((_,i)=>i).filter(i=>settings[i].present)
  const solarRail=useRef<Group>(null)

  const [fx]=useState(()=>transfer(!!events.dark))
  const lastNight=useRef(-1)
  const [mist]=useState(()=>shellUniforms(fx.night))
  const pulse=useRef(slots.map(()=>({value:0}))).current
  const reveal=useRef(0)
  const delivered=useRef({key:0,age:Infinity,side:1})
  const cameraDistance = height*1.4
  const rail = height*.365
  const center = -height*.04
  const available = Math.min(height*.344,rail-center-32,width*(width<height?.36:.24))
  const motion = useRef({
    hitX:new Float64Array(slots.length).fill(NaN),hitY:new Float64Array(slots.length).fill(NaN),theta:[...angles], selected, phase, width, height, progress:1, spread:orbitOffset(phase), initialPhase:orbitOffset(phase), solarProgress:1,
    collapse:0,previous:phase,elapsed:0,initialSize:stages[phase].size,origin:slots.map(()=>({x:0,y:0,z:0,r:1})), lastHit:-100,lastPath:-1,pathPhase:-1,
  })

  useFrame(({camera,gl},dt) => {
    camera.position.z = cameraDistance
    // Keep depth precision on the shell and hull even on tall screens.
    if(camera.near!==height*.25){
      camera.near=height*.25
      camera.far=height*4
      camera.updateProjectionMatrix()
    }
    const m = motion.current
    const now = performance.now()
    settings.forEach((s,i)=>{
      if(!s.present||mode!=='play')return
      const previous=m.theta[i]
      if(s.orbit)m.theta[i]=advanceOrbit(previous,dt,s.orbit,phase,events.gravity)
      if(selected===i&&dot.current&&(s.orbit||!dot.current.hasAttribute("cx"))){
        dot.current.setAttribute('cx',String(80+64*Math.cos(m.theta[i]-ray+Math.PI)))
        dot.current.setAttribute('cy',String(38+28*Math.sin(m.theta[i]-ray+Math.PI)))
      }
    })
    if (selected!==m.selected || m.width!==width || m.height!==height) {
      m.selected = selected
      m.width = width
      m.height = height
      m.progress = 0
      groups.current.forEach((group,i) => {
        if (group) m.origin[i] = {x:group.position.x,y:-group.position.y,r:group.scale.x,z:group.position.z}
      })
    }
    if (phase!==m.phase) {
      m.initialSize=fx.size.value
      m.initialPhase = m.spread
      m.previous=m.phase
      m.phase = phase
      m.solarProgress = 0
    }
    const delta = reduced.matches ? 4 : Math.min(dt,.12)
    m.solarProgress = Math.min(1,m.solarProgress+delta/phaseDuration)
    m.spread = mix(m.initialPhase,orbitOffset(phase),ease(m.solarProgress))
    spread.current=m.spread
    if(mode==='intro')m.progress=1
    const moving = m.progress<1
    m.progress = Math.min(1,m.progress+delta/.86)
    const t = ease(m.progress)
    const updateHit = moving || (selected<0 && now-m.lastHit>32) || m.lastHit<0
    if (updateHit) m.lastHit = now

    const seconds=time.current
    const railOpen=selected>=0&&railVisible&&(selected===sunIndex||active.length>1)
    reveal.current=mix(reveal.current,Number(railOpen),1-Math.exp(-delta*10))
    const miniSize=spacing*.31*reveal.current
    if(solarRail.current){
      solarRail.current.visible=miniSize*t>.2
      solarRail.current.children.forEach((g,i)=>{
        g.position.set((i-3)*spacing,-rail,0)
        g.scale.setScalar(miniSize*t*(i===phase?1.14:.81))
      })
    }
    if(delivered.current.key!==events.delivery)delivered.current={key:events.delivery,age:events.delivery?0:Infinity,side:0}
    const carrying=delivered.current.age<passDuration*handoff
    delivered.current.age+=Math.min(.16,dt)
    if(carrying&&delivered.current.age>=passDuration*handoff)events.onArrival?.(events.delivery)
    const closing=events.gravity!==1&&mode==='play'
    m.collapse=Math.min(1,Math.max(0,m.collapse+delta*(closing?1/2.95:-1/2.98)))
    const c=m.collapse,age=1+3.9*c
    const collapse=collapseCue(phase,age)
    const p=ease(m.solarProgress)
    const weight=(id:number)=>((m.previous===id?1-p:0)+(phase===id?p:0))*collapse.fade
    m.elapsed+=reduced.matches?0:delta
    mist.origin.value=c>0?phase:-1
    mist.pull.value=collapse.pull
    mist.flash.value=collapse.flash
    mist.cloud.value=weight(0)
    mist.proto.value=weight(1)
    mist.shell.value=weight(5)
    mist.age.value=phase===5?1+3.9*m.solarProgress:m.previous===5&&p<1?4.9:age+.28*m.elapsed
    mist.fall.value=collapse.gas
    fx.collapse.value=collapse.lens
    fx.heat.value=collapse.heat
    fx.wave.value=.34*Math.sin(Math.PI*m.solarProgress)*(1-c)
    const night=Number(mode==='play'&&!!events.dark)
    fx.night.value+=Math.sign(night-fx.night.value)*Math.min(Math.abs(night-fx.night.value),delta/1.03)
    if(lastNight.current!==fx.night.value){
      lastNight.current=fx.night.value
      const stage=gl.domElement.closest('main')!
      const amount=fx.night.value.toFixed(3)
      if(stage.style.getPropertyValue('--dusk')!==amount)stage.style.setProperty('--dusk',amount)
      if(stage.hasAttribute('data-dusk')!==(fx.night.value>.54))stage.toggleAttribute('data-dusk',fx.night.value>.54)
    }
    groups.current.forEach((group,i) => {
      const button = buttons.current[i]
      if (!group || !button) return
      const solar = i===sunIndex
      pulse[i].value=0
      const focus = selected===i
      const slotX = solar?0:(active.indexOf(i)-(active.length-1)/2)*spacing
      let x = slotX, y = rail, z = 0
      let radius = solar||selected===sunIndex?0:miniSize*.78
      if (selected<0) {
        if (solar) {
          y = 0
          radius = unit*8.4
          if(mode==='intro'){
            radius*=ignition(seconds).radius
          }
          if(mode==='end')radius*=finale(seconds).sun
        } else {
          const expand=mode==='intro'?ramp(seconds,3.84+i*.147,5.8+i*.14):mode==='end'?1-ramp(seconds,1.25+i*.075,2.72+i*.09):1
          pulse[i].value=Math.sin(Math.PI*expand)**2
          const theta = m.theta[i]+(1-expand)*(mode==='end'?3.8:-2.5)
          const distance = (radii[i]+m.spread)*expand
          const a = Math.cos(theta)*distance
          const b = Math.sin(theta)*distance
          // Incline the orbital plane toward the viewer. Keep the long
          // axis aligned with the longest dimension of the viewport.
          const u = a*major
          const v = b*minor
          x = width<height ? v+u*tilt : u-v*tilt
          y = width<height ? u-v*tilt : v+u*tilt
          z = b*Math.min(cameraDistance*orbitDepth,Math.sqrt(major*major-minor*minor))
          if (hovered===i && path.current && (m.lastPath!==i || m.solarProgress<1 || moving || m.pathPhase!==phase)) {
            m.lastPath=i;m.pathPhase=m.solarProgress===1?phase:-1
            let d=''
            for(let k=0;k<tracePoints.length;k++){
              const u=tracePoints[k][0]*distance*major
              const b=tracePoints[k][1]*distance
              const v=b*minor
              const f=1/(1-b*orbitDepth)
              d+=(k?'L':'M')+(width/2+f*(width<height?v+u*tilt:u-v*tilt))+' '+(height/2+f*(width<height?u-v*tilt:v+u*tilt))
            }
            path.current.setAttribute('d',d)
          }
          radius = Math.max(6,unit*sizes[i]/2)*ramp(expand,.14,.92)*(1+.21*pulse[i].value)
          if(events.delivery&&events.delivery%10===i&&delivered.current.age<passDuration*handoff){
            const age=delivered.current.age,q=age/(passDuration*handoff)
            const side=delivered.current.side||(delivered.current.side=x<0?-1:1)
            const extent=width*.5-x*side+14*unit
            const settle=1-ramp(age,9.84,passDuration*handoff)
            x+=side*(extent*(1-q)**2+.8*unit*Math.sin(age*1.06)*settle)
            y-=unit*(3.8*Math.sin(age*.62)+.8*Math.sin(age*1.16))*settle
          }
        }
      } else if (focus) {
        x = 0
        y = center
        radius = solar ? Math.min(width*.31,available*.62)
          : Math.min(width*.406,available)
      }
      if(solar){
        const star=group.children[0]
        fx.size.value=mix(m.initialSize,phase===5?.23:stages[phase].size,p)
        star.scale.setScalar(collapse.radius)
        star.visible=collapse.radius>.001
        y*=1-ease(c)
      }
      group.visible = (solar || settings[i].present) && (radius>.05 || t<1)
      const from = m.origin[i]
      const left = mix(from.x,x,t)
      const top = mix(from.y,y,t)
      const scale = mix(from.r,radius,focus ? t*t : t)
      const depth = mix(from.z,z,t)
      const perspective = cameraDistance/(cameraDistance-depth)
      group.position.set(left,-top,depth)
      const hoverScale = selected<0 && !focus && hovered===i ? 1.14 : 1
      group.scale.setScalar(scale*hoverScale)
      // Rail slots with zero radius have no pixels, including their atmosphere.
      if(scale<.05)group.visible=false
      if (updateHit && selected<0 && mode==='play' && group.visible && !(delivered.current.age<12.685&&events.delivery%10===i)) {
        const hx = left*perspective
        const hy = top*perspective
        if(m.hitX[i]!==hx||m.hitY[i]!==hy||delivered.current.age<13){
          m.hitX[i]=hx;m.hitY[i]=hy
          button.style.transform='translate(-50%, -50%) translate('+hx.toFixed(2)+'px,'+hy.toFixed(2)+'px)'
        }
      }
    })
  },-2)
  return <>
    {mode!=='end'&&<Flights buttons={buttons} overview={mode==='play'&&selected<0} orbit={motion} settings={settings} phase={phase} night={fx.night} groups={groups} events={events} age={delivered}/>}
    {selected===sunIndex&&<group ref={solarRail}>{stages.map((s,i)=><group key={s.name}><SolarThumb phase={i} night={fx.night}/></group>)}</group>}
    <group ref={node => {groups.current[sunIndex] = node}}>
      <group><SolarCycle phase={phase===5?6:phase} detail={selected===sunIndex} angle={angle} fx={fx}/></group>
      <Mist quality={quality} uniforms={mist} detail={selected===sunIndex}/>
      <group renderOrder={5}><Singularity night={fx.night} collapse={fx.collapse} angle={angle}/></group>
    </group>
    {planets.map((planet,i) => {
      const state = settings[i]
      return <group key={planet.name} ref={node => {groups.current[i] = node}}>
        <Suspense fallback={null}>
          <Planet index={i} night={fx.night} detail={selected===i} rotation={rotations[i]} moving={state.orbit>0} speed={state.spin*.48}/>
        </Suspense>
      </group>
    })}
  </>
}

// Wait on the same texture cache entries as the meshes.
function ReadyPlanet({index}:{index:number}){
  useLoader(TextureLoader,planets[index].map)
  return null
}
function FirstFrame({loaded}:{loaded:()=>void}){
  useLoader(TextureLoader,solarTextures[0])
  const ready=useRef(false)
  useFrame(()=>{
    if(!ready.current){ready.current=true;loaded()}
  })
  return <>{planets.map((_,i)=><ReadyPlanet key={i} index={i}/>)}</>
}

type ViewProps = {
  loaded:()=>void
  mode:Mode
  events:Manifest
  railVisible:boolean
  time:React.MutableRefObject<number>
  spread:React.MutableRefObject<number>
  projection:boolean
  paused:boolean
  quality:number
  cursor:number
  settings:Settings
  rotations:Rotation[]
  phase:number
  open:(index:number)=>void
  back:()=>void
  openSun:()=>void
  target:'system'|'planet'|'sun'
  index:number
  angle:number
}

export function System({loaded,mode,events,railVisible,time,spread,projection,paused,quality,cursor,settings,phase,open,openSun,back,target,index,angle,rotations}:ViewProps) {
  const limited=useRef(false)
  const [level,change]=useState(0)
  const [scale,setScale] = useState(()=>renderScale(innerWidth,innerHeight,quality))
  useEffect(()=>{
    const resize = () => setScale(renderScale(innerWidth,innerHeight,quality))
    resize();change(0)
    window.addEventListener('resize',resize)
    return () => window.removeEventListener('resize',resize)
  },[quality])
  const dot=useRef<SVGCircleElement>(null)
  const path = useRef<SVGPathElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [hovered,setHovered] = useState(-1)
  const selected = target==='system' ? -1 : target==='sun' ? sunIndex : index
  return <>
    <Canvas frameloop="never" camera={{position:[0,0,1400],fov:2*Math.atan(.5/1.4)*180/Math.PI,near:1,far:30000}} dpr={scale*(mode==='play'?[1,.86,.72][level]:[.76,.68,.74][quality])}
      gl={{antialias:quality!==0, alpha:true, powerPreference:'default'}}>
      <Cadence mode={mode} time={time} quality={quality} events={events} active={mode!=='play'||selected>=0||hovered>=0} paused={paused}
        selected={selected} phase={phase} moving={settings.some(s=>(s.orbit>0||s.spin>0)&&s.present)} limited={limited}/>
      <FrameStats limited={limited} events={events} quality={quality} change={change} playing={mode==='play'}/>
      {mode==='intro'&&<Suspense fallback={null}><FirstFrame loaded={loaded}/></Suspense>}

      <Orbits quality={quality} mode={mode} events={events} time={time} railVisible={railVisible} spread={spread} dot={dot} path={path} rotations={rotations} buttons={buttons} hovered={hovered<0 ? cursor : hovered}
        settings={settings} phase={phase} selected={selected} angle={angle}/>
    </Canvas>
    {target==='planet'&&projection&&<svg className="projection" viewBox="0 0 160 76" aria-label="Проекция орбиты">
      <ellipse cx="80" cy="38" rx="64" ry="28" fill="none" stroke="#ccc"/>
      <path d="M0 38H72" stroke="#bbb"/>
      <circle cx="80" cy="38" r="8" fill="#ffb135"/>
      <circle ref={dot} r="4" fill="#222"/>
    </svg>}
    <svg className="trace">{selected<0&&<line x1="0" x2="46%" y1="50%" y2="50%" stroke="#15151525"/>}<path ref={path} opacity={selected<0 && (hovered<0?cursor:hovered)>=0 && hovered!==sunIndex ? 1:0}/></svg>
    {(showFps||stress)&&<output id="fps"/>}
    <div className={selected<0 ? 'orbit' : 'orbit rail'} onPointerDown={event=>event.stopPropagation()}>
      {slots.map((slot,i) => {
        const solar = i===sunIndex
        const focus = selected===i
        return <button data-world={i} hidden={selected>=0 || (!solar && !settings[i].present)} key={slot} ref={node => {buttons.current[i] = node}}
          className={solar ? 'star' : 'body'} aria-current={focus}
          aria-label={focus ? 'Вернуться к орбитам' : solar ? 'Приблизить Солнце' : planets[i].name}
          onPointerEnter={() => setHovered(i)} onPointerLeave={() => setHovered(-1)}
          onFocus={() => setHovered(i)} onBlur={() => setHovered(-1)}
          style={{width:selected>=0 ? 'min(48px,10.4vw)' : solar ? '15vmin' : 'max(var(--hit,26px),'+sizes[i]+'vmin)'}}
          onClick={() => {
            setHovered(-1)
            if (focus) back()
            else if (solar) openSun()
            else open(i)
          }}>
        </button>
      })}
    </div>
  </>
}
