import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useMemo} from 'react'
import {FrameBudget} from './budget'
export const showFps=new URLSearchParams(location.search).has('fps')
export const stress=import.meta.env.DEV&&new URLSearchParams(location.search).has('stress')

// Dev-only, opt-in workload. Encode only the WebGL surface and discard each
// chunk. Exercise the local hand detector with synthetic video, never a camera.
function loadTest(canvas:HTMLCanvasElement){
 const stream=canvas.captureStream(60)
 const rec=new MediaRecorder(stream,{videoBitsPerSecond:6000000})
 const worker=new Worker('./src/hand-worker.js')
 const test=new OffscreenCanvas(640,480)
 const ctx=test.getContext('2d')!
 let timer=0,processed=0,encoded=0,issue=''
 worker.onerror=e=>{issue=e.message}
 rec.ondataavailable=e=>{if(e.data.size)encoded++}
 rec.start(1000)
 worker.onmessage=({data})=>{
   if(data.error){issue=data.error;return}
   if(data.landmarks)processed++
   timer=window.setTimeout(()=>{
     const time=performance.now()
     ctx.fillStyle='#888'
     ctx.fillRect(0,0,640,480)
     ctx.fillStyle='#ddd'
     for(let i=0;i<5;i++)ctx.fillRect(220+i*36+Math.sin(time/700)*90,125+i*5,28,170)
     const frame=test.transferToImageBitmap()
     worker.postMessage({frame,time},[frame])
   },35)
 }
 return {
   report:()=> ' · кодирование '+encoded+' · детектор '+processed+' '+issue,
   stop(){clearTimeout(timer);worker.terminate();rec.stop();stream.getTracks().forEach(t=>t.stop())}
 }
}

export function FrameStats({quality,change,playing}:{quality:number;change:(level:number)=>void;playing:boolean}){
 const gl=useThree(s=>s.gl)
 const aa=useMemo(()=>showFps?gl.getContext().getParameter(gl.getContext().SAMPLES):0,[gl])
 const sample=useMemo(()=>({dts:[] as number[],seconds:0,report:():string=>'',budget:new FrameBudget()}),[quality,playing])
 useEffect(()=>{
   if(stress&&playing){
     const bench=loadTest(gl.domElement)
     sample.report=bench.report
     return ()=>bench.stop()
   }
 },[gl,playing,sample])
 useFrame((_,dt)=>{
   if(!dt||document.hidden||dt>1)return
   if(playing){
     const level=sample.budget.sample(dt)
     if(level!==undefined)change(level)
   }
   if(!showFps&&!stress)return
   sample.dts.push(dt)
   sample.seconds+=dt
   if(sample.seconds<2)return
   const label=document.getElementById('fps')
   const frames=sample.dts.length
   const p95=sample.dts.sort((a,b)=>a-b)[Math.floor((frames-1)*.95)]*1000
   if(label)label.textContent=(frames/sample.seconds).toFixed(1)+' FPS · p95 '+p95.toFixed(1)+' ms · '+gl.domElement.width+' × '+gl.domElement.height+' · MSAA ×'+aa+sample.report()
   sample.seconds=sample.dts.length=0
 })
 return null
}
