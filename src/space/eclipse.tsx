import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {volume} from './effects'
import {critical,maxImpact,traceRays} from './rays'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const width=1536,height=384
let lookup:T.DataTexture
function geodesics(){
  if(!lookup){
    const data=Uint16Array.from(traceRays(width,height),v=>T.DataUtils.toHalfFloat(v))
    lookup=new T.DataTexture(data,width,height,T.RedFormat,T.HalfFloatType)
    lookup.minFilter=lookup.magFilter=T.LinearFilter
    lookup.needsUpdate=true
  }
  return lookup
}

const vertex=/* glsl */`
 varying vec2 point;
 void main(){
   point=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const lens=/* glsl */`
 varying vec2 point;
 uniform highp sampler3D gas;
 uniform sampler2D rays;
 uniform float time,collapse,inclination,icon,night;
 const float PI=3.14159265;
 const float critical=${critical};
 float density(vec3 p){return texture(gas,p).r;}
 float ray(float impact,float angle){
   vec2 uv=vec2(impact/${maxImpact.toFixed(1)},angle/(2.*PI));
   vec2 texel=1./vec2(textureSize(rays,0));
   return texture2D(rays,uv*(1.-texel)+.5*texel).r;
 }
 // A shearing flow in physical disc coordinates. Sample the azimuth on a
 // circle so the gas is continuous across the atan branch cut.
 float matter(float radius,float a){
   vec2 flow=vec2(cos(a),sin(a));
   float w=density(vec3(flow*.063,radius*.046-time*.011));
   float z=radius+.13*(w-.5);
   float l=density(vec3(flow*.11,z*.19-time*.024));
   float m=density(vec3(flow*.22,z*.53+.057*l-time*.046));
   float f=density(vec3(flow*.46,z*1.51+.072*m));
   return .29*w+.32*l+.25*m+.14*f;
 }
 vec3 spectrum(float heat){
   vec3 low=vec3(1.,.079,.012);
   vec3 mid=vec3(1.,.265,.046);
   vec3 high=vec3(1.,.708,.393);
   return mix(mix(low,mid,smoothstep(.045,.51,heat)),high,smoothstep(.3,1.47,heat));
 }
 vec3 flux(float b,float phi,float dx,float side,float outer){
   float u=ray(b,phi);
   float r=1./max(u,.0001);
   if(r<2.15||r>outer)return vec3(0.);
   float x=sin(phi)*dx;
   float az=atan(x,cos(phi));
   // Two staggered lifetimes cap shear at small spatial scales. Each flow
   // resets only when invisible, even if a session runs for hours.
   float drift=az-time*.21-3.*log(r);
   float spin=pow(3./r,1.5)*2.7;
   float age=fract(time/4.75);
   float a=drift-age*spin;
   float blend=.5+.5*cos(2.*PI*age);
   float pattern=mix(matter(r,a),matter(r,drift-fract(age+.5)*spin+1.72),blend);
   float lanes=smoothstep(2.15,3.18,r)*(1.-smoothstep(outer*.56,outer,r));
   float velocity=1./sqrt(2.*r-2.);
   float doppler=sqrt(1.-1.5/r)/(1.+velocity*x);
   float radiant=lanes*pow(3.35/r,1.87)*doppler*doppler;
   radiant*=.26+2.25*pow(pattern,1.9)+.56*smoothstep(.58,.81,pattern);
   return spectrum(radiant*1.9)*radiant*side;
 }
 void main(){
   float birth=smoothstep(.25,.85,collapse);
   float build=smoothstep(.11,.86,collapse);
   float inc=inclination+.26*(1.-build);
   vec2 p=point;
   float r=max(length(p),.00001);
   vec2 dir=p/r;
   float shadow=.605*max(.045,birth);
   float b=critical*r/shadow;
   float aa=max(fwidth(r),.001);
   if(r>3.02)discard;

   float outer=mix(12.,10.8,birth);
   float rim=abs(r-shadow);
   float rimglow=exp(-rim*36.);
   float band=exp(-abs(p.y+.11*shadow)*6.2-abs(p.x)*1.26);
   float veil=exp(-abs(r-shadow)*3.75);
   float beam=exp(-abs(p.y)*53.-abs(p.x)*1.27);
   vec3 light=vec3(1.,.178,.028)*(.16*band+.065*veil+.059*beam);
   if(b<13.95){
     float phi=atan(sin(inc),-dir.y*cos(inc));
     vec3 direct=flux(b,phi,dir.x,1.,outer);
     vec3 echo=flux(b,phi+PI,dir.x,.75,outer);
     // Finite photosphere thickness, sampled above and below the midplane.
     float spread=.009+.002*icon;
     if(b<7.6||abs(p.y)<.34){
     float top=atan(sin(inc+spread),-dir.y*cos(inc+spread));
     float bottom=atan(sin(inc-spread),-dir.y*cos(inc-spread));
     direct=direct*.56+.22*(flux(b,top,dir.x,1.,outer)+flux(b,bottom,dir.x,1.,outer));
     }
     light+=direct*2.8+echo*1.9*exp(-length(direct)*2.);
   }
   float line=exp(-rim/max(.004,aa*.72));
   light+=vec3(1.,.392,.103)*(.94*line+.119*rimglow)*(1.-dir.x*.36);
   light*=mix(1.,1.-smoothstep(1.32,2.66,r),.46);
   // Optically thick shadow; foreground disc remains visible across it.
   float mask=1.-smoothstep(shadow-aa,shadow+aa,r);
   // The shadow also occludes the residual plasma when the disc first forms.
   mask=max(mask,(1.-smoothstep(.96,1.39,r/shadow))*.58*(1.-birth));
   light*=1.-.86*mask*(1.-smoothstep(.01,.15,light.g));
   float edge=1.-smoothstep(2.28,3.02,r);
   vec3 col=1.-exp(-light*1.68);
   float alpha=max(mask,1.-exp(-light.r*4.5));
   float shade=exp(-max(0.,r-shadow)*9.4);
   float dustPlane=exp(-abs(p.y)*5.4)*exp(-abs(p.x)*.77);
   // Keep the tenuous outer lanes translucent amber on a light canvas.
   float paper=max(mask,1.-exp(-light.r*2.48));
   paper=max(paper,max(shade*.72,dustPlane*.23)*birth);
   alpha=mix(paper,alpha,night);
   alpha=max(alpha,icon*veil*.77);
   gl_FragColor=vec4(col/max(.001,alpha),alpha*edge*smoothstep(.06,.37,birth));
 }`

type Scalar={value:number}
export function Singularity({collapse,angle=0,night}:{collapse?:Scalar;angle?:number;night?:Scalar}){
 const mesh=useRef<T.Mesh>(null)
 const uniforms=useMemo(()=>({
   night:night??{value:0},rays:{value:geodesics()},gas:{value:volume},time:{value:0},collapse:collapse??{value:1},
   inclination:{value:.113},icon:{value:Number(!collapse)}
 }),[collapse,night])
 useFrame((_,dt)=>{
   const c=uniforms.collapse.value
   mesh.current!.visible=c>.28
   if(c<=.28)return
   if(!reduced.matches)uniforms.time.value+=Math.min(.08,dt)
   const t=uniforms.time.value
   uniforms.inclination.value=.114+.015*Math.sin(t*.33)+.055*Math.sin(angle)
   mesh.current!.rotation.z=.102+.025*Math.sin(t*.22)+.26*(1-c)**2+.11*Math.sin(angle*.55)
 })
 return <mesh ref={mesh} scale={collapse?1:.85} renderOrder={6}>
   <planeGeometry args={[6.1,6.1]}/>
   <shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=uniforms}} vertexShader={vertex} fragmentShader={lens}/>
 </mesh>
}

// The stripped photosphere winds up in the same plane as the final disc.
// This layer also carries the moving ionisation front during changes of phase.
const flow=/* glsl */`
 varying vec2 point;
 uniform highp sampler3D gas;
 uniform float time,collapse,stream,heat,wave,progress,size,night,rebirth;
 uniform vec3 tint;
 float density(vec3 p){return texture(gas,p).r;}
 void main(){
   vec2 p=point;
   float r=length(p);
   float c=smoothstep(.055,.82,collapse);
   float a=.1+.26*(1.-collapse)*(1.-collapse);
   vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
   q.y/=mix(1.,.123,c);
   float d=length(q);
   // At rest only the faint night halo contributes. Skip the turbulent
   // volume and spiral trigonometry for this entire steady state.
   if(stream+heat+wave<.00001 && collapse<.00001){
     float halo=night*.085*exp(-r*2.5);
     gl_FragColor=vec4(tint,(1.-exp(-halo))*(1.-smoothstep(1.98,2.69,r)));
     return;
   }
   float phi=atan(q.y,q.x)+2.7*log(.28+d)-c*7.-time*.35;
   vec2 dir=vec2(cos(phi),sin(phi));
   float v=density(vec3(dir*.052,d*.047-time*.008));
   float w=density(vec3(dir*.155,d*.093+.058*v-time*.02));
   float f=density(vec3(dir*.52,d*.34+w*.12));
   float dust=.46*v+.36*w+.18*f;
   float spiral=.5+.5*sin(phi*3.+dust*7.);
   float strands=smoothstep(.29,.81,dust*.84+spiral*.21);
   float belt=exp(-abs(d-(1.-.61*c)*size)*2.9)*(1.-smoothstep(1.42,2.6,d));
   float swirl=stream*belt*(.32+1.75*strands);
   float front=abs(r-size*(.51+progress*.91+.16*(v-.5)));
   float ion=wave*exp(-front*7.)*(.17+.68*w);
   float glow=exp(-r*2.5);
   float glare=exp(-abs(p.y)*44.-abs(p.x)*1.66);
   float core=heat*(2.4*glow+glare+.46*exp(-r*7.));
   float cooling=1.-smoothstep(.0,.54,collapse);
   float shell=abs(r-size*(.57+.97*cooling+.14*(dust-.5)));
   float shock=rebirth*sin(3.14159265*cooling)*exp(-shell*9.)*(.27+.44*dust);
   float intensity=swirl+ion+core+night*.085*glow+shock;
   float contrast=(1.-night)*stream*exp(-d*1.54)*1.27;
   vec3 col=mix(tint,vec3(1.,.219,.043),c);
   col=mix(col,vec3(1.,.965,.855),smoothstep(.21,1.3,intensity));
   col*=1.-contrast*(1.-smoothstep(.14,.84,intensity));
   gl_FragColor=vec4(col,(1.-exp(-intensity-contrast))*(1.-smoothstep(1.98,2.69,r)));
 }`
export function transfer(dark=false){
 return {gas:{value:volume},time:{value:0},collapse:{value:0},stream:{value:0},
   heat:{value:0},wave:{value:0},progress:{value:1},size:{value:1},rebirth:{value:0},night:{value:Number(dark)},tint:{value:new T.Color()}}
}
export type Transfer=ReturnType<typeof transfer>
export function Accretion({uniforms}:{uniforms:Transfer}){
 const mesh=useRef<T.Mesh>(null)
 useFrame((_,dt)=>{
   mesh.current!.visible=uniforms.stream.value+uniforms.wave.value+uniforms.night.value*(1-uniforms.collapse.value)>.001
   if(!reduced.matches)uniforms.time.value+=Math.min(.08,dt)
 })
 return <mesh ref={mesh}>
   <planeGeometry args={[5.4,5.4]}/>
   <shaderMaterial transparent depthWrite={false} onUpdate={m=>{m.uniforms=uniforms}} vertexShader={vertex} fragmentShader={flow}/>
 </mesh>
}
