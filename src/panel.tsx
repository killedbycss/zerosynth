import {useLayoutEffect,useState,useRef} from 'react'
import {choices} from './setup'

export function Arrow({left=false}:{left?:boolean}){
 return <svg aria-hidden="true" className="arrow" viewBox="0 0 32 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
  <path transform={left?'translate(32 0) scale(-1 1)':undefined} d="M2 8H30M25 3L30 8L25 13"/>
 </svg>
}
const labels=['','','','Интерфейс','Качество','Фон','Цикл']
export const paths={
 play:'M6 3L19 12L6 21Z',
 restart:'M5 10a7.5 7.5 0 1 1 1.2 7 M5 4v6h6',
 end:'M4 20 20 4 M7 4h13v13',
 camera:'M3 6H16V18H3ZM16 10L21 7V17L16 14',
 more:'M21 12H3M8 7L3 12 8 17'
}
function Icon({name}:{name:keyof typeof paths}){
 return <i><svg viewBox="0 0 24 24" width="52%" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg></i>
}
type Props={camera:boolean;toggleCamera:()=>void;options:number[];option:(i:number,v:number)=>void;resume:()=>void;start:()=>void;finish:()=>void}
// One horizontal drag advances one value. Suppress the click synthesized
// on release, while leaving taps and vertical panel scrolling alone.
function useSwipe(){
 const start=useRef<{x:number,y:number,id:number}|null>(null)
 const consumed=useRef(false)
 return (step:(d:number)=>void)=>({
   onPointerDown:(e:React.PointerEvent)=>{
     if(e.button||!e.isPrimary)return
     consumed.current=false
     start.current={x:e.clientX,y:e.clientY,id:e.pointerId}
   },
   onPointerMove:(e:React.PointerEvent)=>{
     const p=start.current
     if(!p||p.id!==e.pointerId)return
     const dx=p.x-e.clientX,dy=p.y-e.clientY
     if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)*1.35)return
     e.currentTarget.setPointerCapture(e.pointerId)
     if(Math.abs(dx)<28)return
     consumed.current=true;start.current=null
     step(Math.sign(dx))
   },
   onPointerUp:()=>{start.current=null},
   onPointerCancel:()=>{start.current=null},
   onClickCapture:(e:React.MouseEvent)=>{
     if(consumed.current&&e.detail){e.stopPropagation();e.preventDefault()}
     consumed.current=false
   }
 })
}
export function PausePanel({camera,toggleCamera,options,option,resume,start,finish}:Props){
 const [expanded,open]=useState(-1)
 const panel=useRef<HTMLElement>(null)
 const wheel=useRef({time:0,amount:0,row:-1})
 const swipe=useSwipe()
 useLayoutEffect(()=>{panel.current?.querySelector('button')?.focus()},[])
 return <section ref={panel} className="panel" aria-label="Пауза" onKeyDown={e=>{
   if(e.key==='Escape'&&expanded>=0){e.stopPropagation();open(-1)}
 }}>
 <div className="panel-list">
 <button onClick={resume}>Продолжить <Icon name="play"/></button>
 <button onClick={start}>Начать заново <Icon name="restart"/></button>
 <button onClick={finish}>Завершить <Icon name="end"/></button>
 <button aria-pressed={camera} onClick={toggleCamera}>{camera?'Выключить камеру':'Жесты · камера'} <Icon name="camera"/></button>
 {[3,6,4,5].map(i=>{
   const active=expanded===i,values=choices[i]
   const shift=(d:number)=>{feedback();option(i,(options[i]+values.length+d)%values.length)}
   return <div key={i} className="setting-row" data-open={active}
    onPointerEnter={e=>{if(e.pointerType==='mouse')open(i)}}
    onPointerLeave={e=>{if(e.pointerType==='mouse')open(-1)}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))open(row=>row===i?-1:row)}}
    onWheel={e=>{
      if(!active)return
      const w=wheel.current,now=performance.now()
      const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
      if(w.row!==i||now-w.time>350||w.amount*d<0)w.amount=0
      w.row=i;w.amount+=d*(e.deltaMode?30:1)
      if(Math.abs(w.amount)>24&&now-w.time>220){shift(Math.sign(d));w.time=now;w.amount=0}
    }}
    {...swipe(d=>{open(i);shift(d)})}
    onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();open(i);shift(e.key==='ArrowRight'?1:-1)}}}>
    <button className="setting-toggle" aria-expanded={active} aria-label={labels[i]+', '+values[options[i]]}
      onClick={()=>{feedback();open(i)}}><span>{labels[i]}<em>{values[options[i]]}</em></span><Icon name="more"/></button>
    <div className="switch-pocket" inert={!active}>
      <button aria-label={labels[i]+' назад'} onClick={()=>shift(-1)}><Arrow left/></button>
      <span aria-live="polite"><small>{labels[i]}</small><strong key={options[i]}>{values[options[i]]}</strong></span>
      <button aria-label={labels[i]+' вперёд'} onClick={()=>shift(1)}><Arrow/></button>
    </div>
   </div>
 })}
 </div></section>
}

export function feedback(){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)navigator.vibrate?.(8)
}

export function PhaseSelector({phase,title,advance,focus,finish}:{phase:number,title:string,advance:(n:number)=>void,focus:()=>void,finish:()=>void}){
 const [end,setEnd]=useState(false)
 const swipe=useSwipe(),last=useRef(-Infinity)
 useLayoutEffect(()=>{setEnd(false)},[phase])
 const final=end&&phase===6
 function step(d:number){
   feedback()
   if(final){setEnd(false);if(d>0)advance(0);return}
   if(phase===6&&d>0){setEnd(true);return}
   setEnd(false);advance(phase+d)
 }
 return <nav className="phase switch-pocket" aria-label="Цикл Солнца"
 onWheel={e=>{
   const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
   if(delta&&performance.now()-last.current>290){last.current=performance.now();step(Math.sign(delta))}
 }} {...swipe(step)}
 onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.stopPropagation();step(e.key==='ArrowLeft'?-1:1)}}}>
 <button aria-label="Предыдущая стадия" onClick={()=>step(-1)}><Arrow left/></button>
 <button onClick={final?finish:focus}><span aria-live="polite"><small>{final?'Завершить игру':'Цикл Солнца'}</small><strong key={final?'end':phase}>{final?'Финал':title}</strong></span></button>
 <button aria-label="Следующая стадия" onClick={()=>step(1)}><Arrow/></button>
 </nav>
}
