import {useEffect,useRef} from 'react'
import {useThree} from '@react-three/fiber'
import type {Manifest} from './artifacts'

// Drive the root directly so a frame never waits for a second animation callback.
// A quiet scene only needs to update the slow drift of the photosphere.
export function Cadence({mode,time,quality,moving,events,active,paused,phase,selected,limited}:{
 mode:string,time:React.RefObject<number>,quality:number,moving:boolean,events:Manifest,active:boolean,paused:boolean,
 phase:number,selected:number,limited:React.RefObject<boolean>
}){
 const advance=useThree(s=>s.advance)
 const seconds=useRef(0)
 const until=useRef(0)
 useEffect(()=>{until.current=Math.max(until.current,performance.now()+3100)},[events.gravity,events.dark,phase,selected])
 useEffect(()=>{if(events.delivery)until.current=performance.now()+21600},[events.delivery])
 useEffect(()=>{if(events.impact)until.current=Math.max(until.current,performance.now()+5100)},[events.impact])
 useEffect(()=>{
   if(paused)return
   let id=0,next=0,last=performance.now()
   const tick=(now:number)=>{
     if(mode==='end'&&time.current>3.75&&last>0){
       advance(seconds.current+.016,false)
       return
     }
     id=requestAnimationFrame(tick)
     if(document.hidden||now+.8<next)return
     const busy=active||moving||events.attack>=0||now<until.current
     limited.current=!busy||quality===0
     const interval=1000/(busy?(quality===0?30:60):[10,15,24][quality])
     next=Math.max(now-interval*.45,next)+interval
     seconds.current+=Math.max(0,now-last)/1000
     last=now
     advance(seconds.current,false)
   }
   id=requestAnimationFrame(tick)
   return ()=>cancelAnimationFrame(id)
 },[time,mode,quality,moving,events.attack,active,paused,limited,advance])
 return null
}
