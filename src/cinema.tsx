import {Suspense,useMemo,useRef} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import {RoundedBox,useGLTF} from '@react-three/drei'
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as T from 'three'

import {duration,finale,ramp,ignition,type Mode} from './motion'
import {makeArm} from './rig'
import {Fusion} from './fusion'
type Props={clap?:boolean;quality:number;mode:Mode;visible:boolean;time:React.MutableRefObject<number>;ready:()=>void}
const identity=new T.Quaternion(),neutral=new T.Vector3()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
// Redbox clay grain, sampled in bind space so it stays attached to the skin.
const grain = `
  float hashGrain(vec3 p) {
    p = fract(p * .3183099 + vec3(.17, .31, .53));
    p *= 19.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float surfaceGrain(vec3 point, float frequency) {
    vec3 p = point * frequency;
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float low = mix(
      mix(hashGrain(i), hashGrain(i + vec3(1, 0, 0)), u.x),
      mix(hashGrain(i + vec3(0, 1, 0)), hashGrain(i + vec3(1, 1, 0)), u.x), u.y);
    float high = mix(
      mix(hashGrain(i + vec3(0, 0, 1)), hashGrain(i + vec3(1, 0, 1)), u.x),
      mix(hashGrain(i + vec3(0, 1, 1)), hashGrain(i + vec3(1, 1, 1)), u.x), u.y);
    float pixelWidth = max(length(dFdx(p)), length(dFdy(p)));
    return (mix(low, high, u.z) - .5) * (1.0 - smoothstep(.65, 1.8, pixelWidth));
  }
`;

