import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useMemo,useRef} from 'react'
import * as T from 'three'
import type {Manifest} from '../artifacts'
import type {initialSettings} from '../orbit'
import {attackDuration,bypassSun,passDuration,ramp,turtlePath} from '../motion'
import {at,livePlan,distance,motion,type Route} from './routes'
import {steer} from './swim'
import {sculpt,pose} from './tortoise'
import {cruiser,Hull,weapon} from './cruiser'
import {portal} from './portal'
import {fracture} from './rupture'

type Delivery={key:number,age:number,side:number}
type Props={
  groups:React.RefObject<(T.Group|null)[]>
  buttons:React.RefObject<(HTMLButtonElement|null)[]>
  orbit:React.RefObject<{theta:number[],progress:number}>
  age:React.RefObject<Delivery>
  events:Manifest
  settings:ReturnType<typeof initialSettings>
  phase:number
  overview:boolean
  night:{value:number}
}
const seat=new T.Vector3()

function swim(release:T.Vector3,rig:T.Group,d:Delivery,target:T.Group|null,w:number,u:number){
 const t=d.age,sign=d.side||-1,out=Math.max(0,(t-13)/(passDuration-13)),drop=ramp(t,12.685,15.05)
 const settle=1-ramp(t,9.84,12.685)
 const k=1.36*u*.37*(.063-.012*out)
 rig.scale.setScalar(k)
 const travel=out*out*(1.6-.6*out)
 const pitch=(.042*Math.sin(.87*t)*settle-.24*Math.sin(Math.PI*drop)+.095*Math.sin(out*Math.PI))*sign
 rig.rotation.set(.29+.045*Math.sin(.87*t),(sign===1?-Math.PI:0)+sign*(.347+.075*Math.sin(t*.55)+out*.19),pitch,'ZXY')
 if(target){
   seat.set(.047*settle*Math.sin(t*.96)*k,.706*k+target.scale.x,0).applyQuaternion(rig.quaternion)
   if(t<=12.685||!release.lengthSq())release.copy(target.position)
   rig.position.copy(release).sub(seat)
   rig.position.x-=sign*(u*.022*drop+(w*.59+sign*release.x+.16*u)*travel)
   rig.position.y+=u*(-.084*drop+.026*Math.sin(out*Math.PI)+.007*drop*Math.sin(t*1.65))
   rig.position.z-=u*.24*travel
 }else{
   const p=turtlePath(t/passDuration,0,.21*u,w,u)
   rig.position.set(p.x,p.y,0)
 }
 const p=rig.position
 p.y=T.MathUtils.lerp(p.y,bypassSun(p.x,p.y,u,target&&release.y<.11*u?-1:1),target?drop:1)
 pose(rig,t+out*3.1)
}

// Recheck the projected silhouettes after user changes to the orbit or gravity.
function obstructed(route:Route,t:number,groups:Props['groups']['current'],index:number,miss:boolean,u:number,h:number,goal:T.Vector3){
 const p=at(route,motion(t)),gate=at(route,t<2.2?-.077:.079)
 const scale=1/(u*(1-goal.z/(1.4*h)))
 const end={x:goal.x*scale+.06*Math.cos(route.angle),y:goal.y*scale+.06*Math.sin(route.angle)}
 for(let i=0;i<groups.length;i++){
   const g=groups[i]
   if(!g?.visible)continue
   const f=1/(u*(1-g.position.z/(1.4*h)))
   const b={x:g.position.x*f,y:g.position.y*f}
   const r=g.scale.x*f*(i===5?2.17:i===7?1.08:1)
   if(Math.hypot(p.x-b.x,p.y-b.y)<r+.064)return true
   if((t<2.2||t>7.7)&&Math.hypot(gate.x-b.x,gate.y-b.y)<r+.079)return true
   if(t>=6.84&&t<7.18&&(i!==index||miss)&&distance(p,end,b)<r+.004)return true
 }
 return false
}

