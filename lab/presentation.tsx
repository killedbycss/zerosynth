import {Canvas,useFrame} from '@react-three/fiber'
import {useRef,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {GIFEncoder,quantize,applyPalette} from 'gifenc'
import * as T from 'three'
import {Planet} from '../src/space/models'
import {Rotation} from '../src/space/rotation'
import {cruiser,Hull,weapon} from '../src/scene/cruiser'
import {portal} from '../src/scene/portal'
import {fracture} from '../src/scene/rupture'
import {ramp} from '../src/motion'

const W=1920,H=1080,film=GIFEncoder(),preview=document.querySelector<HTMLCanvasElement>('#preview')!
const ctx=preview.getContext('2d',{willReadFrequently:true})!,label=document.querySelector('p')!
const gate=portal({value:0}),gun=weapon(),debris=fracture(),rotation=new Rotation()
const route={goal:{x:-.195,y:-.034},angle:Math.PI+.18,length:.392}
let frame=0
function Shot(){
 const hull=useRef<T.Group>(null),planet=useRef<T.Group>(null)
 useFrame(({camera,gl,scene,invalidate})=>{
   if(frame>=186)return
   const t=4.94+frame/25
   const ship=hull.current!,target=planet.current!
   const cut=ramp(t,6.42,7.66),pull=ramp(t,8.06,11.45)
   const zoom=3.08+2.79*cut-3.73*pull
   const x=W*.5*(1-1/zoom)+H*(.016-.211*cut+.045*pull)
   const y=H*(.5*(1-1/zoom)+.034*cut)
   ;(camera as T.PerspectiveCamera).setViewOffset(W,H,x,y,W/zoom,H/zoom)
   target.position.set(route.goal.x*H,route.goal.y*H,0)
   target.scale.setScalar(.0255*H)
   target.visible=t<6.86
   cruiser(ship,gate,route,W,H,1.15,t,0)
   const axis=gun.fire(ship,target.position,H,t,false)
   debris.update(t,target.getObjectByName('planet-surface') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>,axis)
   gl.setClearColor(0xffffff,1)
   gl.render(scene,camera)
   ctx.drawImage(gl.domElement,0,0,W,H)
   const data=ctx.getImageData(0,0,W,H).data
   const palette=quantize(data,256,{format:'rgb565'})
   film.writeFrame(applyPalette(data,palette,'rgb565'),W,H,{palette,delay:frame===185?460:40})
   label.textContent=++frame+' / 186'
   if(frame<186){invalidate();return}
   film.finish()
   const blob=new Blob([film.bytes()],{type:'image/gif'})
   const link=document.createElement('a')
   link.href=URL.createObjectURL(blob);link.download='Hypatia.gif'
   link.textContent='Скачать GIF · '+blob.size+' байт'
   label.replaceChildren(link)
   if(location.search==='?save')void fetch('/save-gif',{method:'POST',body:blob}).then(r=>{if(r.ok)label.append(' · сохранено')})
 },1)
 return <><group ref={planet}><Planet index={4} rotation={rotation} detail moving={false} speed={0}/></group>
 <group ref={hull}><Hull/></group><primitive object={gate}/><primitive object={gun.root}/><primitive object={debris.root}/>
 <hemisphereLight args={[0xf0f6ff,0x564c42,1.7]}/><directionalLight position={[-2,4,3]} intensity={3}/></>
}
createRoot(document.querySelector('#film')!).render(<Canvas frameloop="demand" dpr={1.5} camera={{position:[0,0,H*1.4],near:100,far:4000,fov:2*Math.atan(.5/1.4)*180/Math.PI}} gl={{antialias:true}}><Suspense fallback={null}><Shot/></Suspense></Canvas>)
