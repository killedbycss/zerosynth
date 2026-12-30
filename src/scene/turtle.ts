import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {ramp} from '../motion'

const tau=2*Math.PI, V=T.Vector3
type Point=[number,number,number]
type Section=[number,number,number,number,number]
const load={value:1}
const silver=new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{load},
 vertexShader:`
 attribute vec3 finish;
 varying vec3 p,n,f,eye;
 void main(){
   p=position;n=normalMatrix*normal;f=finish;
   vec4 q=modelViewMatrix*vec4(position,1.);
   eye=-q.xyz;gl_Position=projectionMatrix*q;
 }`,
 fragmentShader:`
 varying vec3 p,n,f,eye;
 uniform float load;
 vec2 hash(vec2 x){return fract(sin(vec2(dot(x,vec2(13.3,79.1)),dot(x,vec2(43.1,17.7))))*2841.4);}
 float scales(vec2 uv){
   vec2 id=floor(uv),d=fract(uv);
   float a=4.,b=4.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
     vec2 k=vec2(float(i),float(j));
     vec2 v=k+.19+.62*hash(id+k)-d;
     float r=dot(v,v);b=min(b,max(r,a));a=min(r,a);
   }
   return smoothstep(.01,.17,b-a);
 }
 void main(){
   vec3 N=normalize(n),v=normalize(eye);
   if(dot(N,v)<0.)N=-N;
   float detail=1.-smoothstep(.009,.047,length(fwidth(p)));
   float albedo=f.x;
   if(f.y>.5&&f.y<1.5){
     float m=scales(vec2(p.x+.72*p.z,p.y+.43*p.z)*17.);
     albedo*=mix(1.,.53+.54*m,detail);
   }
   if(f.y<.5)albedo*=1.-load*.67*exp(-5.*dot(p.xz,p.xz))*smoothstep(.3,.6,p.y);
   vec3 l=normalize(vec3(-.57,.76,.53));
   vec3 r=reflect(-v,N);
   float rim=pow(1.-clamp(dot(v,N),0.,1.),3.);
   float strip=exp(-abs(r.x-.29*r.y+.4)*14.)*smoothstep(-.61,.27,r.y);
   float shine=pow(max(0.,dot(N,normalize(l+v))),22.);
   float edge=pow(max(0.,dot(N,normalize(vec3(.8,.57,.03)))),6.);
   float light=.27+.59*max(0.,dot(N,l))+.18*N.y+.1*max(0.,-N.x);
   vec3 col=albedo*vec3(.96,.965,1.)*light;
   col+=f.z*(vec3(.88,.95,1.)*(.62*strip+.58*shine+.42*rim)+vec3(1.,.87,.67)*.68*edge);
   if(f.y>1.5)col=vec3(albedo)+vec3(pow(max(0.,dot(N,normalize(l+v))),50.));
   gl_FragColor=vec4(col,1.);
 }`})