type Surface=T.Mesh<T.BufferGeometry,T.ShaderMaterial>
export function Flights({buttons,groups,orbit,age,events,settings,phase,overview,night}:Props){
 const gl=useThree(s=>s.gl),camera=useThree(s=>s.camera),scene=useThree(s=>s.scene)
 const fx=useRef<T.Group>(null),hull=useRef<T.Group>(null)
 const rig=useMemo(sculpt,[]),gun=useMemo(weapon,[]),gate=useMemo(()=>portal(night),[night]),debris=useMemo(fracture,[])
 const flight=useMemo(()=>({index:-1,t:Infinity,impact:0,route:null as Route|null,miss:false,
   prior:null as {x:number,y:number}|null,delivery:0,release:new T.Vector3(),goal:new T.Vector3(),axis:new T.Vector3(),surface:null as Surface|null}),[])
 useEffect(()=>{
   const timer=setTimeout(()=>{if(fx.current)void gl.compileAsync(fx.current,camera,scene)},250)
   return ()=>clearTimeout(timer)
 },[gl,camera,scene])
 useFrame(({size:{width:w,height:h}},dt)=>{
   const u=Math.min(w,h),d=age.current,f=flight
   const visible=overview&&orbit.current.progress===1
   rig.visible=visible&&d.age<passDuration
   if(d.key!==f.delivery){f.delivery=d.key;f.release.set(0,0,0);f.prior=null}
   if(rig.visible){
     const cargo=groups.current[d.key%10]??null,eye=h*1.4
     swim(f.release,rig,d,cargo,w,u)
     const p=rig.position,k=u*(1-p.z/eye)
     const obstacles=[]
     for(const [i,g] of groups.current.entries()){
       if(!g?.visible||(g===cargo&&d.age<13.3))continue
       const m=1/(u*(1-g.position.z/eye))
       obstacles.push({x:g.position.x*m,y:g.position.y*m,r:g.scale.x*m*(i===5?2.17:i===7?1.12:1)})
     }
     const load=cargo&&d.age<12.685?cargo.scale.x/u:0
     const goal={x:p.x/k,y:p.y/k}
     const free=steer(goal,f.prior,obstacles,dt,load)
     f.prior=free
     p.x=free.x*k;p.y=free.y*k
     if(cargo&&load){
       // Leave the orbit tangent uninterrupted as the planet floats free.
       const attach=1-ramp(d.age,10.6,12.685)
       cargo.position.x+=(free.x-goal.x)*k*attach
       cargo.position.y+=(free.y-goal.y)*k*attach
       const button=buttons.current[d.key%10],perspective=eye/(eye-cargo.position.z)
       if(button)button.style.transform='translate(-50%, -50%) translate('+(cargo.position.x*perspective).toFixed(2)+'px,'+(-cargo.position.y*perspective).toFixed(2)+'px)'
     }
   }else f.prior=null
   gate.visible=hull.current!.visible=gun.root.visible=debris.root.visible=false
   if(events.attack>=0){
     const clock=attackDuration-events.countdown.current
     if(clock<0)return
     if(f.index!==events.attack||clock<f.t-.2){
       f.index=events.attack;f.impact=events.impact;f.t=clock;f.surface=null
       f.route=livePlan(w,h,settings,orbit.current.theta,phase,events.gravity,f.index,clock)
       events.blocked.current=!f.route
     }
     f.t=clock
     f.miss=events.safe
   }else{
     if(f.index<0)return
     f.t=Math.max(8,f.t+Math.min(.12,dt))
     f.miss=f.impact===events.impact
     if(f.t>=13){f.index=-1;f.route=null;return}
   }
   const {route,t,index}=f,target=groups.current[index]
   if(!route||!target||!visible)return
   if(events.attack>=0){
     if(f.miss)f.goal.set(route.goal.x*u,route.goal.y*u,0)
     else f.goal.copy(target.position)
   }
   if(t<9.55){
     if(obstructed(route,t,groups.current,index,f.miss,u,h,f.goal)){
       if(events.attack>=0){events.blocked.current=true;f.route=null;return}
     }else{
       cruiser(hull.current!,gate,route,w,h,1.15,t,night.value)
       if(t>5.56&&t<7.62){
         gun.root.visible=true
         const axis=gun.fire(hull.current!,f.goal,u,t,f.miss)
         if(t<=6.97||!f.surface)f.axis.copy(axis)
       }
     }
   }
   if(t<6.86||f.miss)return
   // Freeze the last world transform at impact. Restoring the planet while
   // debris is still airborne must not drag the debris onto the shell.
   if(events.attack>=0){
     const globe=target.getObjectByName('planet-surface') as Surface|undefined
     if(!globe)return
     globe.updateWorldMatrix(true,false)
     if(!f.surface){f.surface=globe.clone();f.surface.matrixAutoUpdate=false}
     f.surface.matrix.copy(globe.matrixWorld)
     target.visible=false
   }
   if(f.surface)debris.update(t,f.surface,f.axis)
 },-1)
 return <group ref={fx}>
   <primitive object={rig}/><primitive object={gate}/><primitive object={gun.root}/><primitive object={debris.root}/>
   <group ref={hull}><Hull/></group>
   <hemisphereLight args={[0xf0f6ff,0x564c42,1.7]}/><directionalLight position={[-2,4,3]} intensity={3}/>
 </group>
}