function clay(source:T.MeshStandardMaterial){
 const material=source.clone()
 material.roughness=.51
 material.metalness=.13
 material.vertexColors=true
 material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 clayPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n clayPoint=position;')
   shader.fragmentShader='varying vec3 clayPoint;\n'+grain+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     diffuseColor.rgb=mix(vec3(.322,.279,.263),diffuseColor.rgb,.89);
     float mottling=surfaceGrain(clayPoint,8.);
     diffuseColor.rgb*=1.+.034*mottling+.063*surfaceGrain(clayPoint,76.);
     diffuseColor.rgb+=mottling*vec3(.017,.006,.002);
     // Keep the baked occlusion and clay grain under a neutral carbon finish.
     float luminance=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
     diffuseColor.rgb=mix(vec3(luminance),diffuseColor.rgb,.22)*vec3(.106,.115,.128);
   `)
 }
 return material
}
export function Figure({mode,time,ready,clap=false}:Props){
 const {scene}=useGLTF('./bust.glb')
 const holder=useRef<T.Group>(null),light=useRef<T.PointLight>(null)
 const {body,arms,origin,orientation,tips}=useMemo(()=>{
   const body=clone(scene)
   body.traverse(node=>{
     if(!(node instanceof T.Mesh))return
     node.visible=!node.name.startsWith('Eye')
     if(node.geometry.hasAttribute('color'))node.material=clay(node.material)
     node.frustumCulled=false
   })
   body.updateMatrixWorld(true)
   const arms=[makeArm(body,-1),makeArm(body,1)]
   return {body,arms,origin:arms[1].wristPos,orientation:arms[1].orientation,tips:arms.flatMap(arm=>arm.tips)}
 },[scene])
 const rendered=useRef(false)
 useFrame(({camera,size,clock,gl,invalidate})=>{
   if(mode==='setup'&&time.current<duration.setup)invalidate()
   if(!rendered.current&&size.width>1&&size.height>1){
     rendered.current=true
     requestAnimationFrame(()=>{void document.fonts.ready.then(ready)})
   }
   const t=time.current,now=reduced?0:clock.elapsedTime
   const end=finale(t)
   const closing=mode==='end',forming=mode==='intro',home=closing?ramp(t,4.03,7.32):0
   const alpha=String(forming?1-ramp(t,4.84,6.41):closing?ramp(t,0,1.2):1)
   if(gl.domElement.style.opacity!==alpha)gl.domElement.style.opacity=alpha
   const root=holder.current!
   const close=end.grip
   const push=forming?ramp(t,.12,3.56)*(1-.87*ramp(t,3.71,6.22)):0
   const portrait=size.width<size.height
   const fit=portrait?Math.min(1,size.width/(size.height*(forming?.71:.56))):1
   const zoom=size.height/(closing?T.MathUtils.lerp(clap?6.8/fit:2.38-.17*close,14.2/fit,home):(14.2-6.42*push)/fit)
   if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
   for(const arm of arms)arm.reset()
   const arrival=end.reach
   if(closing&&clap){
     root.rotation.set(0,0,0)
     root.position.set(.15,.65+.45*home+(portrait?.55*home:0)+.022*Math.sin(now*1.62),0)
   }else if(closing){
     const unfold=ramp(t,4.55,6.25),retreat=ramp(t,6.36,7.4)
     const roll=.12+.12*close-.24*unfold+.13*Math.sin(2.4*t)*(1-arrival)
     root.rotation.set(-.34+.21*close+.11*unfold,roll,-.36+.33*arrival-.08*close+.13*unfold)
     root.quaternion.multiply(orientation)
     root.position.copy(origin).applyQuaternion(root.quaternion).negate()
     root.position.x+=.48*(1-arrival)-.055*close+.05*unfold
     root.position.y+=-.47-1.35*(1-arrival)+.035*Math.sin(Math.PI*arrival)-.08*unfold-.51*retreat
     root.quaternion.slerp(identity,home)
     root.position.lerp(neutral.set(.15,1.1+(portrait?.55:0)+.022*Math.sin(now*1.62),0),home)
   }else{
     const tilt=forming?push:ramp(t,0,1.25)*(1-ramp(t,1.35,3.4))
     root.rotation.set(.057*push,.054*Math.sin(now*.94)*tilt,.012*Math.sin(now*1.34)*tilt)
     root.position.set(.15,1.1-1.27*push+.022*Math.sin(now*1.62),0)
   }
   if(mode==='setup'&&portrait)root.position.y+=.55
   root.updateMatrixWorld(true)
   if(closing&&clap){
     for(const arm of arms)arm.act(t,now,false,false,true)
   }else if(closing){
     const relax=ramp(t,4.35,6.8)
     for(const arm of arms)arm.returnHome(t,now,relax,arm===arms[1])
   }
   else for(const arm of arms)arm.act(t,now,forming,false)
   const {feed,flare}=ignition(t)
   const glow=closing?arrival*(1-ramp(t,2.9,3.6)):forming?feed+flare*3.8:0
   light.current!.intensity=glow*(closing?1.8:35)*(1+.052*Math.sin(now*15))
   light.current!.position.set(0,0,closing?.42:2.91)
   root.visible=alpha!=='0'
 })
 return <>
 <hemisphereLight args={[0xf5f8ff,0xbac4ce,.87]}/>
 <directionalLight position={[-1,5,4]} color="#f5f7ff" intensity={1.54}/>
 <directionalLight position={[3,4,-3]} color="#ffffff" intensity={4.1}/>
 <directionalLight position={[-3,4,-3]} color="#ffffff" intensity={4.1}/>
 <pointLight ref={light} color="#66caff" intensity={0}/>
 <group ref={holder}><primitive object={body}/>
 <RoundedBox args={[1.36,1.36,1.36]} radius={.026} position={[-.15,2.706,-.028]}><meshStandardMaterial color="#34393f" roughness={.68} metalness={.16}/></RoundedBox></group>
 <Fusion mode={mode} time={time} tips={tips}/>
 </>
}
export function Cinema(props:Props){
 return <div className={'cinema '+props.mode+'-shot '+(props.visible?'show':'hide')}>
 <Canvas orthographic camera={{position:[0,0,12],near:.01,far:50}} dpr={props.mode==='play'?.1:[1,[1.15,1.55,2][props.quality]]} gl={{antialias:true,powerPreference:"default"}}
   frameloop={props.mode==='play'?'never':props.mode==='setup'?'demand':'always'}>
 <Suspense fallback={null}><Figure {...props}/></Suspense></Canvas></div>
}
