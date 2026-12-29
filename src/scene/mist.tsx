import {useEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {vertex} from '../space/surface'
import {gas,type shellUniforms} from './atmosphere'

// Bound the ray march independently of the display DPR. Only the soft gas
// is resampled. The disc, corona and lens keep the full canvas resolution.
export function Mist({uniforms,detail,thumbnail=false,quality=1}:{thumbnail?:boolean,quality?:number,uniforms:ReturnType<typeof shellUniforms>,detail:boolean}){
 const previous=useRef({age:-1,night:-1})
 const plane=useRef<T.Mesh>(null)
 const pass=useMemo(()=>{
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-2.55,2.55,2.55,-2.55,0,2)
   camera.position.z=1
   const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:gas})
   const geometry=new T.PlaneGeometry(5.1,5.1)
   scene.add(new T.Mesh(geometry,material))
   const target=new T.WebGLRenderTarget(192,192,{depthBuffer:false})
   return {scene,camera,geometry,material,target}
 },[uniforms])
 useEffect(()=>()=>{pass.target.dispose();pass.material.dispose();pass.geometry.dispose()},[pass])
 useFrame(({gl})=>{
   const mesh=plane.current!,u=uniforms
   mesh.visible=u.cloud.value+u.proto.value+u.shell.value+u.fall.value>.001
   if(!mesh.visible||!mesh.parent?.visible)return
   const n=thumbnail?72:detail?[192,320,456][quality]:[104,gl.domElement.width<720?128:176,256][quality]
   // The drift of a settled cloud stays subpixel for several frames.
   // Reuse it only at rest. Transitions and changes in light run every frame.
   const stable=u.origin.value<0&&(u.cloud.value===1||u.proto.value===1||u.shell.value===1)
   const last=previous.current
   if(stable&&pass.target.width===n&&last.night===u.night.value&&Math.abs(last.age-u.age.value)<.018)return
   last.age=stable?u.age.value:-1
   last.night=u.night.value
   pass.target.setSize(n,n)
   const prev=gl.getRenderTarget()
   gl.setRenderTarget(pass.target)
   gl.render(pass.scene,pass.camera)
   gl.setRenderTarget(prev)
 })
 return <mesh ref={plane} renderOrder={-1}>
   <planeGeometry args={[5.1,5.1]}/>
   <meshBasicMaterial transparent depthWrite={false} map={pass.target.texture} toneMapped={false}
     onBeforeCompile={shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>','')}}/>
 </mesh>
}
