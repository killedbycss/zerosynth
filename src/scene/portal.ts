import * as T from 'three'
import {ramp} from '../motion'
import {volume} from '../space/effects'
import {at,motion,type Route} from './routes'

const axis=new T.Vector2(),center=new T.Vector2()
const shape=new T.Vector4()
const clock={value:0}, crossing={value:0}, pulse={value:0}
export const portalUniforms={
 gateAxis:{value:axis}, gateCenter:{value:center}, gateShape:{value:shape},
 transit:crossing,gateTime:clock,gatePulse:pulse
}

// Dimensions are fractions of the viewport's short side. One implicit
// aperture controls the visible rim, hull cut and reflection on the alloy.
export const apertureGLSL=`
 uniform vec4 gateShape; // half width, height, visible amount, camera scale
 uniform vec2 gateAxis,gateCenter;
 uniform float transit,gateTime,gatePulse;
 float shear(float y){
   return gateShape.x*(.12*y*y-.09+.022*sin(4.*y+3.*gateTime)*transit);
 }
 float lip(float h){
   float y=clamp(h/gateShape.y,-1.,1.);
   return shear(y)+gateShape.x*sqrt(max(0.,1.-y*y));
 }
`
const vertex=`
 varying vec2 coord;
 void main(){
   coord=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragment=apertureGLSL+`
 varying vec2 coord;
 uniform highp sampler3D field;
 uniform float night;
 float cloud(vec3 p){return texture(field,p).r;}
 float sparkle(vec2 p,float seed){
   vec2 grid=p;
   vec2 cell=floor(grid);
   vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973)+seed);
   h+=dot(h,h.yzx+33.33);
   h=fract((h.xxy+h.yzz)*h.zyx);
   vec2 d=fract(grid)-.16-.68*h.xy;
   float aa=max(.043,.39*length(fwidth(grid)));
   return smoothstep(.72,1.,h.z)*exp(-dot(d,d)/(aa*aa))*min(1.,.095/aa);
 }
 void main(){
   vec2 s=gateShape.xy;
   vec2 p=coord;
   p.x-=shear(clamp(p.y/s.y,-1.,1.));
   vec2 q=p/s;
   float r=length(q);
   vec2 n=q/max(.0001,r);
   float time=gateTime;
   // Approximate normal distance in screen units, so the narrow end of the
   // aperture doesn't get a much thicker line than its broad side.
   float dist=(r-1.)/max(1.,length(n/s));
   float aa=clamp(.65*length(fwidth(coord)),.00009,.00165);
   float inside=1.-smoothstep(-aa,aa,dist);
   float a=atan(q.y,q.x);
   float flow=a-.97*time;
   vec2 dir=vec2(cos(flow),sin(flow));
   vec3 uv=vec3(dir*.09,r*.12-time*.024);
   float low=cloud(uv);
   float fine=cloud(uv*3.1+low*.047);
   float mist=cloud(vec3(dir*.63+fine*.041,r*.31-.53*time));
   float warp=.56*low+.27*fine+.17*mist;
   float w=gateShape.z;
   float side=.5+.5*n.x;
   float glint=pow(max(0.,cos(flow*2.+.9)),6.);
   float hot=.19+.58*glint+.72*warp*warp+.34*transit*side;
   // Light from the far side is drawn into a receding field of points.
   vec2 deep=q*(1.+.21*r*r);
   deep.x*=.4;
   float stars=sparkle(12.*deep+vec2(.81*time,0.),.37)
              +.58*sparkle(23.*deep-vec2(.42*time,0.),.78);
   vec3 core=mix(vec3(.016,.022,.038),vec3(.115,.155,.20),warp*r);
   core+=vec3(.69,.81,1.)*stars;
   float bend=dist+.00064*(warp-.5);
   float thread=max(.00021,aa*.69);
   float line=exp(-abs(bend)/thread);
   float band=exp(-abs(bend)/.00192)*(.28+.93*warp);
   float air=exp(-abs(dist)/.0051);
   float ripple=sin(2230.*dist+warp*5.-3.2*time);
   float silk=pow(max(0.,ripple),6.)*smoothstep(.2,.52,warp)*exp(-abs(dist)/.0038);
   vec3 ice=vec3(.37,.68,1.);
   vec3 gold=vec3(1.,.51,.19);
   vec3 flame=mix(ice,gold,smoothstep(.27,.73,side+.12*n.y));
   vec3 inner=core+flame*hot*(.42*air+.78*band+.56*silk)+vec3(1.,.95,.83)*line*1.63;
   float wisps=air*smoothstep(.16,.76,warp)*(.25+.75*mist);
   float strength=clamp((.55*band+.45*silk+.57*wisps)*hot,0.,1.);
   vec3 outer=mix(flame*vec3(.64,.64,.71),flame,night);
   outer=mix(outer,vec3(1.,.98,.9),line);
   float halo=strength+line*(1.-strength);
   float alpha=inside+halo*(1.-inside);
   vec3 col=(inner*inside+outer*halo*(1.-inside))/max(.0001,alpha);
   float vignette=1.-smoothstep(.061,.079,length(coord));
   alpha*=w*vignette;
   // The final pinch leaves only a brief, restrained afterimage.
   vec2 k=coord/vec2(.003,.012);
   float residual=gatePulse*exp(-length(k)*1.8);
   float total=alpha+residual*(1.-alpha);
   if(total<.001)discard;
   gl_FragColor=vec4((col*alpha+vec3(.81,.53,.27)*residual*(1.-alpha))/total,total);
 }`

export function portal(night:{value:number}){
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:fragment,
   uniforms:{...portalUniforms,night,field:{value:volume}}
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(.16,.16),material)
 mesh.renderOrder=12
 return mesh
}

export function positionPortal(mesh:T.Object3D,route:Route,t:number,u:number,h:number,size:number){
 const exit=t>7.7,offset=exit?.079:-.077
 const gate=at(route,offset),angle=route.angle+(exit?Math.PI:0)
 const open=exit?ramp(t,7.76,8.29):ramp(t,.025,.62)
 const close=exit?ramp(t,9,9.54):ramp(t,1.66,2.18)
 const span=open*(1-close)
 const spread=exit?ramp(t,7.91,8.35)-ramp(t,8.98,9.39):ramp(t,.24,.81)-ramp(t,1.63,2.04)
 const focus=exit?9.39:2.04
 pulse.value=.76*Math.exp(-((t-focus)**2)/.004)
 clock.value=t
 crossing.value=Math.exp(-((motion(t)-offset)**2)/.00108)
 const magnification=.65+.35*size
 const width=(.00046+.0126*spread+.0019*crossing.value)*magnification
 const height=.052*magnification*span*(1+.061*Math.sin(Math.PI*open))
 shape.set(width,Math.max(.00021,height),ramp(span,0,.24),1.4*h/u)
 axis.set(Math.cos(angle),Math.sin(angle))
 center.set(gate.x,gate.y)
 mesh.visible=span>.0001||pulse.value>.001
 // Set the aperture behind the entire swept hull, correcting perspective
 // so its projected edge and the hull's cut agree at every zoom.
 mesh.position.set(gate.x*u,gate.y*u,0)
 mesh.rotation.z=angle
 mesh.scale.setScalar(u)
}
