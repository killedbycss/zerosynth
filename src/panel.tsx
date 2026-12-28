import {useLayoutEffect,useState,useRef} from 'react'
import {choices} from './setup'

export function Arrow({left=false}:{left?:boolean}){
 return <svg aria-hidden="true" className="arrow" viewBox="0 0 32 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
  <path transform={left?'translate(32 0) scale(-1 1)':undefined} d="M2 8H30M25 3L30 8L25 13"/>
 </svg>
}
const labels=['','','','Интерфейс','Качество','Фон','Цикл']
const paths={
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
export function PausePanel({camera,toggleCamera,options,option,resume,start,finish}:Props){
 const [expanded,open]=useState(-1)
 const panel=useRef<HTMLElement>(null)
 const wheel=useRef({time:0,amount:0,row:-1})
 const startX=useRef(0)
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
   const shift=(d:number)=>option(i,(options[i]+values.length+d)%values.length)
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
    onTouchStart={e=>{startX.current=e.touches[0].clientX;open(i)}}
    onTouchEnd={e=>{const dx=startX.current-e.changedTouches[0].clientX;if(Math.abs(dx)>30){e.preventDefault();shift(Math.sign(dx))}}}
    onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();open(i);shift(e.key==='ArrowRight'?1:-1)}}}>
    <button className="setting-toggle" aria-expanded={active} aria-label={labels[i]+', '+values[options[i]]}
      onClick={()=>open(i)}><span>{labels[i]}<em>{values[options[i]]}</em></span><Icon name="more"/></button>
    <div className="switch-pocket" inert={!active}>
      <button aria-label={labels[i]+' назад'} onClick={()=>shift(-1)}><Arrow left/></button>
      <span aria-live="polite"><small>{labels[i]}</small><strong key={options[i]}>{values[options[i]]}</strong></span>
      <button aria-label={labels[i]+' вперёд'} onClick={()=>shift(1)}><Arrow/></button>
    </div>
   </div>
 })}
 </div></section>
}
