import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type V=[number,number,number]
const tau=2*Math.PI
const charcoal=0x22252a
// Bake all the static panels of a rigid part into one draw call. The colour's
// fourth channel encodes roughness (negative for the recessed light strips).
class Part{
  pieces:T.BufferGeometry[]=[]
  add(g:T.BufferGeometry,color:number,finish=.36){
    const geo=g
    geo.deleteAttribute('uv')
    if(!geo.attributes.normal)geo.computeVertexNormals()
    const count=geo.attributes.position.count
    if(!geo.index)geo.setIndex(Array.from({length:count},(_,i)=>i))
    const c=new T.Color(color),data=new Float32Array(count*4)
    for(let i=0;i<count;i++){
      data[i*4]=c.r;data[i*4+1]=c.g;data[i*4+2]=c.b;data[i*4+3]=finish
    }
    geo.setAttribute('alloy',new T.BufferAttribute(data,4))
    this.pieces.push(geo)
  }
  box(center:V,dims:V,color:number,z=0,finish=.39){
    this.add(new T.BoxGeometry(...dims).rotateZ(z).translate(...center),color,finish)
  }
  finish(){return mergeGeometries(this.pieces,false)}
}

function ship(){
 const hull=new Part()
 // The dorsal ridge, sheer line and keel are three independent profiles.
 // Each tier slopes away from the centreline to expose a recessed gallery.
 const panel=(a:V,b:V,c:V,d:V,color:number,finish=.43)=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...c,...d,...a],3))
   hull.add(g,color,finish)
 }
 const gunmetal=0x494d54
 const rim=0x878991
 const decks=[
   [[1.75,.012,.018],[-1.34,.813,.115],[-1.55,0,.115]],
   [[.37,.009,.08],[-.464,.59,.132],[-1.302,.691,.144],[-1.466,0,.145]],
   [[-.124,.005,.135],[-.586,.457,.173],[-1.242,.556,.185],[-1.382,0,.185]],
   [[-.413,.005,.183],[-.716,.36,.216],[-1.166,.412,.226],[-1.262,0,.226]],
   [[-.648,.004,.225],[-.802,.261,.256],[-1.094,.291,.269],[-1.15,0,.27]]
 ]
 for(const side of [-1,1]){
   for(const [level,outline] of decks.entries()){
     const crown:V=[level?-.934:-.174,0,level?.143+.041*level:.085]
     for(let j=1;j<outline.length;j++){
       const [x,w,h]=outline[j-1], [X,W,H]=outline[j]
       const z=level?h-.046:-.007, Z=level?H-.046:-.007
       const a:V=[x,w*side,z],b:V=[X,W*side,Z]
       const c:V=[X,W*side,Z+.025],d:V=[x,w*side,z+.025]
       panel(a,b,c,d,0x161a21)
       panel(d,c,crown,crown,level%2?0x777980:rim)
       const length=Math.hypot(X-x,W-w)
       const angle=Math.atan2(side*(W-w),X-x)
       for(const f of [0,.025])
         hull.box([(x+X)/2,side*(w+W)/2,(z+Z)/2+f],[length,.009,.005],rim,angle)
       for(let i=0;i<length*55;i++){
         const t=(i+.35)/(length*55+1)
         if((i*23+j*7+level)%19<5)continue
         hull.box([x+(X-x)*t,side*(w+(W-w)*t),z+(Z-z)*t+.009+(i%3)*.003],
          [.005+.006*(i%2),.007,.006],i%6?0xc4def4:0xffedd1,angle,-1.45)
       }
     }
   }
   // Tapered lower hull and the deep prow visible in profile.
   const keel=[[1.75,.012,.003,-.664],[1.67,.039,.014,-.608],[1.53,.073,.024,-.48],
    [1.37,.117,.032,-.386],[1.15,.173,.056,-.318],[.46,.353,.094,-.236],
    [-.29,.542,.22,-.186],[-.62,.624,.247,-.24],[-1.34,.813,.4,-.266],[-1.53,.6,.383,-.254]]
   for(let i=1;i<keel.length;i++){
     const [x,w,k,z]=keel[i-1],[X,W,K,Z]=keel[i]
     panel([x,w*side,-.007],[X,W*side,-.007],[X,K*side,-.094],[x,k*side,-.094],gunmetal)
     panel([x,k*side,-.094],[X,K*side,-.094],[X,K*side,Z],[x,k*side,z],i>6?charcoal:0x55585e)
     panel([x,k*side,z],[X,K*side,Z],[X,0,Z],[x,0,z],charcoal)
   }
   hull.box([1.748,side*.009,-.342],[.022,.017,.68],gunmetal)
   hull.box([-.891,side*.311,-.184],[.72,.084,.122],charcoal)
 }
 hull.box([1.75,0,-.689],[.024,.023,.212],gunmetal)
 hull.box([1.75,0,-.79],[.009,.008,.143],rim)
 hull.box([-.974,0,.314],[.064,.092,.106],charcoal)
 hull.box([-.975,0,.367],[.122,.213,.037],rim)
 hull.box([-.975,0,.395],[.057,.112,.016],charcoal)
 hull.box([-1.464,0,-.115],[.143,.961,.21],charcoal)
 for(const y of [-.348,-.174,0,.174,.348]){
   const r=Math.abs(y)===.174?.054:.105
   for(const offset of r<.06?[-.053,.053]:[0]){
     for(let j=0;j<6;j++)hull.add(new T.CylinderGeometry(r,r*.94,.021,28).rotateZ(Math.PI/2)
       .translate(-1.538-.021*j,y,-.109+offset),j%2?charcoal:gunmetal)
     hull.add(new T.TorusGeometry(r*.858,.009,6,32).rotateY(Math.PI/2).translate(-1.667,y,-.109+offset),rim)
     hull.add(new T.CircleGeometry(r*.76,32).rotateY(-Math.PI/2).translate(-1.665,y,-.109+offset),0x77bcfe,-1.7)
   }
 }
 return hull.finish()
}
function surface(n:number,m:number,point:(a:number,b:number)=>V){
 const points:number[]=[],faces:number[]=[]
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   points.push(...point(i/n,j/m))
   if(i<n&&j<m){
     const k=i*(m+1)+j
     faces.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(faces);g.computeVertexNormals()
 return g
}

function carapace(){
 const body=new Part()
 const lerp=T.MathUtils.lerp
 body.add(new T.SphereGeometry(1,64,32).scale(1.029,.791,.326).translate(0,0,-.074),0x404040,.5)
 const dome=(x:number,y:number,h:number):V=>{
   const r=Math.hypot(x,y)
   const d=Math.max(1,r/.994)
   return [x*1.044/d,y*(.79+.093*x)/d,.005+.704*Math.sqrt(Math.max(0,1-(r/d)**2))+h]
 }
 // Curvilinear polygons form the five vertebral shields and four pairs of
 // costal scutes. Growth ridges follow each shield's own centre.
 function scute(points:number[][],index:number){
   const [x,y]=points.reduce(([a,b],[px,py])=>[a+px/points.length,b+py/points.length],[0,0])
   const n=points.length
   const ring=(lo:number,hi:number,lift:number)=>surface(n*5,hi-lo<.05?2:32,(u,v)=>{
     const i=Math.floor(u*n),t=u*n-i
     const a=points[i%n],b=points[(i+1)%n]
     const w=lerp(lo,hi,v)
     const h=.062*(1-w*w)+.009*Math.sin(14*Math.PI*w)-.018*w**9+lift
     return dome(lerp(x,lerp(a[0],b[0],t),w),lerp(y,lerp(a[1],b[1],t),w),h)
   })
   // Bake the growth bands into one surface. Separate coincident shells
   // alternate in the depth buffer when a ridge is under a pixel wide.
   const plate=ring(.001,.967,0)
   body.add(plate,[0x505054,0x49474a,0x555458,0x45464b][index%4],.37)
   const pigment=plate.getAttribute('alloy')
   for(let j=0;j<pigment.count;j++){
     const w=(j%33)/32
     const gain=.92+.18*Math.cos(10*Math.PI*w)-.36*w**9
     pigment.setXYZ(j,pigment.getX(j)*gain,pigment.getY(j)*gain,pigment.getZ(j)*gain)
   }
   body.add(ring(.967,1,0),0x222326,.52)
 }
 const edges=[-.943,-.565,-.171,.233,.629,.94]
 const knots=edges.slice(1).map((b,i)=>{
   const x=(b+edges[i])*.5
   return [x,.309*Math.sqrt(1-x*x)]
 })
 const joint=(i:number)=>[edges[i],i===0||i===5?0:.196*Math.sqrt(1-edges[i]**2)]
 const border=(i:number)=>[knots[i][0]*1.09,.835*Math.sqrt(1-(knots[i][0]*1.09)**2)]
 for(let i=0;i<5;i++){
   const half=[joint(i),knots[i],joint(i+1)]
   scute([...half,...half.slice().reverse().map(([x,y])=>[x,-y])],i)
   if(i===4)continue
   for(const sign of [-1,1]){
     const x=edges[i+1]
     scute([knots[i],joint(i+1),knots[i+1],border(i+1),[x,.845*Math.sqrt(1-x*x)],border(i)]
       .map(([x,y])=>[x,sign*y]),i+1)
   }
 }
 body.add(surface(72,24,(u,v)=>{
   const r=Math.sin(v*Math.PI*.5)
   return dome(r*Math.cos(tau*u),r*Math.sin(tau*u),-.026)
 }),0x28282b,.49)
 for(let k=0;k<26;k++){
   body.add(surface(10,12,(u,v)=>{
     const a=(k+u)*tau/26
     const r=.806+.19*v
     const p=dome(r*Math.cos(a),r*Math.sin(a),.016*Math.sin(u*Math.PI)-.079*v**5)
     p[0]*=1+.03*v
     return p
   }),k%2?0x48474a:0x555455,.38)
 }
 body.add(surface(26,18,(u,v)=>{
   const r=.115*(1-u)**.69
   return [-.81-.441*u,Math.cos(v*tau)*r,-.146+Math.sin(v*tau)*r-.08*u]
 }),0x37363a,.54)
 return body.finish()
}

function head(){
 const skull=new Part()
 skull.add(surface(52,36,(u,v)=>{
   const r=(.16+.009*Math.sin(71*u)-.016*Math.sin(Math.PI*u)+.119*Math.exp(-((u-.692)**2)*21))*Math.sqrt(1-u**10)
   const z=r*.97*Math.sin(v*tau)-.132+.208*u-.067*u**8
   const lip=T.MathUtils.smoothstep(u,.64,.86)
   return [.595+1.06*u,r*Math.cos(v*tau),z+lip*Math.max(0,-.032-z)]
 }),0x434443,.59)

 skull.add(new T.SphereGeometry(1,32,16).scale(.17,.177,.081).translate(1.49,0,.021),0x535352,.45)
 for(const s of [-1,1]){
   const eye=(r:number,d:number,c:number,z:number,finish:number)=>{
     skull.add(new T.SphereGeometry(r,24,16).scale(1,.91,.54).rotateX(-s*1.05).translate(1.405,s*d,z),c,finish)
   }
   eye(.103,.162,0x736e62,.122,.49)
   eye(.094,.166,0x434347,.131,.48)
   eye(.074,.189,0x191817,.15,.18)
   eye(.049,.203,0x090807,.157,.095)
   skull.add(new T.SphereGeometry(.014,10,8).translate(1.424,.219*s,.184),0xffefd9,-1)
   skull.add(new T.SphereGeometry(.016,10,8).translate(1.623,.053*s,.069),0x221e14)
   const seam=new T.CatmullRomCurve3([new T.Vector3(1.645,0,-.022),new T.Vector3(1.55,.157*s,-.039),new T.Vector3(1.359,.211*s,-.053)])
   skull.add(new T.TubeGeometry(seam,14,.009,6,false),0x31241c)
 }
 return skull.finish()
}
function jaw(){
 const bone=new Part()
 bone.add(new T.SphereGeometry(1,36,20).scale(.235,.191,.082).translate(1.4,0,-.099),0x626159,.52)
 bone.add(new T.SphereGeometry(1,32,12).scale(.225,.168,.022).translate(1.4,0,-.045),0x251d1a,.7)
 return bone.finish()
}
function leg(){
 const limb=new Part()
 // A bent, weight-bearing foreleg with a flattened foot and separate claws.
 limb.add(surface(52,32,(u,v)=>{
   const a=v*tau
   const r=(.142+.045*Math.sin(Math.PI*u)+.027*Math.cos(4*Math.PI*u)+.008*Math.sin(59*u))
   const bend=u*1.97
   const y=.449*Math.sin(bend)
   return [.102*Math.sin(u*3.6)+r*Math.cos(a),y+r*Math.sin(a)*Math.sin(bend),
     -.423*(1-Math.cos(bend))+.05+r*Math.sin(a)*Math.cos(bend)]
 }),0x474749,.58)
 limb.add(new T.SphereGeometry(1,28,20).scale(.201,.167,.105).translate(.066,.426,-.512),0x323238,.58)
 for(let i=0;i<4;i++){
   const angle=(i-1.5)*.545
   const x=.064+.177*Math.cos(angle),y=.426+.155*Math.sin(angle)
   limb.add(new T.ConeGeometry(.035,.113,12).rotateZ(-Math.PI/2).rotateY(.55).rotateZ(angle).translate(x,y,-.571),0x625e57,.29)
 }
 return limb.finish()
}
// Geometry is shared between the scene and its small interactive previews.
let cache:ReturnType<typeof construct>|undefined
function construct(){return {ship:ship(),shell:carapace(),head:head(),jaw:jaw(),leg:leg()}}
export function models(){return cache??=construct()}

export const metalVertex=/* glsl */`
 attribute vec4 alloy;
 uniform float bend;
 varying vec4 coat;
 varying vec3 local,norm,eye,sun;
 void main(){
   local=position;
   vec3 p=position;
   vec3 n=normal;
   #ifdef LEG
     // Bend below the knee while the foot clears the shell.
     float k=max(0.,-p.z);
     p.x+=bend*k*k*.58;
     n.z+=n.x*bend*k*1.16;
   #endif
   norm=normalMatrix*n;
   coat=alloy;
   vec4 pos=modelViewMatrix*vec4(p,1.);
   eye=-pos.xyz;
   vec3 centre=modelViewMatrix[3].xyz+vec3(0.,0.,cameraPosition.z);
   sun=-centre+vec3(0.,.12,.37)*max(length(centre),1.);
   gl_Position=projectionMatrix*pos;
 }`
export const metalFragment=/* glsl */`
 varying vec4 coat;
 varying vec3 local,norm,eye,sun;
 uniform highp sampler3D grain;
 uniform float charge,night;
 float noiseAt(vec3 p){return texture(grain,p).r;}
 float hash(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1231,.143,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 // Voronoi borders follow the curved skin in its rest pose.
 float scaleMask(vec2 p){
   vec2 cell=floor(p);
   float first=9.,second=9.;
   for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
     vec2 k=cell+vec2(float(i),float(j));
     vec2 d=k+.16+.68*vec2(hash(k),hash(k+21.))-p;
     float f=dot(d,d);
     second=min(second,max(first,f));first=min(first,f);
   }
   return smoothstep(.027,.143,second-first);
 }
 float specular(vec3 n,vec3 v,vec3 l,float rough){
   vec3 halfDir=normalize(v+l);
   float h=max(0.,dot(n,halfDir));
   float a=rough*rough;
   float d=h*h*(a*a-1.)+1.;
   return min(6.,a*a/(3.14159*d*d))*max(dot(n,l),0.);
 }
 void main(){
   vec3 n=normalize(norm);
   vec3 v=normalize(eye);
   if(dot(n,v)<0.)n=-n;
   vec3 key=normalize(sun);
   vec3 back=normalize(vec3(-key.xy,-.18));
   vec3 sky=normalize(vec3(-.38,.84,.48));
   vec3 color=coat.rgb;
   float rough=abs(coat.w);
   float tex=noiseAt(local*.6);
   float micro=noiseAt(local*2.63);
   float ao=1.;
   float footprint=length(fwidth(local));
   micro=mix(micro,.5,smoothstep(.003,.023,footprint));
   #ifndef CRUISER
     float filterWidth=smoothstep(.01,.064,footprint);
     tex=mix(tex,.5,filterWidth*.76);
     rough=max(rough,.24+.26*filterWidth);
   #endif
   #ifdef CRUISER
     vec2 panel=local.xy*vec2(8.,12.);
     panel.x+=floor(panel.y)*.36;
     vec2 edge=abs(fract(panel)-.5);
     float line=smoothstep(.443,.491,max(edge.x,edge.y));
     float tile=hash(floor(panel));
     float wear=clamp(1.-max(fwidth(panel.x),fwidth(panel.y)),0.,1.);
     color*=mix(1.,.78+tile*.45-line*.34,wear)*(.87+.25*tex);
     rough=clamp(rough+.088*(micro-.5)+.09*(tile-.5),.15,.8);
     vec2 seams=abs(fract(local.xz*vec2(58.,91.))-.5);
     color*=.68+.45*tex+.13*micro-.27*smoothstep(.431,.499,max(seams.x,seams.y));
     ao*=.63+.37*smoothstep(-.11,.019,local.z);
   #else
     #ifdef SHELL
       if(coat.w<.45){
         float angle=atan(local.y,local.x);
         float streak=noiseAt(vec3(cos(angle)*.91,sin(angle)*.91,local.z*.38+tex*.03));
         float marbling=smoothstep(.27,.78,.52*streak+.29*tex+.19*micro);
         color=mix(color*.29,vec3(.126,.12,.112),marbling*marbling);
         color+=vec3(.025,.026,.028)*smoothstep(.25,.6,local.z);
       }
     #else
       if(rough>.53){
         vec2 uv=vec2(local.x,local.y);
         #ifdef HEAD
           uv=vec2(local.x,atan(local.y,local.z)*.19);
         #endif
         float spots=mix(scaleMask(uv*15.3),.69,filterWidth);
         color=mix(vec3(.039,.037,.036),vec3(.116,.113,.109)*(.32+tex*1.9),spots);
         color=mix(color,vec3(.051,.046,.039),1.-smoothstep(-.325,-.086,local.z));
         color*=.84+.29*micro;
         // Relief across the scales and their recessed boundaries.
         n=normalize(n+vec3(-dFdx(spots),-dFdy(spots),0.)*.13);
       }
       #ifdef LEG
         ao=smoothstep(-.3,.48,local.y);
       #endif
     #endif
     ao*=.57+.43*smoothstep(-.32,.13,local.z);
     rough+=.083*(micro-.5);
   #endif
   float mu=max(0.,dot(n,key));
   float fresnel=pow(1.-clamp(dot(v,n),0.,1.),3.);
   vec3 sunColor=mix(vec3(1.,.95,.88),vec3(1.,.739,.456),night);
   vec3 bounce=mix(vec3(.76,.853,.96),vec3(.44,.675,1.),night);
   vec3 diffuse=vec3(.043,.069,.105)+sunColor*mu*2.04+
     bounce*(.56*max(0.,dot(n,sky))+.81*max(0.,dot(n,back)));
   vec3 r=reflect(-v,n);
   float strip=exp(-abs(r.x*.67+r.y-.5)*mix(49.,8.,rough));
   vec3 reflection=sunColor*specular(n,v,key,rough)*.59+
      bounce*(.39*specular(n,v,sky,rough)+.26*strip);
   reflection+=fresnel*(sunColor*mu*1.41+bounce*max(0.,dot(n,back))*.93);
   #ifndef CRUISER
     reflection*=rough<.2?.81:.17;
     diffuse+=vec3(.043,.034,.031);
   #else
     diffuse*=.81;
     diffuse+=vec3(1.,.35,.095)*charge*exp(-length(local-vec3(1.58,0.,.21))*2.7)*4.;
     diffuse+=vec3(.1,.55,1.)*exp(-abs(local.x+1.54)*9.)*1.1;
   #endif
   vec3 col=(color*(diffuse+.19*(1.-night))+reflection*(.51+.49*night))*ao;
   if(coat.w<0.)col=coat.rgb*(-coat.w);
   col=1.-exp(-col*1.21);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`
