import {createRoot} from 'react-dom/client'
import {Suspense,useMemo,useRef,useEffect} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import * as T from 'three'
import {Planet} from '../src/space/models'
import {Rotation} from '../src/space/rotation'
import {passDuration,towPath,ramp} from '../src/motion'
import {diameters} from '../src/orbit'
import {Flights} from './flight'
import {lab,scale,tick} from './state'
import {sculpt,pose} from '../src/scene/tortoise'
import {body,plan,at,motion,type Route} from '../src/scene/routes'
import {cruiser,Hull,weapon} from '../src/scene/cruiser'
import {fracture} from '../src/scene/rupture'
import {portal} from '../src/scene/portal'
import {Solar} from './edition/solar'

const groups={current:diameters.map(()=>new T.Group())}
const target=groups.current[4],rotations=diameters.map(()=>new Rotation())
const events={attack:-1,countdown:{current:8},safe:false,delivery:4,gravity:0,impact:0}
const beam={power:{value:0},start:{value:new T.Vector3()},end:{value:new T.Vector3()}}
const age={current:{age:0,key:0,side:-1}}
const focus=new T.Vector2()
function layer(id:string,w:number,h:number,zoom:number){
 const canvas=document.querySelector<HTMLCanvasElement>(id)!,d=Math.min(devicePixelRatio,2)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 const c=canvas.getContext('2d')!
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
 c.translate(w/2,h/2);c.scale(zoom,zoom);c.translate(-w/2-focus.x,-h/2+focus.y)
 return c
}
function carry(rig:T.Group,w:number,h:number){
 const {t,rx,ry}=lab,u=Math.min(w,h),out=ramp(t,14.1,21.5),drop=ramp(t,12.685,15.05)
 const q=Math.min(1,t/12.685),settle=1-ramp(t,9.84,12.685)
 const sign=target.position.x<0?-1:1
 const x=target.position.x,y=target.position.y
 const extent=w*.5-x*sign+.14*u
 target.position.x+=sign*(extent*(1-q)**2+.008*u*Math.sin(t*1.06)*settle)
 target.position.y+=u*(.038*Math.sin(t*.62)+.008*Math.sin(t*1.16))*settle
 const k=scale()*u*.37*(.063-.012*out)
 rig.scale.setScalar(k)
 const pitch=(.042*Math.sin(.87*t)*settle-.18*Math.sin(Math.PI*drop)+.29*Math.sin(out*Math.PI))*sign
 rig.rotation.set(.29+.045*Math.sin(.87*t)+rx,(sign===1?-Math.PI:0)+sign*(.347+.075*Math.sin(t*.55)+out*.55)+ry,pitch,'ZXY')
 // The shell crown and the lower pole coincide in the turtle's local frame.
 const seat=new T.Vector3(.047*settle*Math.sin(t*.96)*k,.706*k+target.scale.x,0).applyQuaternion(rig.quaternion)
 rig.position.copy(target.position).sub(seat)
 rig.position.x-=sign*(u*.031*drop+(w*.57+sign*x+.16*u)*out)
 rig.position.y+=u*(-.086*drop+.036*Math.sin(out*Math.PI))
 if(lab.system&&y>0)rig.position.y+=u*.22*(ramp(t,14,16.94)-ramp(t,18.7,21.4))
 rig.position.z-=u*.14*out
 pose(rig,t)
}
function SetUp(){
 const invalidate=useThree(s=>s.invalidate)
 useEffect(()=>{
   const wake=()=>invalidate()
   const triggers=['click','input','keydown','pointermove','change','dblclick']
   for(const event of triggers)window.addEventListener(event,wake)
   return ()=>{for(const event of triggers)window.removeEventListener(event,wake)}
 },[invalidate])
 const rig=useMemo(sculpt,[]),breakup=useMemo(fracture,[]),gun=useMemo(weapon,[])
 const gate=useMemo(()=>portal(lab.night),[])
 const hull=useRef<T.Group>(null),path=useRef<{key:string,route:Route|null}>({key:'',route:null})
 useFrame(({camera,size},dt)=>{
   tick(dt)
   if(lab.playing)invalidate()
   const {width:w,height:h}=size,u=Math.min(w,h),{t,ship,fresh,system,solar,inspect,avoid}=lab
   const cam=camera as T.PerspectiveCamera
   const distance=h*1.4
   cam.near=distance*.24;cam.far=distance*3;cam.position.z=distance;cam.fov=2*Math.atan(1/2.8)*180/Math.PI
   events.attack=ship?4:-1;events.countdown.current=8-t
   age.current.age=ship||solar?passDuration:t
   const key=[w,h,avoid,system].join('/')
   if(ship&&fresh&&path.current.key!==key)path.current={key,route:plan(w,h,system,avoid?.43:0)}
   const route=path.current.route
   lab.blocked=ship&&fresh&&!route
   const hit=ship&&!avoid&&!lab.blocked
   const x=(ship?(fresh?-.215:.215):.145)*u,y=(ship?(fresh?-.018:.012):0)*u
   const escape=avoid?.43*ramp(t,3,6.8):0
   groups.current.forEach((m,i)=>{
     m.visible=!solar&&(system||i===4)
     if(!m.visible)return
     const p=body(i,t,w,h,0,escape)
     m.scale.setScalar(system?Math.max(6,u*diameters[i]/200):.0255*u)
     if(system)m.position.set(p.x*u*(1-p.z),p.y*u*(1-p.z),p.z*distance)
     else m.position.set(x,y,0)
   })
   if(hit&&t>=(fresh?6.86:8))target.visible=false
   if(!ship&&!solar){
     if(fresh)carry(rig,w,h)
     else {
       const a=towPath(t/passDuration,x,y,w,u,-1)
       target.position.set(a.x,a.y,0)
     }
   }
   rotations[4].angle=!ship&&fresh?Math.min(t,12.685)*.12:0
   focus.set(0,0)
   let zoom=1
   if(inspect){
     if(solar)zoom=1.48
     else if(!ship){
       zoom=fresh?5.15:3.5
       if(fresh){
         const lock=ramp(t,12.68,14.4),k=1/(1-rig.position.z/distance)
         focus.set(rig.position.x*k,rig.position.y*k+.022*u*(1-lock))
       }else focus.set(target.position.x-.054*u,target.position.y+.032*u)
     }else if(fresh&&route){
       const cut=ramp(t,5.95,7.65),a=at(route,-.077*(1-ramp(t,1.06,2.35)))
       focus.set(T.MathUtils.lerp(a.x,route.goal.x,cut)*u,T.MathUtils.lerp(a.y,route.goal.y,cut)*u)
       zoom=5.6-1.22*(1-ramp(t,1.58,2.64))-3*ramp(t,8,11)-4.12*Math.sin(Math.PI*cut)
     }else{zoom=1.55;focus.set(x*.7,h*.155)}
   }
   cam.setViewOffset(w,h,(w-w/zoom)*.5+focus.x,(h-h/zoom)*.5-focus.y,w/zoom,h/zoom)
   const c=layer('#sky',w,h,zoom)
   layer('#ink',w,h,zoom)
   c.translate(w/2,h/2);c.lineWidth=.78/zoom
   c.strokeStyle=lab.night.value?'#303136':'#e4e4e2'
   if(system){
     for(let j=0;j<7;j++){
       c.beginPath()
       for(let i=0;i<=180;i++){
         const p=body(j,0,w,h,Math.PI*i/90)
         c.lineTo(p.x*u,-p.y*u)
       }
       c.stroke()
     }
   }else if(!solar&&!inspect){
     for(const d of [.43,.63,.84]){
       c.beginPath();c.ellipse(x-u*.63,-y,u*d,u*d*.535,0,0,Math.PI*2);c.stroke()
     }
   }
   rig.visible=!ship&&!solar&&fresh
   gate.visible=gun.root.visible=hull.current!.visible=breakup.root.visible=false
   beam.power.value=0
   if(ship&&fresh&&route){
     cruiser(hull.current!,gate,route,w,h,scale(),t,lab.night.value,lab.rx,lab.ry)
     gun.root.visible=true
     const goal=target.position.clone()
     if(avoid)goal.set(route.goal.x*u,route.goal.y*u,0)
     gun.fire(hull.current!,goal,u,t,avoid)
     // Debris inherits the incident direction once. Later motion of the
     // gun, including its departure, cannot steer the debris plume.
     const origin=at(route,motion(6.94))
     const k=1-.12*u/distance
     const axis=goal.clone().sub(new T.Vector3(origin.x*u*k,origin.y*u*k,.12*u)).normalize()
     const globe=target.getObjectByName('planet-surface') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
     if(hit&&globe)breakup.update(t,globe,axis)
   }
 },-2)
 return <>
 {groups.current.map((g,i)=><primitive key={i} object={g}><Planet index={i} moving={false} detail={false} rotation={rotations[i]} speed={0} beam={beam} night={lab.night}/></primitive>)}
 <Flights overview events={events} groups={groups} age={age} beam={beam} night={lab.night}/>
 <primitive object={rig}/><primitive object={breakup.root}/><primitive object={gun.root}/>
 <primitive object={gate}/>
 <group ref={hull}><Hull/></group>
 <hemisphereLight args={[0xf0f6ff,0x564c42,1.7]}/><directionalLight position={[-2,4,3]} intensity={3}/>
 </>
}
createRoot(document.querySelector('#world')!).render(<Canvas frameloop="demand" dpr={[1.5,2]} gl={{antialias:true,alpha:true,localClippingEnabled:true}} camera={{near:.1,far:30000}}>
 <Suspense fallback={null}><SetUp/></Suspense>
 <Suspense fallback={null}><Solar/></Suspense>
</Canvas>)
