import {advanceOrbit,type initialSettings,orbitGeometry,orbitRadius,diameters,orbitDepth} from '../orbit.ts'
import {ramp} from '../motion.ts'

export type Point={x:number,y:number}
type Body=Point & {r:number,z:number}
export const speeds=[-.042,.053,.039,-.019,0,.013,-.017]
const angles=[2.85,.78,4.38,2.12,5.52,3.56,2.65]
export function body(i:number,t:number,w:number,h:number,offset=0,escape=0):Body{
 if(i===7)return {x:0,y:0,r:.099,z:0}
 const a=angles[i]+speeds[i]*t+offset+(i===4?escape:0)
 return projected(i,a,2,w,h)
}
function projected(i:number,a:number,phase:number,w:number,h:number):Body{
 const u=Math.min(w,h),{major,minor,tilt}=orbitGeometry(w,h)
 const d=orbitRadius(i,phase),b=d*Math.sin(a)
 const x=Math.cos(a)*d*major/u,y=b*minor/u,z=b*Math.min(orbitDepth,Math.sqrt(major**2-minor**2)/(1.4*h))
 return {x:(w<h?y+x*tilt:x-y*tilt)/(1-z),y:-(w<h?x-y*tilt:y+x*tilt)/(1-z),z,
   r:Math.max(6/u,diameters[i]/200)*(i===5?2.17:1)/(1-z)}
}
export function distance(a:Point,b:Point,p:Point){
 const dx=b.x-a.x,dy=b.y-a.y
 const f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/Math.max(.0000001,dx*dx+dy*dy)))
 const x=p.x-a.x-dx*f,y=p.y-a.y-dy*f
 return Math.sqrt(x*x+y*y)
}
export type Route={goal:Point,angle:number,length:number}
export function at(route:Route,s:number){
 const {goal,angle,length}=route
 return {x:goal.x+(s-length)*Math.cos(angle),y:goal.y+(s-length)*Math.sin(angle)}
}
export function motion(t:number){
 return -.138*(1-ramp(t,.43,1.90))-.018*(1-ramp(t,1.2,4.94))
 -.009*(ramp(t,6.86,6.97)-ramp(t,6.97,7.8))+.152*ramp(t,8.13,9.28)
}
export function plan(w:number,h:number,system:boolean,escape=0,offset=0){
 const goal=system?body(4,0,w,h,offset):{x:-.215,y:-.018}
 if(!system)return {goal,angle:Math.PI+.184,length:.392}
 // 0.125 s sampling. Additional clearance for the faster evasion arc.
 // Enclose each intervening arc with a padded disc, then check capsule sweeps.
 const field=Array.from({length:79},(_,j)=>Array.from({length:8},(_,i)=>body(i,j/8,w,h,offset,escape*ramp(j/8,3,6.8))))
 return search(w,h,goal,field,4,escape,false)
}

export function livePlan(w:number,h:number,settings:ReturnType<typeof initialSettings>,theta:number[],phase:number,gravity:number,target:number,elapsed=0){
 const speed=settings.map(s=>advanceOrbit(0,.1,s.orbit,phase,gravity)*10)
 const predict=(i:number,t:number)=>projected(i,theta[i]+speed[i]*(t-elapsed),phase,w,h)
 const goal=predict(target,6.94)
 const stationary=speed.every(v=>v===0)
 const field=Array.from({length:stationary?1:79},(_,j)=>{
   const row=settings.map((s,i)=>{
     const b=predict(i,j/8)
     // Enclose the arc between samples and reserve space for hover magnification.
     b.r=s.present?1.14*b.r+Math.abs(speed[i])*orbitRadius(i,phase)*.075:-1
     return b
   })
   row.push({x:0,y:0,r:gravity===1?.092:.117,z:0})
   return row
 })
 return search(w,h,goal,field,target,0,true)
}
function search(w:number,h:number,goal:Point,field:Body[][],target:number,escape:number,live:boolean){
 const u=Math.min(w,h)
 let best:Route|null=null,score=-Infinity
 const samples=field.map((_,j)=>motion(j/8)).concat(motion(field.length/8))
 for(const length of (live?[.392,.46,.34,.30,.276,.53,.62,.73,.86,1.01,1.2,1.4]:[.392,.34,.30,.276]))for(let i=0;i<80;i++){
   const angle=i*Math.PI/40,route={goal,length,angle}
   const start=at(route,-.156),end=at(route,.152)
   if([start,end].some(p=>Math.abs(p.x)>w/u*(live?.49:.47)-.061||Math.abs(p.y)>h/u*(live?.48:.38)-.062))continue
   const entry=at(route,-.077),exit=at(route,.079)
   let margin=1
   // A stationary system needs just one swept segment for the whole jump.
   if(field.length===1){
     for(const [k,b] of field[0].entries()){
       if(b.r<0)continue
       margin=Math.min(margin,distance(start,end,b)-b.r-.067,Math.hypot(b.x-entry.x,b.y-entry.y)-b.r-.081,Math.hypot(b.x-exit.x,b.y-exit.y)-b.r-.081)
       if(k!==target)margin=Math.min(margin,distance(start,at(route,length+.065),b)-b.r-.005)
       if(margin<=0)break
     }
   }else for(let j=0;j<field.length&&margin>0;j++){
     const t=j/8,p=at(route,samples[j]),q=at(route,samples[j+1])
     for(let k=0;k<field[j].length;k++){
       const b=field[j][k]
       if(b.r<0)continue
       let clear=distance(p,q,b)-b.r-(live?.065:.076)-(escape&&k===target?.011:0)
       if(t<2.2)clear=Math.min(clear,Math.hypot(b.x-entry.x,b.y-entry.y)-b.r-(live?.08:.096))
       if(t>(live?7.64:7.5))clear=Math.min(clear,Math.hypot(b.x-exit.x,b.y-exit.y)-b.r-(live?.08:.096))
       if((k!==target||escape)&&t>=(live?6.75:6.625)&&t<7.25)clear=Math.min(clear,distance(p,at(route,length+.071),b)-b.r-(live?.005:.021))
       margin=Math.min(margin,clear)
       if(margin<=0)break
     }
   }
   const rank=margin+.16*length+.035*Math.abs(Math.cos(angle))-.025*Math.abs(Math.sin(angle*2)-.65)
   if(live&&margin>.014&&rank>.08)return route
   if(margin>0&&rank>score){best=route;score=rank}
 }
 return best
}
