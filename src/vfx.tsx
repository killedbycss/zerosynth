import {ejectaTable,shockWidth,shockHeight,shockDuration} from './disruption'
import {useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const vertex=`
 varying vec2 coord;
 void main(){
   coord=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const field=`
 varying vec2 coord;
 uniform float time;
 float hash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float noise(vec2 p){
   vec2 c=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),
              mix(hash(c+vec2(0,1)),hash(c+1.),f.x),f.y);
 }
 vec3 fire(float f){
   return mix(mix(vec3(.24,.054,.018),vec3(1.,.46,.094),smoothstep(.07,.62,f)),
     vec3(1.,.99,.84),smoothstep(.43,1.2,f));
 }`
const flash=field+`
 uniform float age,radius;
 uniform vec2 axis;
 void main(){
   vec2 p=coord/max(.002,radius);
   vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
   // The entrance sprays back towards the ship. Hot vapour vents along
   // the far end of the bore. Outside the planet there is no air blast.
   float t=age+.11;
   float x=abs(q.x);
   float spread=.12+.53*t;
   if(age<2.78 && (x<.6||abs(q.y)>3.95*spread))discard;
   if(length(coord)>1.44)discard;
   float across=abs(q.y)/spread;
   vec2 uv=vec2((x-1.)/(.21+t),q.y/spread);
   float swirl=noise(uv*1.9-vec2(1.8*t,0.));
   float cloud=.5*swirl+.32*noise(uv*5.+swirl)+.18*noise(uv*13.+2.*swirl);
   float jet=exp(-across*(1.65-.81*cloud)-.32*abs(uv.x-1.4))*smoothstep(.6,1.1,x);
   jet*=smoothstep(.14,.79,cloud)*exp(-t*.93)*(q.x>0.?1.32:.81);
   float flashAge=max(0.,age-2.83);
   float expansion=.24+flashAge*4.1;
   vec2 flow=q*vec2(.83,1.14)/expansion;
   float r=length(flow);
   float gas=cloud;
   if(age>=2.78)gas=.46*noise(flow*3.+flashAge)+.31*noise(flow*9.+cloud)+.23*noise(flow*23.);
   float vapour=exp(-r*r*1.46)*(.29+gas)*smoothstep(2.78,2.97,age);
   float heat=1.63/(1.+flashAge*3.4);
   float bright=exp(-abs(age-2.99)*10.);
   float glare=bright*exp(-abs(p.y)*3.9-abs(p.x)*.39);
   float opacity=(jet+vapour*min(1.,heat*1.7)+glare)*(1.-smoothstep(3.56,4.95,age));
   if(opacity<.004)discard;
   vec3 col=fire(jet*1.48+heat*vapour+glare+.27*gas);
   col=mix(vec3(.27,.205,.164),col,clamp(.32+heat*gas+jet,0.,1.));
   gl_FragColor=vec4(col,clamp(opacity,0.,1.)*(1.-smoothstep(.99,1.44,length(coord))));
 }`

// Split a closed, irregular triangulation of the original globe into thick
// pieces. All vertices on a chunk inherit the same centre and angular velocity.
function crust(){
 const geo=new T.IcosahedronGeometry(1,8)
 // Spherical Voronoi cells group adjacent facets into rigid slabs. A
 // second skin and walls along the perimeter give each plate thickness.
 const cells=Array.from({length:16},(_,i)=>{
   const y=1-2*(i+.5)/16,r=Math.sqrt(1-y*y)
   const a=i*2.399963+.31*Math.sin(17*i)
   const centre=new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))
   const seed=(i*.713125+.41)%1
   return {centre,seed,edges:new Map<string,[T.Vector3,T.Vector3]>()}
 })
 const source=geo.attributes.position
 const pos:number[]=[],owners:number[]=[],faces:number[]=[]
 function triangle(cell:typeof cells[number],a:T.Vector3,b:T.Vector3,c:T.Vector3,skin:number){
   for(const p of [a,b,c]){
     pos.push(p.x,p.y,p.z)
     owners.push(cell.centre.x,cell.centre.y,cell.centre.z,cell.seed)
     faces.push(skin)
   }
 }
 const key=(p:T.Vector3)=>p.toArray().map(x=>Math.round(x*10000)).join(',')
 const inner=(p:T.Vector3)=>p.clone().multiplyScalar(.75)
 for(let i=0;i<source.count;i+=3){
   const tri=[0,1,2].map(k=>{
     const p=new T.Vector3().fromBufferAttribute(source,i+k)
     p.x+=.021*Math.sin(p.y*53)
     p.z+=.023*Math.sin(p.x*61)
     p.y+=.02*Math.sin(p.z*42)
     return p.normalize()
   })
   const face=tri[0].clone().add(tri[1]).add(tri[2])
   const cell=cells.reduce((best,cell)=>
     face.dot(cell.centre)>face.dot(best.centre)?cell:best)
   const [a,b,c]=tri
   triangle(cell,a,b,c,1)
   triangle(cell,inner(c),inner(b),inner(a),0)
   // Shared edges within a single plate never become exposed.
   for(let j=0;j<3;j++){
     const u=tri[j],v=tri[(j+1)%3]
     const id=[key(u),key(v)].sort().join('/')
     if(!cell.edges.delete(id))cell.edges.set(id,[u,v])
   }
 }
 for(const cell of cells)for(const [a,b] of cell.edges.values()){
   triangle(cell,b,a,inner(a),0)
   triangle(cell,b,inner(a),inner(b),0)
 }
 geo.dispose()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('owner',new T.Float32BufferAttribute(owners,4))
 g.setAttribute('skin',new T.Float32BufferAttribute(faces,1))
 g.computeVertexNormals()
 return g
}
let ballistics:T.DataTexture|undefined
function trajectories(){
 if(!ballistics){
   ballistics=new T.DataTexture(Uint16Array.from(ejectaTable(),x=>T.DataUtils.toHalfFloat(x)),
     shockWidth,shockHeight,T.RedFormat,T.HalfFloatType)
   ballistics.minFilter=ballistics.magFilter=T.LinearFilter
   ballistics.needsUpdate=true
 }
 return ballistics
}
export function debris(){
 return {trajectory:{value:trajectories()},age:{value:10},radius:{value:.15},surface:{value:null as T.Texture|null},
  inversePose:{value:new T.Matrix3()},axis:{value:new T.Vector2(1,0)},time:{value:0},offset:{value:.25},sat:{value:0}}
}
let sharedRock:T.BufferGeometry
export function Impact({uniforms}:{uniforms:ReturnType<typeof debris>}){
 const rock=sharedRock??=crust()
 return <>
  <mesh renderOrder={5}><planeGeometry args={[2.9,2.9]}/>
   <shaderMaterial transparent depthWrite={false} vertexShader={vertex} fragmentShader={flash} onUpdate={m=>{m.uniforms=uniforms}}/></mesh>
  <mesh renderOrder={1}>
   <planeGeometry args={[2,2]}/>
   <shaderMaterial transparent depthWrite={false} vertexShader={vertex} onUpdate={m=>{m.uniforms=uniforms}} fragmentShader={field+`
    uniform float age,radius;
    uniform vec2 axis;
    void main(){
      vec2 p=coord/radius;
      float collapse=smoothstep(2.63,3.08,age);
      float size=.41+.11*smoothstep(1.48,2.54,age)+.41*collapse;
      float r=length(p)/size;
      if(r>4.||age>3.12)discard;
      vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
      float z=sqrt(max(0.,1.-r*r));
      vec2 flow=q/size+vec2(age*.46,z*.32);
      float f=noise(flow*3.+noise(flow*6.-age*.43));
      float lava=.57*f+.29*noise(flow*10.+f*2.)+.14*noise(flow*29.);
      float channel=exp(-abs(q.y)*16.)*exp(-age*.65);
      float vent=smoothstep(.035,.12,abs(q.y)+.035*lava);
      float edge=1.-smoothstep(.89,1.08,r);
      float halo=exp(-max(0.,r-1.)*1.9);
      vec3 col=fire(.19+.94*lava+.22*z+collapse+.51*channel);
      float alpha=max(edge,halo*(.43+.31*lava)*smoothstep(.47,1.86,age));
      gl_FragColor=vec4(mix(vec3(1.,.39,.055),col,edge),alpha*mix(vent,1.,collapse));
    }`}/>
  </mesh>
  {[0,1].map(layer=><mesh key={layer} geometry={rock} renderOrder={3-layer} frustumCulled={false}>
   <shaderMaterial defines={{MANTLE:layer}} transparent side={T.DoubleSide} forceSinglePass onUpdate={m=>{m.uniforms=uniforms}} vertexShader={`
    attribute vec4 owner;
    attribute float skin;
    uniform float age,radius;
    uniform vec2 axis;
    uniform mat3 inversePose;
    uniform sampler2D trajectory;
    varying float thermal;
    varying vec3 globe,N;
    varying float crust,seed,boreDistance;
    void main(){
      vec3 dir=normalize(owner.xyz);
      seed=owner.w;
      float layer=float(MANTLE);
      float scale=radius*mix(1.,.742,layer);
      #if MANTLE == 1
        dir=dir.zxy;
      #endif
      float along=dot(dir.xy,axis);
      // Distance to the source line sets the order of fracture. Fragments
      // close to the axis take more energy and leave the surface first.
      float distanceToBore=sqrt(max(0.,1.-along*along));
      float arrival=.36*distanceToBore+.16*(1.+along)+layer*.84+.12*seed;
      float t=max(0.,age-arrival);
      float speed=clamp(.25+.38*seed+.37*along*along-.16*layer,0.,1.);
      vec2 lookup=vec2(t/${shockDuration.toFixed(2)},speed);
      vec2 dims=vec2(textureSize(trajectory,0));
      float displacement=radius*texture2D(trajectory,(lookup*(dims-1.)+.5)/dims).r;
      thermal=smoothstep(arrival-.23,arrival+.05,age)*(1.-smoothstep(.05,1.55,t));
      vec3 centre=dir*scale+normalize(dir+vec3(axis*.15,0.))*displacement;
      float a=t*(.32+seed*1.13);
      mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
      vec3 local=position;
      #if MANTLE == 1
        if(length(local)<.9)local*=.74;
      #endif
      // Preserve the drilled channel in each plate's local coordinates as it spins.
      vec3 rest=local;
      #if MANTLE == 1
        rest=local.zxy*.742;
      #endif
      boreDistance=length(rest-vec3(axis,0.)*dot(rest.xy,axis));
      vec3 p=(local-owner.xyz)*scale;
      N=normal;
      #if MANTLE == 1
        p=p.zxy;N=N.zxy;
      #endif
      p.xy=spin*p.xy;p.yz=spin*p.yz;
      N.xy=spin*N.xy;N.yz=spin*N.yz;
      globe=inversePose*position;
      crust=skin;
      float cooling=1.-.24*smoothstep(.58,1.86,t);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(centre+p*cooling,1.);
    }`} fragmentShader={`
    uniform sampler2D surface;
    uniform float age,offset,sat;
    varying float thermal;
    varying vec3 globe,N;
    varying float crust,seed,boreDistance;
    void main(){
      if(boreDistance<.083)discard;
      vec3 v=normalize(globe);
      vec3 rock=texture2D(surface,vec2(atan(v.z,-v.x)/6.283185+offset,.5+asin(v.y)/3.14159)).rgb;
      rock=mix(vec3(dot(rock,vec3(.25,.65,.1))),rock,sat);
      float light=.27+.76*max(dot(normalize(N),vec3(-.52,.69,.5)),0.);
      float layer=float(MANTLE);
      float t=max(0.,age-layer*1.04);
      vec3 color=mix(vec3(.176,.142,.114),rock,crust)*light;
      float veins=sin(v.x*25.+sin(v.y*17.))*sin(v.z*32.-v.y*9.);
      float hot=(mix(.27,1.22,layer)+1.32*(1.-crust)+.24*veins)*(.27+1.37*thermal);
      hot+=3.2*exp(-max(0.,boreDistance-.083)*9.);
      color+=vec3(1.,.26,.035)*hot*exp(-max(0.,t-.31)*1.68);
      color+=vec3(.48,.41,.18)*max(0.,hot-1.)*exp(-t);
      float alpha=1.-smoothstep(.84+seed*.34,1.63+seed*.32,t);
      if(alpha<.005)discard;
      gl_FragColor=vec4(color,alpha);
    }`}/>
  </mesh>)}
 </>
}
// An incandescent shell for condensing planets and impact fractures.
export function Corona({pulse,fracture=false}:{pulse:{value:number},fracture?:boolean}){
 const mesh=useRef<T.Mesh>(null)
 const uniforms=useMemo(()=>({pulse,time:{value:0},fracture:{value:Number(fracture)}}),[pulse,fracture])
 useFrame(({clock})=>{
   mesh.current!.visible=!reduced&&pulse.value>.001
   uniforms.time.value=clock.elapsedTime
 })
 return <mesh ref={mesh} renderOrder={5} position-z={1.01}>
  <planeGeometry args={[5,5]}/>
  <shaderMaterial transparent depthWrite={false} blending={T.AdditiveBlending}
   onUpdate={m=>{m.uniforms=uniforms}} vertexShader={vertex} fragmentShader={field+`
   uniform float pulse,fracture;
   void main(){
     vec2 p=coord;
     float r=length(p);
     float n=noise(p*5.+time*.46);
     float ring=exp(-abs(r-1.+.13*(n-.5))*8.);
     float light=ring*(.4+n)+.34*exp(-r*1.55);
     if(fracture>.5){
       vec2 q=p*3.4+.54*noise(p*12.);
       vec2 cell=floor(q);
       float d=9.,second=9.;
       for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
         vec2 k=cell+vec2(float(x),float(y));
         float h=length(q-k-vec2(hash(k),hash(k+12.)));
         second=min(second,max(d,h));d=min(d,h);
       }
       float crack=exp(-abs(second-d)*17.);
       light+= (2.7*crack+.63*pulse)*(1.-smoothstep(.92,1.,r))*smoothstep(r-.32,r+.1,pulse*1.35);
     }
     gl_FragColor=vec4(fire(light*pulse+.24),min(1.,light*pulse)*(1.-smoothstep(1.7,2.49,r)));
   }`}/>
 </mesh>
}
