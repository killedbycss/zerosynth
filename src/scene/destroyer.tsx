import * as T from 'three'
import {ramp} from '../motion'
import {at,motion,type Route} from './routes'

import {models,metalVertex,metalFragment} from '../metal'
import {volume} from '../space/effects'
import {apertureGLSL,portalUniforms,positionPortal} from './portal'

// Project the cut in camera space. The keel and the mast meet the same
// edge as the flight deck, including in the off-axis inspection camera.

const power={value:0}
const finish=new T.ShaderMaterial({
 defines:{CRUISER:1},side:T.DoubleSide,
 uniforms:{grain:{value:volume},charge:power,night:{value:0},bend:{value:0},
   ...portalUniforms},
 vertexShader:'varying vec3 view;\n'+metalVertex.replace('vec3 p=position;', 'vec3 p=position; p.z+=min(0.,p.z)*.29*smoothstep(-.2,1.58,p.x);').replace('eye=-pos.xyz;', 'eye=-pos.xyz;view=pos.xyz;'),
 fragmentShader:`
   varying vec3 view;
   ${apertureGLSL}
 `+metalFragment.replace('void main(){',`void main(){
   vec2 screen=view.xy/(-view.z)*gateShape.w-gateCenter;
   float h=dot(screen,vec2(-gateAxis.y,gateAxis.x));
   float gap=dot(screen,gateAxis)-lip(h);
   float tunnel=gateShape.x*gateShape.z*1.14*sqrt(max(0.,1.-pow(min(1.,abs(h/gateShape.y)),2.)));
   if(gap < -tunnel) discard;
   float emerge=smoothstep(-max(tunnel,.00001),.00012,gap);`).replace('col=1.-exp(-col*1.21);',`
   float upper=smoothstep(-.045,.055,local.z);
   float grainLight=hash(floor(vec2(local.x,local.y+local.z)*vec2(193.,327.)));
   float bridge=step(.09,local.z);
   if(coat.w>=0.){
     float gray=dot(col,vec3(.29,.61,.1));
     float fill=mix(.022,.115,upper)*(.7+.6*tex);
     col=vec3(gray*.73+fill)*vec3(.95,.97,1.);
     col*=1.+.22*(grainLight-.5)*(1.-smoothstep(.004,.023,footprint));
     if(local.z<-.1){
       vec2 grid=fract(local.xz*vec2(12.,18.));
       float seam=smoothstep(.88,.99,max(grid.x,grid.y));
       col*=1.+(.38*(grainLight-.5)-.38*seam)*(1.-smoothstep(.006,.026,footprint));
     }
     col+=vec3(.11)*bridge*max(0.,n.y);
     float gallery=exp(-abs(local.z-.009)*128.)*smoothstep(.12,1.3,local.x+1.6);
     col+=vec3(.75,.85,1.)*gallery*smoothstep(.57,.77,grainLight);
     col+=vec3(1.,.26,.04)*charge*exp(-length(local-vec3(1.75,0.,0.))*6.)*1.7;
   }
   float light=(.77+.23*sin(108.*h+gateTime*6.))*gateShape.z;
   // The unlit part of the hull is visible inside the mouth before its
   // panels catch the moving light. Fade to the same blue-black as the cavity.
   col=mix(vec3(.002,.003,.006),col,emerge*emerge);
   col+=vec3(1.,.62,.31)*light*(2.26*exp(-abs(gap)*635.)+.32*exp(-abs(gap)*131.))*emerge;
   col+=vec3(.33,.67,1.)*light*.3*exp(-abs(gap)*41.)*transit*emerge;
   col=1.-exp(-col*1.21);`)
})
export function Hull(){
 return <mesh geometry={models().ship} material={finish} dispose={null}/>
}
const tau=Math.PI*2
const yAxis=new T.Vector3(0,1,0)
export function weapon(){
 const root=new T.Group(),tip=new T.Vector3(),direction=new T.Vector3()
 const beams=[0xad320e,0xff831d,0xfff9cd].map((color,i)=>{
   const m=new T.Mesh(new T.CylinderGeometry(.49,1,1,16),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false}))
   m.renderOrder=30+i;root.add(m);return m
 })
 const flashes=[0,1,2].map(()=>{
   const m=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
     transparent:true,depthWrite:false,uniforms:{peak:{value:0}},
     vertexShader:`varying vec2 p; void main(){p=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 p;uniform float peak;
     void main(){float r=length(p);float k=exp(-r*5.)+.41*exp(-abs(p.y)*76.-abs(p.x)*4.);
     vec3 col=mix(vec3(.93,.21,.014),vec3(1.,.97,.71),smoothstep(.36,.86,k));
     gl_FragColor=vec4(col,peak*min(1.,2.*k)*(1.-smoothstep(.75,1.,r)));}`}))
   m.renderOrder=34;root.add(m);return m
 })
 function fire(hull:T.Object3D,goal:T.Vector3,u:number,t:number,miss:boolean){
   hull.localToWorld(tip.set(1.756,0,.006))
   direction.subVectors(goal,tip).normalize()
   const rise=ramp(t,6.84,6.94),fall=ramp(t,7.022,7.18)
   const length=(tip.distanceTo(goal)+(miss?.06:ramp(t,6.95,7.08)*.059)*u)*rise
   beams.forEach((m,i)=>{
     m.visible=rise>0&&fall<1
     if(!m.visible)return
     m.position.copy(tip).addScaledVector(direction,length*.5)
     m.quaternion.setFromUnitVectors(yAxis,direction)
     const width=[.00166,.00114,.00054][i]*Math.max(595,u)
     m.scale.set(width,length,width)
     m.material.opacity=[.55,.92,1][i]*(1-fall)
   })
   flashes.forEach((m,i)=>{
     const strength=i===0?(.09*ramp(t,5.57,6.8)+.78*rise)*(1-fall):miss?0:ramp(t,6.91+i*.038,6.98+i*.038)*(1-ramp(t,7.15,7.61))
     m.visible=strength>0
     if(!m.visible)return
     m.material.uniforms.peak.value=strength
     if(!i)m.position.copy(tip)
     else m.position.copy(goal).addScaledVector(direction,(i===1?-1:1)*u*.025)
     m.position.z+=.012*u;m.scale.setScalar((i?.076:.058)*u*(.41+.59*strength))
     m.rotation.z=Math.atan2(direction.y,direction.x)
   })
   return direction
 }
 return {root,fire}
}
export function destroyer(hull:T.Object3D,portal:T.Object3D,route:Route,w:number,h:number,size:number,t:number,night:number,rx=0,ry=0){
 const u=Math.min(w,h)
 finish.uniforms.night.value=night


 const aim=ramp(t,1.2,4.94)
 const p=at(route,motion(t))
 const k=1-.12*u/(1.4*h),angle=route.angle
 hull.visible=t<9.28
 hull.position.set(p.x*u*k,p.y*u*k,u*.12)
 hull.scale.setScalar(.021*u*size)
 const turn=.24*(1-aim)-.041*Math.sin(aim*tau)
 const side=Math.cos(angle)>=0?-1:1
 const bank=1.36-.32*(1-ramp(t,.74,2.95))+.054*Math.sin(t*1.48)*(1-aim)
 hull.rotation.set(side*bank+rx,ry+.11*(1-aim),angle+turn,'ZXY')
 power.value=ramp(t,4.84,6.57)*(1-ramp(t,6.87,7.31))
 positionPortal(portal,route,t,u,h,size)
}
