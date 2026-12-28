import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {finale,ignition,ramp,type Mode} from './motion'

const particles=`
 uniform vec3 tips[8];
 uniform float time,pixel,energy,release,closing;
 varying vec4 emission;
 void main(){
   float id=position.x,v=position.y,w=position.z;
   float phase=mod(id,8.);
   float seed=fract(id*.75487766);
   float f=fract(seed+time*(.57+v*.41));
   float a=w*6.28318;
   vec3 p;
   float size=.6+2.4*v*v;
   float opacity=energy;
   float heat=v*.41+f*.43;
   if(closing>.5){
     float radius=(1.-f)*(.25+.83*v);
     float angle=phase*.785398+radius*4.4+time*.88+.057*w;
     p=vec3(radius*cos(angle),radius*sin(angle),1.);
     opacity*=sin(f*3.1416);
   }else if(id<4800.){
     vec3 tip=tips[int(phase)];
     float width=sin(f*3.14159);
     float angle=phase*2.4+f*5.+time*(1.12+phase*.11);
     float arc=width*(.13+.23*sin(time*2.2+phase));
     p=mix(tip,vec3(0.,0.,2.66),f);
     p.xy+=vec2(cos(angle),sin(angle))*arc;
     float spread=.004+pow(w,5.)*(.08+.17*width);
     p+=vec3(cos(a*43.+f*11.),sin(a*43.+f*11.),sin(a+time))*spread;
     opacity*=.83-.58*w;
     heat+=.37*(1.-w);
     if(mod(id,39.)<1.){size=21.;opacity*=.16;}
   }else{
     float turn=a+time*(.9+v*.53)+7.*f;
     float r=(1.-f)*(1.9+.63*v)+.12;
     float disc=sin(turn)*r;
     p=vec3(r*cos(turn),disc*.56+.18*sin(turn*3.+time),2.+disc*.37);
     p.xy=mat2(.95,.31,-.31,.95)*p.xy;
     opacity*=.7*sin(f*3.1416);
     if(release>0.){
       r=release*(1.1+6.7*v);
       p=vec3(cos(a)*r,sin(a)*r*(.76+.22*seed),2.+sin(id));
       opacity=sin(release*3.1416)*(.35+.42*w);
       heat=.28+v*.5;
     }
   }
   emission=vec4(mix(vec3(.97,.32,.052),vec3(1.,.96,.68),heat),opacity);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   gl_PointSize=size*pixel;
 }`
const soft=`
 varying vec4 emission;
 void main(){
   vec2 p=gl_PointCoord-.5;
   gl_FragColor=vec4(emission.rgb,emission.a*exp(-dot(p,p)*16.));
 }`
const bloom=`
 uniform float flare,energy,release,time;
 varying vec2 coord;
 void main(){
   float r=length(coord);
   float streak=exp(-abs(coord.y)*58.-abs(coord.x)*.85);
   float haze=exp(-r*1.9);
   float ripple=.023*sin(13.*atan(coord.y,coord.x)+time*6.);
   float wave=exp(-abs(r-.71+ripple)*16.);
   float front=exp(-abs(r-.64-2.7*release+ripple)*11.)*sin(release*3.14159);
   haze+=.48*exp(-abs(r-.41-.08*sin(time*9.))*7.);
   float f=.58*front+flare*(streak+.56*haze+.22*wave)+energy*.22*haze;
   gl_FragColor=vec4(mix(vec3(1.,.51,.09),vec3(1.,.99,.85),flare),min(f,1.));
 }`
export function Fusion({time,tips,mode}:{time:React.RefObject<number>;tips:T.Vector3[];mode:Mode}){
 const group=useRef<T.Group>(null)
 const uniforms=useMemo(()=>({tips:{value:tips},time:{value:0},pixel:{value:1},energy:{value:0},flare:{value:0},release:{value:0},closing:{value:0}}),[tips])
 const points=useMemo(()=>{
   const data=new Float32Array(8800*3)
   for(let i=0;i<data.length/3;i++){
     data[3*i]=i;data[3*i+1]=(i*.56984029)%1;data[3*i+2]=(i*.61803399)%1
   }
   return data
 },[])
 useFrame(({viewport})=>{
   const t=time.current,closing=mode==='end'
   const {feed,flare,release}=ignition(t)
   uniforms.pixel.value=viewport.dpr
   uniforms.time.value=t
   uniforms.energy.value=closing?finale(t).reach*(1-ramp(t,2.9,3.6)):feed
   uniforms.release.value=release
   uniforms.flare.value=closing?0:flare
   uniforms.closing.value=Number(closing)
   group.current!.visible=closing?t<3.61:mode==='intro'&&t<5.28
   group.current!.children[1].visible=!closing
 })
 return <group ref={group}>
  <points frustumCulled={false}>
   <bufferGeometry><bufferAttribute attach="attributes-position" args={[points,3]}/></bufferGeometry>
   <shaderMaterial vertexShader={particles} fragmentShader={soft} onUpdate={mat=>{mat.uniforms=uniforms}} transparent depthWrite={false}/>
  </points>
  <mesh position-z={3.4} renderOrder={2}>
   <planeGeometry args={[10,7]}/>
   <shaderMaterial onUpdate={mat=>{mat.uniforms=uniforms}} transparent depthWrite={false}
     vertexShader={`varying vec2 coord;void main(){coord=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
     fragmentShader={bloom}/>
  </mesh>
 </group>
}
