import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useMemo} from 'react'
import type {Manifest} from './artifacts'
import {FrameBudget} from './frame-budget'
export const showFps=new URLSearchParams(location.search).has('fps')
export const stress=import.meta.env.DEV&&new URLSearchParams(location.search).has('stress')

// Dev-only, opt-in workload. Encode only the WebGL surface and discard each
// chunk. Exercise the local hand detector with synthetic video, never a camera.
function loadTest(canvas:HTMLCanvasElement){
 const stream=canvas.captureStream(60)
 const rec=new MediaRecorder(stream,{videoBitsPerSecond:6000000})
 const worker=new Worker('./workers/hand-tracking.js')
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

export function FrameStats({limited,quality,change,playing,events}:{limited:React.RefObject<boolean>;events:Manifest;quality:number;change:(level:number)=>void;playing:boolean}){
 const gl=useThree(s=>s.gl)
 const aa=useMemo(()=>showFps?gl.getContext().getParameter(gl.getContext().SAMPLES):0,[gl])
 const log=useMemo(()=>({attack:-1,gravity:1,impact:0,delivery:0,collapse:0,debris:0,swim:0,
   windows:new Map<string,{frames:number,seconds:number}>()}),[playing])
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
   if(playing&&!limited.current){
     const level=sample.budget.sample(dt)
     if(level!==undefined)change(level)
   }
   if(!showFps&&!stress)return
   if(playing&&showFps){
     if(events.gravity!==log.gravity){
       if(events.gravity===1||log.gravity===1){log.collapse=3;log.windows.delete('коллапс')}
       log.gravity=events.gravity
     }
     if(events.attack!==log.attack){
       if(events.attack>=0)for(const name of ['портал','полёт','удар'])log.windows.delete(name)
       log.attack=events.attack
     }
     if(events.impact!==log.impact){log.impact=events.impact;log.debris=5;log.windows.delete('распад')}
     if(events.delivery!==log.delivery){log.delivery=events.delivery;log.swim=21.5;log.windows.delete('черепаха')}
     const left=events.countdown.current
     const name=log.collapse>0?'коллапс':events.attack>=0?(left>5.8?'портал':left>1.25?'полёт':'удар'):
       log.debris>0?'распад':log.swim>0?'черепаха':'обзор'
     const bucket=log.windows.get(name)??{frames:0,seconds:0}
     bucket.frames++;bucket.seconds+=dt
     log.windows.set(name,bucket)
     log.collapse-=dt;log.swim-=dt;log.debris-=dt
   }
   sample.dts.push(dt)
   sample.seconds+=dt
   if(sample.seconds<2)return
   const label=document.getElementById('fps')
   const frames=sample.dts.length
   const p95=sample.dts.sort((a,b)=>a-b)[Math.floor((frames-1)*.95)]*1000
   if(label)label.textContent=(frames/sample.seconds).toFixed(1)+' FPS · p95 '+p95.toFixed(1)+' ms · '+gl.domElement.width+' × '+gl.domElement.height+' · MSAA ×'+aa+sample.report()+Array.from(log.windows,([name,b])=>' · '+name+' '+(b.frames/b.seconds).toFixed(1)).join('')
   sample.seconds=sample.dts.length=0
 })
 return null
}