// The finish attribute carries midtone, surface family, and polish.
class Sculpt{
 pieces:T.BufferGeometry[]=[]
 add(g:T.BufferGeometry,a:number,skin=0,polish=.63){
   g.deleteAttribute('uv')
   if(!g.attributes.normal)g.computeVertexNormals()
   const data=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<data.length;i+=3)data.set([a,skin,polish],i)
   g.setAttribute('finish',new T.BufferAttribute(data,3))
   this.pieces.push(g)
 }
 surface(fn:(u:number,v:number)=>Point,m:number,n:number,a:number,skin=0,shine=.63){
   const vertices:number[]=[],idx:number[]=[]
   for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
     vertices.push(...fn(i/m,j/n))
     const k=j*(m+1)+i
     if(i*j)idx.push(k-m-2,k-1,k,k-m-2,k,k-m-1)
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx)
   this.add(g,a,skin,shine)
 }
 oval(p:Point,r:Point,a:number,skin=0,tilt=0,polish=.63){
   this.add(new T.SphereGeometry(1,24,16).scale(...r).rotateZ(tilt).translate(...p),a,skin,polish)
 }
 // Loft cross sections along the neck or down a limb.
 loft(sections:Section[],vertical=false,shade=.6,wrinkle=0){
   const curves=[0,1,2,3,4].map(i=>new T.CatmullRomCurve3(sections.map((s,j)=>new V(j,s[i],0)),false,'catmullrom',.42))
   this.surface((u,v)=>{
     const [x,y,z,h,w]=curves.map(c=>c.getPoint(v).y)
     const k=1+wrinkle*Math.sin(v*57+Math.sin(tau*u)*.86)*Math.sin(v*Math.PI)
     const r=h*Math.cos(tau*u)*k,d=w*Math.sin(tau*u)*k
     return vertical?[x+r,y,z+d]:[x,y+r,z+d]
   },40,60,shade,1,.36)
 }
 done(){return new T.Mesh(mergeGeometries(this.pieces),silver)}
}
function carapace(){
 const s=new Sculpt()
 const dome=(a:number,b:number,h:number):Point=>{
   const d=Math.hypot(a,b),k=Math.sin(1.37*d)/Math.max(d,.00001)
   return [a*k*1.012,.026+.63*Math.cos(d*1.37)+h,b*k*.753*(1-.065*a)]
 }
 s.surface((u,v)=>dome(v*Math.cos(u*tau),v*Math.sin(u*tau),-.026),96,32,.16)
 // Vertebral and pleural scutes share the same clipped boundaries.
 const seeds=[[0,0],[.373,0],[-.385,0],[.763,0],[-.78,0]]
 for(const z of [-1,1])for(const x of [-.622,-.21,.208,.62])seeds.push([x,z*(.52-.15*x*x)])
 seeds.forEach(([x,y],i)=>{
   let poly=Array.from({length:96},(_,j)=>[Math.cos(j*tau/96),Math.sin(j*tau/96)])
   for(const [a,b] of seeds){
     if(x===a&&y===b)continue
     const dist=([u,v]:number[])=>(u-(x+a)*.5)*(a-x)+(v-(y+b)*.5)*(b-y)
     poly=poly.flatMap((p,j)=>{
       const q=poly[(j+1)%poly.length],l=dist(p),r=dist(q)
       const out=l<=0?[p]:[]
       if((l<0)!==(r<0))out.push(p.map((k,m)=>k+(q[m]-k)*l/(l-r)))
       return out
     })
   }
   s.surface((u,v)=>{
     const j=Math.min(poly.length-1,Math.floor(u*poly.length)),t=u*poly.length-j
     const p=poly[j],q=poly[(j+1)%poly.length],w=v*.989
     const band=.0023*Math.sin(31*v+Math.sin(tau*u))*v
     return dome(x+(p[0]*(1-t)+q[0]*t-x)*w,y+(p[1]*(1-t)+q[1]*t-y)*w,
       .015+.044*(1-v*v)+band-.017*ramp(v,.88,1))
   },poly.length*4,32,.51+.063*Math.cos(i*3),0,.76)
 })
 for(let j=0;j<24;j++)s.surface((u,v)=>{
   const a=(j+.018+.964*u)*tau/24
   const d=.988+.084*Math.sin(v*2.1)+.016*Math.sin(Math.PI*u)
   return [d*Math.cos(a),.167-.177*v+.02*Math.sin(Math.PI*u)-.038*Math.cos(2*a),d*.744*Math.sin(a)]
 },9,8,.64+.1*Math.sin(j))
 s.oval([-.02,.023,0],[.985,.171,.715],.22)
 s.oval([-.024,-.106,0],[.845,.137,.608],.48)
 s.loft([[-1.185,-.06,0,.002,.002],[-.94,-.11,0,.076,.062],[-.71,-.08,0,.114,.12]])
 return s.done()
}
function neck(){
 const s=new Sculpt()
 s.loft([[-.19,0,0,.115,.136],[.035,.02,0,.176,.178],[.258,.065,0,.137,.139],[.382,.141,0,.149,.156],[.49,.164,0,.124,.14]],false,.54,.052)
 s.loft([[.32,.143,0,.08,.096],[.421,.198,0,.167,.185],[.56,.211,0,.177,.195],[.683,.202,0,.129,.153],[.774,.163,0,.076,.103],[.787,.134,0,.007,.044]],false,.72)
 s.oval([.585,.098,0],[.172,.054,.143],.42,1,-.094)
 for(const side of [-1,1]){
   s.oval([.619,.267,.14*side],[.087,.069,.041],.36,0,-.27)
   s.oval([.636,.257,.16*side],[.049,.046,.033],.045,2)
   s.oval([.65,.27,.19*side],[.011,.011,.006],.99,2)
   s.oval([.75,.216,.087*side],[.016,.012,.01],.08,2)
   s.surface((u,v)=>[.508+.27*u,.135-.028*Math.sin(Math.PI*u)+.009*v,(.167-.076*u*u)*side],22,2,.09,2)
 }
 return s.done()
}
function limb(front:boolean){
 const s=new Sculpt(),d=front?1:-1
 s.loft([[0,.117,0,.14,.145],[0,-.062,.109,.201,.17],[-.031*d,-.193,.232,.154,.146],[.028*d,-.327,.285,.166,.14],[.127*d,-.436,.323,.145,.151],[.159*d,-.491,.341,.115,.13],[.159*d,-.505,.341,.01,.01]],true,.52,.029)
 for(let i=0;i<4;i++){
   s.oval([(.197+.022*Math.sin(i))*d,-.494,.238+.064*i],[.085,.034,.029],.81,0,-.36*d)
   for(let j=0;j<3;j++)s.oval([(.017+i*.027+(j-1)*.066)*d,-.232-i*.058,.372+i*.026-(j-1)**2*.018],[.038,.046,.021],.6,1,.47*d)
 }
 return s.done()
}
export function sculpt(){
 const rig=new T.Group(),head=neck(),shell=carapace()
 head.position.set(.718,-.071,0)
 rig.add(shell,head)
 for(const front of [true,false]){
   const leg=limb(front)
   for(const side of [1,-1]){
     const joint=leg.clone()
     joint.scale.setScalar(front?1:.94);joint.scale.z*=side
     joint.position.set(front?.571:-.58,-.052,side*(front?.387:.351))
     rig.add(joint)
   }
 }
 return rig
}
export function pose(rig:T.Group,t:number){
 const s=ramp(t,12.685,14.84),reach=ramp(t,9,12.4)-ramp(t,13.5,15.2)
 load.value=1-s
 const [,head,...feet]=rig.children
 head.rotation.z=.045*Math.cos(.95*t)+.24*reach-.14*Math.sin(Math.PI*s)
 head.rotation.y=-.11+.12*Math.sin(.57*t)
 head.scale.x=.95+.073*reach+.038*Math.cos(t*1.2)
 feet.forEach((leg,i)=>{
   const side=i%2?-1:1,front=i<2
   const phase=t*.98+.11*side-(front?0:1.3)
   const stroke=Math.sin(phase+.58*Math.cos(phase))
   leg.rotation.set(-side*((front?.26:.25)+.19*stroke),side*.21*Math.cos(phase),(front?.15:-.48)+(front?.52:.19)*stroke+.21*Math.sin(Math.PI*s))
 })
}
