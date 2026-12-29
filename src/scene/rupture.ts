import * as T from 'three'
import {ramp} from '../motion'
import {volume} from '../space/effects'
const V=T.Vector3
type Face={v:T.Vector3[],outer:boolean}
// Intersect a geodesic sphere with the half-spaces of each Voronoi cell.
// The cap on each cutting plane becomes the exposed mantle after separation.
const sites=Array.from({length:19},(_,i)=>{
 const h=(i+.5)/19*2-1,a=i*2.39996,r=Math.sqrt(1-h*h)
 return new V(r*Math.cos(a),h,r*Math.sin(a)).multiplyScalar(.68+.23*Math.sin(i*43))
})
function clip(faces:Face[],center:T.Vector3,other:T.Vector3){
 const n=other.clone().sub(center).normalize(),mid=other.clone().lerp(center,.5)
 const offset=n.dot(mid),cap:T.Vector3[]=[],out:Face[]=[]
 for(const {v,outer} of faces){
   const points:T.Vector3[]=[]
   for(let i=0;i<v.length;i++){
     const a=v[i],b=v[(i+1)%v.length],da=a.dot(n)-offset,db=b.dot(n)-offset
     if(da<=0)points.push(a)
     if((da<=0)!==(db<=0)){
       const p=a.clone().lerp(b,da/(da-db))
       points.push(p);cap.push(p)
     }
   }
   if(points.length>2)out.push({v:points,outer})
 }
 if(cap.length>=3){
   const c=cap.reduce((acc,p)=>acc.add(p),new V()).divideScalar(cap.length)
   const x=cap[0].clone().sub(c).normalize(),y=n.clone().cross(x)
   const angle=(p:T.Vector3)=>Math.atan2(y.dot(p)-y.dot(c),x.dot(p)-x.dot(c))
   cap.sort((a,b)=>angle(a)-angle(b))
   out.push({v:cap.filter((p,j)=>!j||p.distanceToSquared(cap[j-1])>1e-12),outer:false})
 }
 return out
}
export function cells(){
 const sphere=new T.IcosahedronGeometry(1,12)
 const points=sphere.attributes.position
 const shell:Face[]=Array.from({length:points.count/3},(_,i)=>({v:[0,1,2].map(j=>new V().fromBufferAttribute(points,3*i+j)),outer:true}))
 sphere.dispose()
 return sites.map(center=>{
   let faces=shell
   for(const other of sites)if(other!==center)faces=clip(faces,center,other)
   const pos:number[]=[],norm:number[]=[],surface:number[]=[]
   for(const {v,outer} of faces)for(let j=2;j<v.length;j++){
     const n=T.Triangle.getNormal(v[0],v[j-1],v[j],new V())
     for(const p of [v[0],v[j-1],v[j]]){
       pos.push(...p.toArray());norm.push(...(outer?p:n).toArray());surface.push(+outer)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
   g.setAttribute('surface',new T.Float32BufferAttribute(surface,1))
   return g
 })
}
const vertex=`
 attribute float surface,releaseAt; varying float endTime;
 varying vec3 rest,N; varying float outerLayer;
 void main(){
 endTime=releaseAt;rest=position; N=normalMatrix*normal; outerLayer=surface;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragment=`
 varying vec3 rest,N; varying float outerLayer;
 varying float endTime;
 uniform vec3 sites[19],axis,key;
 uniform float age,night,offset;
 uniform sampler2D atlas;
 uniform highp sampler3D grain;
 void main(){
   vec3 p=normalize(rest),n=normalize(N);
   float facing=dot(n,key);
   float noise=texture(grain,rest*.273).x;
   float fine=texture(grain,rest*.89).x;
   float depth=1.-length(rest);
   float heat=exp(-max(age,0.)*1.12);
   vec3 ember=mix(vec3(.64,.057,.004),vec3(1.,.69,.24),smoothstep(.22,.93,noise*.58+fine*.29+depth));
   vec3 col;
   if(outerLayer>.5){
     vec2 uv=vec2(atan(p.z,-p.x)/6.283185+offset,.5+asin(clamp(p.y,-1.,1.))/3.141593);
     vec3 tex=texture2D(atlas,uv).rgb;
     float light=.31+.86*sqrt(max(0.,facing));
     float edge=pow(1.-clamp(n.z,0.,1.),3.);
     col=vec3(dot(tex,vec3(.25,.65,.1))*mix(light,.1+1.27*pow(max(0.,facing),.57),night)+.158*edge);
     float first=5.,second=5.;
     vec3 s=p*(1.+.011*(noise-.5));
     for(int i=0;i<19;i++){
       vec3 d=s-sites[i];float l=dot(d,d);
       second=min(second,max(first,l));first=min(first,l);
     }
     float gap=(second-first)*.7;
     float d=dot(p,axis);
     float ignite=smoothstep(-.99,-.47,age-.31*(d+1.)+.12*(noise-.5));
     float core=exp(-abs(gap)*51.)*ignite;
     float veins=exp(-abs(noise+.17*fine-.61)*62.)*exp(-gap*12.);
     core+=veins*ignite*.52;
     float pin=exp(-max(0.,1.-abs(d))*29.)*smoothstep(-1.09,-.97,age-.047*d);
     float hot=(core*(.35+.87*noise)+pin)*heat;
     col=mix(col,vec3(.85,.21,.009),min(1.,hot*1.9))+vec3(1.,.78,.28)*hot*hot;
   }else{
     float rock=(.09+.23*noise+.17*fine)*(.5+.45*facing);
     col=mix(vec3(rock),ember,clamp(heat*(.53+depth+fine*.38),0.,1.));
     float rough=dot(normalize(n+vec3(noise-.5,fine-.5,0.)*.45),key);
     col*=.81+.25*rough+.19*(fine-.5);
     col+=vec3(.61,.18,.04)*heat*noise;
   }
   float edgeTime=endTime+.32*(noise-.5)+.19*(fine-.5);
   float erosion=smoothstep(edgeTime-.19,edgeTime+.21,age);
   if(erosion>.996)discard;
   col=mix(col,vec3(.23,.18,.15),erosion*.43);
   gl_FragColor=vec4(col,1.-erosion);
 }`
const random=(i:number)=>{const x=Math.sin(127.1*i+32.7)*43758.54;return x-Math.floor(x)}
export function fracture(){
 const root=new T.Group()
 const uniforms={offset:{value:.25},sites:{value:sites},age:{value:0},axis:{value:new V()},key:{value:new V()},night:{value:0},
   atlas:{value:null as T.Texture|null},grain:{value:volume}}
 const rock=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,forceSinglePass:true})
 const pieces=cells().map((g,i)=>{
   g.translate(...sites[i].clone().negate().toArray())
   const v=g.attributes.position
   const rest=new Float32Array(v.count*3)
   for(let j=0;j<v.count;j++)new V().fromBufferAttribute(v,j).add(sites[i]).toArray(rest,3*j)
   g.setAttribute('initial',new T.BufferAttribute(rest,3))
   const end=new Float32Array(v.count)
   for(let j=0;j<v.count;j++){
     const p=new V().fromArray(rest,3*j)
     end[j]=2.05+.9*random(i+44)+.86*p.length()+.34*p.x-.21*p.y
   }
   g.setAttribute('releaseAt',new T.BufferAttribute(end,1))
   const m=new T.Mesh(g,rock)
   root.add(m);return m
 })
 rock.vertexShader='attribute vec3 initial;\n'+vertex.replace('rest=position','rest=initial')
 const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.88,metalness:.09}),710)
 chips.frustumCulled=false
 root.add(chips)
 // Sample the shell itself so dust follows the exposed edges on rewind.
 const grains=Array.from({length:19*64},(_,i)=>{
   const parent=i%19,g=pieces[parent].geometry
   const j=Math.floor(random(i+138)*g.attributes.position.count)
   return {parent,p:new V().fromBufferAttribute(g.attributes.position,j),birth:g.attributes.releaseAt.getX(j)-.08+.13*random(i)}
 })
 const plume=new T.InstancedMesh(chips.geometry,new T.MeshBasicMaterial({color:0x706760}),grains.length)
 plume.frustumCulled=false;root.add(plume)
 const o=new T.Object3D(),color=new T.Color()
 const inverse=new T.Quaternion()
 const seeds=Float32Array.from({length:grains.length+72},(_,i)=>random(i))
 chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
 plume.instanceMatrix.setUsage(T.DynamicDrawUsage)
 chips.setColorAt(0,color)
 chips.instanceColor!.setUsage(T.DynamicDrawUsage)
 const spins=Array.from({length:710},(_,i)=>new V(random(i)-.5,random(i+1)-.5,random(i+8)-.5).normalize())
 function update(t:number,globe:T.Mesh<T.BufferGeometry,T.ShaderMaterial>,axis:T.Vector3){
   const age=t-8
   root.visible=age>=-1.14&&age<5
   if(!root.visible)return
   globe.updateWorldMatrix(true,false)
   globe.matrixWorld.decompose(root.position,root.quaternion,root.scale)
   const ray=uniforms.axis.value.copy(axis).applyQuaternion(inverse.copy(root.quaternion).invert())
   const u=globe.material.uniforms
   uniforms.offset.value=u.body.value===1?.097:.25
   uniforms.key.value.copy(u.light.value);uniforms.atlas.value=u.reference.value
   uniforms.night.value=u.night.value;uniforms.age.value=age
   for(const [i,m] of pieces.entries()){
     const p=sites[i],a=Math.max(0,age-.081*(1+p.dot(ray)))
     const d=.53*a+.61*(1-Math.exp(-a*2.5))
     m.position.copy(p).multiplyScalar(1+d*(.72+.76*random(i))).addScaledVector(ray,d*(.45+.56*p.dot(ray)))
     m.quaternion.setFromAxisAngle(spins[i],d*(.17+.61*random(i+21)))
   }
   if(age>1.3){
     plume.count=0
     for(let j=0;j<grains.length;j++){
       const {p,parent,birth}=grains[j],r=seeds[j+72]
       const a=age-birth,life=Math.min(4.97-birth,.54+.79*r)
       const size=(.016+.032*r)*ramp(a,0,.13)*(1-ramp(a,.14,life))
       if(size<=0)continue
       const host=pieces[parent]
       o.position.copy(p).applyQuaternion(host.quaternion).add(host.position)
         .addScaledVector(spins[j%710],a*(.27+.54*r)).addScaledVector(ray,a*.5)
       o.scale.set(size,size*.66,size*.45)
       o.quaternion.copy(host.quaternion);o.updateMatrix();plume.setMatrixAt(plume.count++,o.matrix)
     }
     plume.instanceMatrix.needsUpdate=true
   }
   plume.visible=age>1.3
   const chill=ramp(age,0,2.3)
   chips.count=0
   for(let i=0;i<710;i++){
     const r=seeds[i],q=seeds[i+3],v=spins[i],jet=i>=160,side=i%4?1:-1
     const a=age+(jet?(side>0?.9:1.035):-.09*q)
     const sz=(a>0?1-ramp(age,1.53+1.12*q,3.55+1.39*r):0)*(jet?.007+.018*q:.017+.061*r)*(jet?1-ramp(a,1.3,4):1)
     if(sz<=0)continue
     const d=Math.max(0,a),travel=Math.log1p(d*3)
     if(jet)o.position.copy(ray).multiplyScalar(side*(.98+travel*(.4+2.98*r))).addScaledVector(v,travel*(.15+.91*q))
     else o.position.copy(v).multiplyScalar(.98+travel*(.57+1.67*q)).addScaledVector(ray,travel*.66)
     o.quaternion.setFromAxisAngle(spins[(i+25)%710],a*3)
     o.scale.set(sz,sz*(.31+r),sz*.51);o.updateMatrix();chips.setMatrixAt(chips.count,o.matrix)
     color.setRGB(.99,.04+.23*q,.018).lerp(dust,Math.min(1,(jet?.18:.57)+chill*.83+.17*r))
     chips.setColorAt(chips.count++,color)
   }
   if(chips.count){
     chips.instanceMatrix.needsUpdate=true
     chips.instanceColor!.needsUpdate=true
   }
 }
 const dust=new T.Color(0x393434)
 return {root,update}
}
