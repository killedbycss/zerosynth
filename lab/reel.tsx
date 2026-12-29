import {Canvas,useFrame,useLoader} from '@react-three/fiber'
import {useRef,useMemo,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {GIFEncoder,quantize,applyPalette} from 'gifenc'
import * as T from 'three'
import {Planet,SolarCycle,planets,source} from '../src/space/models'
import {Rotation} from '../src/space/rotation'
import {cruiser,Hull,weapon} from '../src/scene/cruiser'
import {portal} from '../src/scene/portal'
import {fracture} from '../src/scene/rupture'
import {ramp,ignition} from '../src/motion'
import {Figure} from '../src/cinema'
import {gas,shellUniforms} from '../src/scene/atmosphere'
import {vertex} from '../src/space/surface'
import {Singularity,transfer} from '../src/space/eclipse'
import {collapseCue} from '../src/scene/collapse'
import {diameters,orbitRadius} from '../src/orbit'
import {drawMenu,fonts} from './ui-reel'

const jobs={
 destruction:[1760,1320,186,40],hole:[1760,1320,114,50],birth:[2688,1344,140,50],orbits:[3456,1728,175,40],
 wide:[3840,1920,220,20],light:[2560,1920,110,40],dark:[2560,1920,110,40],setup:[4608,2304,125,40]
}
const query=new URLSearchParams(location.search)
const name=query.get('scene')||'destruction',job=jobs[name]
const [w,h,N,delay]=job,scale=Number(query.get('scale')||1)
const H=Math.round(h*scale/6)*6,W=Math.round(H*w/h)
const film=GIFEncoder(),preview=document.querySelector<HTMLCanvasElement>('#preview')!
preview.width=W;preview.height=H
const ctx=preview.getContext('2d',{willReadFrequently:true})!,label=document.querySelector('p')!
const host=document.querySelector<HTMLDivElement>('#film')!
host.style.width=W+'px';host.style.height=H+'px'
const time={current:0},night={value:0},rotations=planets.map(()=>new Rotation())
const route={goal:{x:-.195,y:-.034},angle:Math.PI+.18,length:.392}
let frame=0,busy=false
// Menus are monochrome. A stable shared ramp avoids palette flicker in
// fine type and skips colour clustering on the largest frames.
const ui=['wide','dark','light','setup'].includes(name)
const grey=Array.from({length:256},(_,n)=>[n,n,n])
// Keep unchanged pixels in the previous frame. GIF descriptor offsets
// place the cropped update in the full logical screen.
const prior=name==='wide'?new Uint8Array(W*H):null
function writeDelta(pixels:Uint8Array){
 let left=W,top=H,right=-1,bottom=-1
 for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
   const v=pixels[i]===127?126:pixels[i]
   if(frame&&v===prior![i]){pixels[i]=127;continue}
   prior![i]=pixels[i]=v
   if(x<left)left=x
   if(x>right)right=x
   if(y<top)top=y
   bottom=y
 }
 if(right<0)left=right=top=bottom=0
 const width=right-left+1,height=bottom-top+1
 const crop=new Uint8Array(width*height)
 for(let y=0;y<height;y++){
   const start=(y+top)*W+left
   crop.set(pixels.subarray(start,start+width),y*width)
 }
 const pos=film.bytesView().length
 film.writeFrame(crop,width,height,{palette:frame?null:grey,delay,dispose:1,transparent:!!frame,transparentIndex:127})
 if(frame){
   const out=film.bytesView(),offset=pos+8
   if(out[offset]!==0x2c)throw Error('Missing image descriptor')
   out[offset+1]=left;out[offset+2]=left>>8
   out[offset+3]=top;out[offset+4]=top>>8
 }
}
function save(next:()=>void){
 const data=ctx.getImageData(0,0,W,H).data
 const palette=ui?grey:quantize(data,256,{format:'rgb565'})
 const indices=ui?new Uint8Array(W*H):applyPalette(data,palette,'rgb565')
 if(ui)for(let i=0;i<indices.length;i++)indices[i]=data[4*i+1]
 if(prior)writeDelta(indices)
 else film.writeFrame(indices,W,H,{palette,delay:frame===N-1&&name!=='orbits'?420:delay})
 label.textContent=name+' · '+W+' × '+H+' · '+(++frame)+' / '+N+' · '+(film.bytesView().length/1e6).toFixed(2)+' MB'
 if(frame<N){setTimeout(()=>{busy=false;next()},55);return}
 film.finish()
 const blob=new Blob([film.bytes()],{type:'image/gif'})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob);link.download=name+'.gif'
 link.textContent=name+' · '+W+' × '+H+' · '+blob.size+' байт'
 label.replaceChildren(link)
 if(blob.size>=20e6){
   const smaller=scale*Math.sqrt(18e6/blob.size)
   if(scale>.45)setTimeout(()=>location.replace('/lab/reel.html?scene='+name+'&scale='+smaller+'&queue='+(query.get('queue')||'')),1200)
   return
 }
 fetch('/save-gif/'+name,{method:'POST',body:blob}).then(r=>{
   if(!r.ok)throw Error('save error')
   label.append(' · сохранено')
   const queue=query.get('queue')?.split(',').filter(Boolean)
   if(queue?.length)setTimeout(()=>location.replace('/lab/reel.html?scene='+queue.shift()+'&queue='+queue.join(',')),2200)
 })
}
function Shot(){
 const hull=useRef<T.Group>(null),planet=useRef<T.Group>(null)
 const gate=useMemo(()=>portal(night),[]),gun=useMemo(weapon,[]),debris=useMemo(fracture,[])
 useFrame(({camera})=>{
   const t=4.94+time.current
   const ship=hull.current!,target=planet.current!
   const cut=ramp(t,6.61,7.74),pull=ramp(t,8.06,11.45)
   const zoom=2.41+3.46*cut-3.9*pull
   const x=W*.5*(1-1/zoom)+H*(.016-.211*cut+.045*pull)
   const y=H*(.5*(1-1/zoom)+.034*cut)
   ;(camera as T.PerspectiveCamera).setViewOffset(W,H,x,y,W/zoom,H/zoom)
   target.position.set(route.goal.x*H,route.goal.y*H,0)
   target.scale.setScalar(.0255*H)
   target.visible=t<6.86
   cruiser(ship,gate,route,W,H,1.15,t,0)
   const axis=gun.fire(ship,target.position,H,t,false)
   debris.update(t,target.getObjectByName('planet-surface') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>,axis)
 })
 return <><group ref={planet}><Planet index={4} rotation={rotations[4]} detail moving={false} speed={0}/></group>
 <group ref={hull}><Hull/></group><primitive object={gate}/><primitive object={gun.root}/><primitive object={debris.root}/>
 <hemisphereLight args={[0xf0f6ff,0x564c42,1.7]}/><directionalLight position={[-2,4,3]} intensity={3}/></>
}
function Solar(){
 useLoader(T.TextureLoader,source(132))
 const group=useRef<T.Group>(null),star=useRef<T.Group>(null),lens=useRef<T.Group>(null)
 const fx=useMemo(()=>transfer(),[]),u=useMemo(()=>shellUniforms(night),[])
 useFrame(()=>{
   const t=time.current+.45,c=collapseCue(2,t)
   fx.collapse.value=c.lens;fx.heat.value=c.heat
   star.current!.scale.setScalar(c.radius*.86);star.current!.visible=c.radius>.001
   u.origin.value=2;u.fall.value=c.gas;u.pull.value=c.pull;u.age.value=t
   group.current!.visible=c.gas>.001
 },-1)
 useFrame(()=>{
   const m=lens.current!.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
   m.material.uniforms.time.value=time.current;m.rotation.z=.102
 })
 return <group scale={H*.185}><group ref={star}><SolarCycle phase={2} fx={fx} detail angle={0}/></group>
 <group ref={group}><mesh renderOrder={-1}><planeGeometry args={[5.1,5.1]}/><shaderMaterial transparent depthWrite={false} vertexShader={vertex} fragmentShader={gas} onUpdate={m=>m.uniforms=u}/></mesh></group>
 <group ref={lens}><Singularity collapse={fx.collapse}/></group></group>
}
// Project the very same tilted ellipses as the planet centres, behind the
// opaque bodies. Each pulse has zero slope at both ends of its one-second slot.
function orbitLight(){
 const phase=frame/N*planets.length,i=Math.floor(phase)
 const strength=Math.sin(Math.PI*(phase-i))**2
 const r=orbitRadius(i,0)*H
 ctx.fillStyle='white'
 ctx.fillRect(0,0,W,H)
 ctx.beginPath()
 for(let j=0;j<=512;j++){
   const a=j*Math.PI/256,x=Math.cos(a)*r*1.93,y=Math.sin(a)*r*.93
   const f=1/(1-.06*y/(H*1.4))
   ctx.lineTo(W/2+f*(x-.065*y),H/2+f*(y+.065*x))
 }
 ctx.closePath()
 ctx.strokeStyle='rgba(38,47,61,'+strength*.58+')'
 ctx.lineWidth=H/710
 ctx.stroke()
}
function System(){
 useLoader(T.TextureLoader,source(132))
 const born=name==='birth',worlds=useRef<T.Group>(null),star=useRef<T.Group>(null)
 const u=useMemo(()=>shellUniforms(night),[])
 useFrame(()=>{
   const t=time.current
   u.cloud.value=1;u.age.value=born?t*.6:1
   star.current!.scale.setScalar(.084*H*(born?ignition(t).radius:1))
   worlds.current!.children.forEach((m,i)=>{
     const expand=born?ramp(t,3.84+i*.147,5.8+i*.14):1
     const a=[.6,2.7,4.12,1.28,5.34,3.78,.45][i]+(born?.12*t-2.5*(1-expand):2*Math.PI*frame/N)
     const r=orbitRadius(i,0)*H*expand,x=Math.cos(a)*r*1.93,y=Math.sin(a)*r*.93
     m.position.set(x-.065*y,-(y+.065*x),.06*y)
     m.scale.setScalar(H*diameters[i]/200*ramp(expand,.14,.92))
     m.visible=expand>.14
     rotations[i].angle=born?0:frame/N*Math.PI*2
   })
 },-1)
 return <><group ref={star}>{born?<mesh><planeGeometry args={[5.1,5.1]}/><shaderMaterial transparent depthWrite={false} vertexShader={vertex} fragmentShader={gas} onUpdate={m=>m.uniforms=u}/></mesh>:<SolarCycle phase={2} angle={0} detail/>}</group>
 <group ref={worlds}>{planets.map((p,i)=><group key={p.name}><Planet index={i} rotation={rotations[i]} moving={!born} speed={0} detail={false}/></group>)}</group></>
}
function Render(){
 const actor=useRef<T.Group>(null),world=useRef<T.Group>(null)
 const ortho=useMemo(()=>new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,.01,50),[])
 useFrame(()=>{time.current=frame*delay/1000},-10)
 useFrame(({camera,gl,scene,invalidate})=>{
   if(busy||frame>=N)return
   busy=true
   gl.setClearColor(0xffffff,1)
   actor.current!.visible=false;world.current!.visible=true
   if(name==='orbits'){
     orbitLight()
     gl.setClearColor(0,0)
     // Keep surface motion periodic even when encoding takes longer than playback.
     const age=2+Math.sin(frame/N*2*Math.PI)
     world.current!.traverse(node=>{
       if(!(node instanceof T.Mesh))return
       const u=node.material.uniforms
       if(u?.time)u.time.value=age
       if(node.geometry.type==='SphereGeometry'&&u?.phase)node.parent!.rotation.y=age*.107
     })
   }
   if(name!=='birth')gl.render(scene,camera)
   else if(time.current>=6.41){camera.zoom=1;camera.updateProjectionMatrix();gl.render(scene,camera)}
   if(name==='birth'&&time.current<6.41){
     ctx.fillStyle='white';ctx.fillRect(0,0,W,H)
     actor.current!.visible=true;world.current!.visible=false
     gl.setClearColor(0xffffff,0)
     ortho.position.z=12;ortho.zoom=camera.zoom;ortho.updateProjectionMatrix()
     gl.render(scene,ortho)
     ctx.globalAlpha=ramp(time.current,0,.36)*(1-ramp(time.current,4.84,6.41))
     ctx.drawImage(gl.domElement,0,0,W,H);ctx.globalAlpha=1
     if(time.current>1.08){
       actor.current!.visible=false;world.current!.visible=true
       const zoom=camera.zoom
       camera.zoom=1;camera.updateProjectionMatrix()
       gl.render(scene,camera)
       ctx.drawImage(gl.domElement,0,0,W,H)
       camera.zoom=zoom
     }
   }else ctx.drawImage(gl.domElement,0,0,W,H)
   save(invalidate)
 },1)
 return <><group ref={world}>{name==='destruction'?<Shot/>:name==='hole'?<Solar/>:<System/>}</group>
 <group ref={actor}>{name==='birth'&&<Figure time={time} ready={()=>{}} quality={2} visible mode="intro"/>}</group></>
}
function menu(){
 drawMenu(ctx,W,H,name,frame*delay/1000)
 save(menu)
}
if(ui)fonts().then(menu)
else createRoot(host).render(<Canvas frameloop="demand" dpr={1} camera={{position:[0,0,H*1.4],near:100,far:5000,fov:2*Math.atan(.5/1.4)*180/Math.PI}} gl={{antialias:true,alpha:true}}><Suspense fallback={null}><Render/></Suspense></Canvas>)
