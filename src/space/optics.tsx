import * as T from 'three'

// Local light falloff in the same exposure as the hull. No camera-sized
// bloom pass, so UI and other luminous bodies keep their edge contrast.
const vertex=/* glsl */`
 varying vec2 coord;
 void main(){
   coord=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
// WebGL sits above a transparent canvas. Derive alpha from radiance so
// additive quads cannot darken the CSS backdrop at their unlit boundaries.
const emission=`
 vec4 emitLight(vec3 c,float fade){
   float a=clamp(max(max(c.r,c.g),c.b),.00001,1.);
   return vec4(c/a,a*fade);
 }`
const plume=emission+/* glsl */`
 varying vec2 coord;
 uniform float thrust;
 void main(){
   float u=(.78-coord.x)*1.29;
   float v=abs(coord.y-.5)*2.;
   float r=length(vec2(u*3.4,v));
   float narrow=exp(-v*v*58./(.23+abs(u)))*exp(-abs(u)*3.8);
   float core=narrow*smoothstep(-.047,.01,u);
   float halo=exp(-r*4.92)+.18*exp(-abs(u)*7.-v*16.);
   vec3 col=vec3(.063,.423,1.)*(core+halo)*thrust*1.6;
   col+=vec3(.72,.961,1.)*(halo+core*1.6)*exp(-abs(u)*12.);
   gl_FragColor=emitLight(col,1.-smoothstep(.67,1.,max(u,v)));
 }`
const beam=emission+/* glsl */`
 uniform vec4 channel;
 varying vec2 coord;
 void main(){
   float y=abs(coord.y-.5)*2.;
   float core=exp(-y*y*1100.);
   vec3 col=vec3(1.,.53,.21)*(.51*exp(-y*5.7)+1.32*exp(-y*24.));
   col+=vec3(1.,.964,.793)*core*1.66;
   // In the opaque interior we see a hot channel only where the
   // crust has thinned near either vent. The far jet appears on breakout.
   float x=(coord.x*channel.z-channel.x)/max(.001,channel.y)-1.;
   float depth=sqrt(max(0.,1.-x*x));
   gl_FragColor=emitLight(col,exp(-depth*channel.w*4.7));
 }`
const flare=emission+/* glsl */`
 varying vec2 coord;
 void main(){
   vec2 p=coord*2.-1.;
   float r=length(p);
   float streak=exp(-abs(p.y)*98.-abs(p.x)*3.48);
   vec3 col=vec3(1.,.292,.067)*exp(-r*4.75)+vec3(1.,.76,.43)*(streak+exp(-r*15.)*4.);
   gl_FragColor=emitLight(col,1.-smoothstep(.66,1.,r));
 }`
const optics={transparent:true,depthWrite:false,blending:T.NormalBlending,vertexShader:vertex,side:T.DoubleSide,forceSinglePass:true}

export function Engines({thrust}:{thrust:{value:number}}){
 return <>{[-.348,0,.348].map(y=>{
   const k=.71
   return <mesh key={y} position={[-1.665-.28*1.88*k,y,-.109]} renderOrder={7}>
    <planeGeometry args={[1.88*k,1.08*k]}/>
    <shaderMaterial {...optics} onUpdate={m=>{m.uniforms={thrust}}} fragmentShader={plume}/>
   </mesh>
 })}</>
}
export function Cannon(){
 return <group>
   <mesh renderOrder={8}><planeGeometry/><shaderMaterial {...optics} fragmentShader={beam} uniforms={{channel:{value:new T.Vector4()}}}/></mesh>
   <mesh renderOrder={9}><planeGeometry/><shaderMaterial {...optics} fragmentShader={flare}/></mesh>
   <mesh renderOrder={9}><planeGeometry/><shaderMaterial {...optics} fragmentShader={flare}/></mesh>
   <mesh renderOrder={9}><planeGeometry/><shaderMaterial {...optics} fragmentShader={flare}/></mesh>
 </group>
}

export const ropeVertex=/* glsl */`
 varying vec2 cord;
 void main(){
   cord=vec2(uv.x,(float(gl_InstanceID)+uv.y)*.72);
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`
export const ropeFragment=/* glsl */`
 uniform float night;
 varying vec2 cord;
 void main(){
   float braid=cord.x*3.-cord.y;
   float ridge=.5+.5*sin(6.28318*braid)*(1.-smoothstep(.15,.55,fwidth(braid)));
   float twist=.5+.5*cos(6.28318*cord.x);
   vec3 col=mix(vec3(.177,.163,.149),vec3(.65,.626,.59),.54*ridge+.46*twist);
   gl_FragColor=vec4(col*mix(vec3(.9,.9,.94),vec3(1.14,.86,.69),night),1.);
 }`

const jumpField=emission+`
 varying vec2 coord;
 uniform float intensity;
 void main(){
   vec2 p=coord-.5;
   float falloff=1.-smoothstep(.24,.5,abs(p.x));
   float flare=exp(-abs(p.y)*72.)*falloff;
   float envelope=exp(-length(p*vec2(11.,8.))*2.);
   float fringe=exp(-abs(p.x)*86.-abs(p.y)*7.);
   vec3 col=vec3(.21,.57,1.)*(flare+.68*fringe)+vec3(.87,.97,1.)*envelope*3.;
   gl_FragColor=emitLight(col,intensity);
 }`
export function Jump({intensity}:{intensity:{value:number}}){
 return <mesh renderOrder={10}><planeGeometry/>
   <shaderMaterial {...optics} vertexShader={vertex} fragmentShader={jumpField} onUpdate={m=>{m.uniforms={intensity}}}/>
 </mesh>
}
