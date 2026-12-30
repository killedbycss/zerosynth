import React,{useState,useEffect,useEffectEvent,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {phaseWheel} from './phase-wheel'
import {score} from './audio'
import {initialSettings} from './orbit'
import {angleDelta,orbitGeometry,orbitAt} from './orbit'
import {stress} from './performance'
import {System} from './system'
import {Hands} from './hands'
import {TextureLoader} from 'three'
import {useLoader} from '@react-three/fiber'
import {planets,stages,solarTextures} from './space/models'
import {Rotation} from './space/rotation'
import {Setup,defaults,choices} from './setup'
import '@fontsource-variable/lora'
import {Cinema} from './cinema'
import {attackDuration,duration,evaded} from './motion'
import {Arrow,PausePanel,PhaseSelector} from './panel'
import {ArtifactIcons} from './artifacts'
import './style.css'

const all=planets.map((_,i)=>i)
const clamp=(n:number,max:number)=>Math.min(max,Math.max(0,n))
const notes=['Газ и пыль собираются в облако.','В центре облака рождается звезда.','Планеты занимают свои орбиты.','Солнце достигло устойчивой яркости.','Звезда расширяется. Ритм ускоряется.','Внешние слои звезды уходят в пространство.','Остывающее ядро завершает цикл.']
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
type World=ReturnType<typeof initialSettings>[number]
function tune(w:World,v:number){
 const orbit=clamp(v,2)
 return {...w,orbit,spin:orbit && !w.orbit && !w.spin ? .6 : w.spin}
}
function App(){
 const [mode,setMode]=useState<'setup'|'intro'|'play'|'end'>('setup')
 const [loaded,setLoaded]=useState(false)
 const [hero,showHero]=useState(true)
 const [ready,setReady]=useState(false)
 const returned=useRef(false),clapped=useRef(false)
 // The outgoing canvas may still draw while the next scene mounts.
 const filmTime=React.useMemo(()=>({current:mode==='play'?duration.intro:0}),[mode])
 const [delivery,deliver]=useState(0)
 const [impact,hit]=useState(0)
 const [rail,setRail]=useState(false)
 const [options,setOptions]=useState(stress?[1,0,0,1,1,0,0]:defaults)
 const [,level,,display,quality,dark,cycle]=options
 const [worlds,setWorlds]=useState(all)
 const [settings,set]=useState(initialSettings)
 const [phase,setPhase]=useState(0)
 const [cursor,select]=useState(-1)
 const [view,look]=useState<'system'|'sun'|'planet'>('system')
 const [rotations]=useState(()=>all.map(()=>new Rotation()))
 const [angle,turn]=useState(0)
 const [camera,setCamera]=useState(false)
 const [panel,menu]=useState('')
 const [first,teach]=useState(()=>!localStorage.getItem('zs-tutor'))
 const [tip,hint]=useState(false)
 const [armed,armDestroyer]=useState(false)
 const [attack,target]=useState(-1)
 const [notice,say]=useState('')
 const elapsed=useRef(0),event=useRef(0),intercept=useRef(0)
 const [gravity,warp]=useState(1)
 const countdown=useRef(0),blocked=useRef(false)
 const [seconds,remaining]=useState(0)
 const messageTime=useRef(0)
 const [projection,project]=useState(false)
 const projectionTimer=useRef(0)
 useEffect(()=>()=>clearTimeout(projectionTimer.current),[])
 const [hidden,hide]=useState(document.hidden)
 useEffect(()=>{
   const sync=()=>hide(document.hidden)
   document.addEventListener('visibilitychange',sync)
   return ()=>document.removeEventListener('visibilitychange',sync)
 },[])
 const [untouched,resetDock]=useState(true)
 const paused=panel==='pause'||hidden
 const playing=mode==='play'
 useEffect(()=>{resetDock(true)},[playing,display])
 function interact(){if(playing&&!display&&untouched&&!paused)resetDock(false)}
 const sun=view==='sun', overview=view==='system'
 const w=settings[Math.max(cursor,0)]
 const [soundMode,setSoundMode]=useState(()=>Number(localStorage.getItem('zs-audio'))||0)
 const [recording,setRecording]=useState(false)
 const [recordError,setRecordError]=useState(false)
 useEffect(()=>{score.quality(soundMode);localStorage.setItem('zs-audio',String(soundMode))},[soundMode])
 useEffect(()=>{if(mode==='setup')setRecording(false)},[mode])
 async function record(full=false){
   setRecordError(false)
   if(recording){score.export();setRecording(false);return}
   if(full)start()
   try{
     if(await score.record()){setRecording(true);mute(false);menu('')}
   }catch{setRecordError(true);menu('pause')}
 }
 const [muted,mute]=useState(false)
 const [arrived,arrive]=useState(0)
 const waiting=delivery!==arrived&&delivery%10<all.length
 const safe=attack>=0&&evaded(intercept.current,settings[attack].orbit)
 useEffect(()=>()=>score.stop(),[])
 useEffect(()=>{
   score.update({settings,phase,gravity,attack,safe,mode,paused,muted,focus:view==='planet'?cursor:-1,delivery,waiting})
 },[settings,phase,gravity,attack,safe,mode,paused,muted,view,cursor,delivery,waiting])
 function onArrival(id:number){
   if(id!==delivery||!waiting)return
   arrive(id)
   if(settings[id%10]?.present)score.outcome('arrival')
 }
 const present=all.filter(i=>settings[i].present)
 // Decode the first solar plate and maps while the welcome screen is idle.
 useEffect(()=>{
   if(!ready||mode!=='setup')return
   const queue=[solarTextures[0],...planets.map(p=>p.map)]
   const timer=window.setInterval(()=>{
     const file=queue.shift()
     if(file)useLoader.preload(TextureLoader,file)
     else clearInterval(timer)
   },190)
   return ()=>clearInterval(timer)
 },[ready,mode])
 function option(i:number,v:number){if(i===3)armDestroyer(false);setOptions(o=>o.map((x,j)=>i===j?v:x))}
 function dismiss(){teach(false);localStorage.setItem('zs-tutor','1');hint(false)}
 function start(){
   arrive(0)
   score.start().catch(()=>notify('Не удалось загрузить звук. Начните заново.'))
   returned.current=false;clapped.current=false
   armDestroyer(false)
   setLoaded(false)
   set(initialSettings().map((s,i)=>({...tune(s,stress?2:level===0&&worlds.includes(i)?[.5,1,1.5,1][i%4]:0),present:worlds.includes(i)})))
   elapsed.current=event.current=countdown.current=0;warp(1);select(-1);look('system');setPhase(0);deliver(0);hit(0);showHero(true);setMode('intro');target(-1);say('');menu('');turn(0)
 }
 function finish(){target(-1);armDestroyer(false);setCamera(false);showHero(true);deliver(0);menu('');setMode('end');hint(false);look('system');select(-1)}
 function adjust(i:number,key:'orbit'|'spin',value:number){
   if(i<0||!settings[i].present)return
   if(view==='system'||cursor===i)select(i)
   if(key==='orbit'&&view==='planet'&&cursor===i){
     project(true)
     clearTimeout(projectionTimer.current)
     projectionTimer.current=window.setTimeout(()=>project(false),1650)
   }
   if(key==='orbit'&&value>0&&(tip||first))dismiss()
   set(prev=>prev.map((s,k)=>k!==i?s:key==='orbit'?tune(s,value):{...s,spin:clamp(value,1)}))
 }
 function advance(n:number,automatic=false){
   if(!automatic&&gravity!==1)warp(1)
   elapsed.current=0
   setPhase((n+7)%7)
 }
 function choose(i:number){
   if(armed&&attack<0){select(i);launch(i);return}
   if(!overview||cursor===i)look('planet')
   select(i)
 }
 function back(){look('system');menu('')}
 function skip(){
   if(mode==='intro'){setMode('play');hint(level===1&&first&&!!display)}
   else {returned.current=true;setMode('setup')}
 }
 React.useLayoutEffect(()=>{
   // The R3F tree can still draw one intro frame during the React handoff.
   // Keep that frame at the complete system, including when skipping.
   filmTime.current=mode==='play'?duration.intro:mode==='setup'&&returned.current?duration.end:0
   if(mode==='play'||!ready||(mode==='intro'&&!loaded)||(mode==='setup'&&returned.current))return
   let frame=0
   let last=performance.now()
   function run(now:number){
     const before=filmTime.current
     filmTime.current=reduced?duration[mode]:filmTime.current+Math.min(.12,Math.max(0,now-last)/1000)
     if(!reduced&&(mode==='intro'||mode==='end'))score.film(mode,before,filmTime.current)
     last=now
     if(filmTime.current<duration[mode])frame=requestAnimationFrame(run)
     else if(mode!=='setup')skip()
   }
   frame=requestAnimationFrame(run)
   return ()=>cancelAnimationFrame(frame)
 },[mode,ready,loaded])
 useEffect(()=>{setRail(false)},[view,display])
 function notify(text:string){messageTime.current=4;say(text)}
 function launch(i:number){
   armDestroyer(false)
   if(i<0||attack>=0||!settings[i]?.present)return
   if(present.length<2){notify('Последняя планета защищена');return}
   if(!overview)back()
   blocked.current=false
   intercept.current=settings[i].orbit
   countdown.current=attackDuration+(overview?0:.86);remaining(attackDuration)
   target(i)
 }
 function toggleAim(){
   if(attack>=0)return
   if(present.length<2){notify('Последняя планета защищена');return}
   if(!overview)back()
   hint(false);say('');armDestroyer(!armed)

 }
 function shiftOrbit(step:number){
   if(!present.length)return
   if(sun)back()
   const current=present.indexOf(cursor)
   select(present[current<0?(step>0?0:present.length-1):(current+step+present.length)%present.length])
 }
 function bring(){
   if(waiting){notify('Черепаха ещё в пути');return}
   armDestroyer(false)
   const i=all.find(i=>!settings[i].present)
   if(!overview)back()
   if(i===undefined){deliver(n=>(Math.floor(n/10)+1)*10+8);notify('Все планеты уже на орбитах');return}
   deliver(n=>(Math.floor(n/10)+1)*10+i)
   set(prev=>prev.map((s,k)=>k===i?{...tune(s,s.orbit||1),present:true}:s))
   notify('Черепаха несёт планету · '+planets[i].name)
 }
 function changeTime(){
   armDestroyer(false)
   if(view==='planet')back()
   const next=gravity===1 ? .5 : gravity===.5 ? 2 : 1
   warp(next)
   notify(next===1?'Обычный ход времени':'Чёрная дыра · скорость системы ×'+next)
 }
 const tickClock=useEffectEvent(()=>{
     if(messageTime.current>0&&!--messageTime.current)say('')
     if(cycle&&++elapsed.current>=45){
       if(phase===6&&cycle===1)finish()
       else advance(phase+1,true)
     }
     if(level!==3||!options[0])return
     const tick=++event.current%60
     if(tick===22&&present.length>1&&attack<0&&!armed)launch(present[Math.floor(Math.random()*present.length)])
     if(tick===48&&present.length<all.length)bring()
 })
 const flightTick=useEffectEvent((dt:number)=>{
     const before=Math.ceil(countdown.current)
     countdown.current=Math.max(0,countdown.current-dt)
     if(Math.ceil(countdown.current)!==before)remaining(Math.min(attackDuration,Math.ceil(countdown.current)))
     if(attack>=0&&countdown.current<=0){
       score.outcome(blocked.current?'blocked':evaded(intercept.current,settings[attack].orbit)?'miss':'hit')
       if(blocked.current)notify('Атака отменена · траектория перекрыта')
       else if(!evaded(intercept.current,settings[attack].orbit)){
         set(prev=>prev.map((s,i)=>i===attack?{...tune(s,0),present:false}:s))
         if(cursor===attack){select(-1);back()}
         hit(n=>n+1)
         notify('Разрушитель уничтожил планету · '+planets[attack].name)
       }else notify('Разрушитель прошёл мимо')
       target(-1)
     }
 })
 useEffect(()=>{
   if(attack<0||!playing||paused)return
   let previous=performance.now()
   let id=0
   function tick(now:number){
     // Match advanceOrbit's maximum simulation step after a suspended tab.
     if(!document.hidden&&now>previous)flightTick(Math.min(.12,(now-previous)/1000))
     previous=now
     if(countdown.current>0)id=requestAnimationFrame(tick)
   }
   id=requestAnimationFrame(tick)
   return ()=>cancelAnimationFrame(id)
 },[attack,playing,paused])
 useEffect(()=>{
   if(!playing||paused)return
   const timer=setInterval(()=>tickClock(),1000)
   return ()=>clearInterval(timer)
 },[playing,paused])
 useEffect(()=>{
   if(!playing||!first||level!==0)return
   const t=setTimeout(dismiss,6500);return ()=>clearTimeout(t)
 },[playing,first,level])
 useEffect(()=>{
   function key(e:KeyboardEvent){
     if(!playing||e.metaKey||e.ctrlKey||e.defaultPrevented)return
     if(e.code==='KeyR'&&!e.repeat&&!e.altKey){void record(e.shiftKey);return}
     if(e.code==='KeyM'&&!e.repeat){mute(v=>!v);return}
     if(e.altKey){
       if(!paused&&/^Digit[123]$/.test(e.code)){
         e.preventDefault()
         if(!e.repeat){interact();[toggleAim,bring,changeTime][Number(e.code.slice(-1))-1]()}
       }
       return
     }
     interact()
     if(e.key==='Escape'){if(armed){armDestroyer(false);return}if(tip){dismiss();return}if(panel)menu('');else if(!overview)back();else menu('pause');return}
     if(paused)return
     if(e.code==='KeyG')setCamera(value=>!value)
     if(e.code==='KeyS')advance(phase+(e.shiftKey?-1:1))
     if(e.code==='KeyA')option(6,cycle?0:1)
     if(e.key==='0'){armDestroyer(false);look('sun');return}
     if(/^[1-7]$/.test(e.key)&&settings[+e.key-1].present){
       if(!e.repeat){choose(+e.key-1);if(!armed)look('planet')}
       return
     }
     if(e.key==='Enter'&&cursor>=0&&e.target===document.body)look('planet')
     if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-'].includes(e.key))return
     e.preventDefault()
     if(e.key==='ArrowUp'||e.key==='ArrowDown'){shiftOrbit(e.key==='ArrowUp'?1:-1);return}
     const i=present.includes(cursor)?cursor:present[0]
     if(i===undefined)return
     if(sun)back()
     if(e.key.startsWith('Arrow'))adjust(i,'spin',settings[i].spin+(e.key==='ArrowRight'?.05:-.05))
     else adjust(i,'orbit',settings[i].orbit+(e.key==='-'?-.25:.25))
   }
   window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 })
 const drag=useRef<{x:number,y:number,spin:number,orbit:number}|null>(null)
 const orbitalDrag=useRef<{i:number,start:number,last:number,total:number,moved:boolean}|null>(null)
 const blockClick=useRef(false)
 const orbitTap=useRef({index:-1,at:-Infinity})
 function pointerAngle(e:React.PointerEvent<HTMLDivElement>){
   const {left,top,width,height}=e.currentTarget.getBoundingClientRect()
   return orbitGeometry(width,height).angle(e.clientX-left-width/2,e.clientY-top-height/2)
 }
 const spread=useRef(0)
 const [hover,setHover]=useState(-1)
 function clearHover(){setHover(-1)}
 useEffect(clearHover,[view,mode,panel,attack,phase])
 function hoverOrbit(e:React.PointerEvent<HTMLDivElement>){
   if(!overview||paused||!playing||e.buttons||e.pointerType==='touch')return
   const rect=e.currentTarget.getBoundingClientRect()
   const x=e.clientX-rect.left,y=e.clientY-rect.top
   const id=(e.target as HTMLElement).closest<HTMLElement>('[data-world]')?.dataset.world
   const i=id===undefined?orbitAt(x-rect.width/2,y-rect.height/2,rect.width,rect.height,phase,settings.map(s=>s.present),spread.current):Number(id)<all.length?Number(id):-1
   setHover(i)
 }
 const solarScroll=React.useMemo(phaseWheel,[view,mode,panel])
 const scroll=useRef({time:-Infinity,i:-1,axis:'',amount:0})
 const onScroll=useEffectEvent((e:WheelEvent)=>{
   if(!playing||paused||e.ctrlKey||e.metaKey||!(e.target instanceof Element))return
   if(e.target.closest('.dock,.extras,.phase,.hint,.back')||(!sun&&e.target.closest('.strip')))return
   const overWarning=attack>=0&&e.target.closest('.notice')
   const factor=e.deltaMode===1?32:e.deltaMode===2?100:1
   const dx=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX
   const dy=e.shiftKey&&!e.deltaX?0:e.deltaY
   const now=performance.now()
   if((sun||overview)&&!overWarning){
     const step=solarScroll(dx*factor,dy*factor,now)
     if(step!==undefined){
       e.preventDefault()
       scroll.current.time=-Infinity
       if(step)advance(phase+step)
       return
     }
   }
   if(sun&&!overWarning)return
   const body=e.target.closest<HTMLElement>('[data-world]')
   const id=body?Number(body.dataset.world):-1
   if(id===all.length)return
   const g=scroll.current
   const fresh=now-g.time>160||!!overWarning&&g.i!==attack
   if(fresh){
     g.i=overWarning?attack:!overview||e.target.closest('.params')?cursor:
       (id>=0?id:hover>=0?hover:attack>=0?attack:cursor)
     g.axis=Math.abs(dx)>Math.abs(dy)?'spin':'orbit'
     g.amount=0
   }
   const i=g.i
   if(i<0||!settings[i]?.present)return
   e.preventDefault()
   g.time=now
   const vertical=g.axis==='orbit'
   const delta=(vertical?-dy:dx)*factor
   if(!delta)return
   if(Math.sign(g.amount)!==Math.sign(delta))g.amount=0
   g.amount+=delta
   const threshold=vertical?65:32
   if(!fresh&&Math.abs(g.amount)<threshold)return
   const step=Math.sign(g.amount)
   g.amount=0
   if(vertical)adjust(i,'orbit',settings[i].orbit+.25*step)
   else adjust(i,'spin',Math.round(settings[i].spin*100+step*5)/100)
 })
 useEffect(()=>{
   const handler=(e:WheelEvent)=>onScroll(e)
   window.addEventListener('wheel',handler,{passive:false})
   return ()=>window.removeEventListener('wheel',handler)
 },[])
 useEffect(()=>{scroll.current.time=-Infinity},[view,attack,panel,mode])
 return <main onClickCapture={e=>{if(e.target instanceof Element&&e.target.closest('button'))score.click()}} onPointerDownCapture={interact} onWheelCapture={interact} data-returned={returned.current} data-ready={ready} data-aim={armed} className={'stage '+(mode==='setup'?'opening-stage':mode)+' ui'+display}>
 <svg width="0" height="0" style={{position:'absolute'}} aria-hidden="true"><defs><clipPath id="squircle" clipPathUnits="objectBoundingBox">
 <path d="M.5 0 C.947 0 1 .053 1 .5 S.947 1 .5 1 0 .947 0 .5 .053 0 .5 0Z"/>
 </clipPath></defs></svg>
 <Cinema clap={clapped.current} quality={quality} mode={mode} time={filmTime} visible={hero} ready={()=>setReady(true)}/>
 {mode==='setup'?<Setup {...{ready,show:showHero,options,update:setOptions,worlds,change:setWorlds,start}}/>:<>
 <div className={'viewer '+view} style={{pointerEvents:paused||!playing?'none':undefined}}
 inert={paused||!playing} onPointerLeave={clearHover}
 onPointerDownCapture={e=>{
   clearHover()
   blockClick.current=false
   if(!overview||paused||!e.isPrimary||e.button!==0)return
   const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button.body')
   if(!button)return
   const i=Number(button.dataset.world)
   button.setPointerCapture(e.pointerId)
   orbitalDrag.current={i,start:settings[i].orbit,last:pointerAngle(e),total:0,moved:false}
 }}
 onClickCapture={e=>{
   if(blockClick.current&&e.detail){e.stopPropagation();blockClick.current=false;return}
   if(!overview||(e.target as Element).closest('button'))return
   const r=e.currentTarget.getBoundingClientRect()
   const i=orbitAt(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width,r.height,phase,settings.map(s=>s.present),spread.current)
   if(i>=0){
     if(armed){choose(i);return}
     select(i)
     const now=performance.now()
     if(e.detail>=2||(orbitTap.current.index===i&&now-orbitTap.current.at<360))look('planet')
     orbitTap.current={index:i,at:now}
   }else {select(-1);orbitTap.current.index=-1}
 }}
 onPointerDown={e=>{
   if(overview)return
   e.currentTarget.setPointerCapture(e.pointerId)
   drag.current={x:e.clientX,y:e.clientY,spin:w.spin,orbit:w.orbit}
 }} onPointerMove={e=>{
   hoverOrbit(e)
   const orbit=orbitalDrag.current
   if(orbit){
     const angle=pointerAngle(e)
     orbit.total+=angleDelta(orbit.last,angle)
     orbit.last=angle
     if(Math.abs(orbit.total)>.06)orbit.moved=true
     if(orbit.moved){
       blockClick.current=true
       const speed=clamp(orbit.start+Math.round(orbit.total/.16)*.25,2)
       if(speed!==settings[orbit.i].orbit)adjust(orbit.i,'orbit',speed)
     }
     return
   }
   const d=drag.current;if(!d)return
   if(sun){turn(a=>a+e.movementX*.01);return}
   const dx=e.clientX-d.x,dy=d.y-e.clientY
   if(Math.abs(dx)>Math.abs(dy))adjust(cursor,'spin',d.spin+dx/240)
   else adjust(cursor,'orbit',d.orbit+Math.round(dy/28)*.25)
 }} onPointerUp={()=>{drag.current=null;orbitalDrag.current=null}}
 onPointerCancel={()=>{drag.current=null;orbitalDrag.current=null}}>
 <System loaded={()=>setLoaded(true)} mode={mode} time={filmTime} railVisible={!!display||rail} events={{onArrival,attack,countdown,blocked,safe:attack>=0&&evaded(intercept.current,settings[attack].orbit),delivery,gravity,impact,dark:dark===1}} spread={spread} projection={projection} paused={paused} quality={quality} cursor={hover>=0?hover:attack>=0?attack:cursor} settings={settings} phase={phase} open={choose} openSun={()=>{armDestroyer(false);look('sun')}} back={back} target={view} index={Math.max(0,cursor)} angle={angle} rotations={rotations}/>
 </div>
 {!playing?<div className="film"><button onClick={skip}>Пропустить</button></div>:<>
 <Hands quality={quality} enabled={camera&&!hidden} failed={()=>setCamera(false)} paused={paused} action={a=>{
   if(paused)return
   interact()
   if(a==='clap'){clapped.current=true;finish();return}
   if(a.kind==='phase'){advance(phase+a.step);return}
   const i=present.includes(cursor)?cursor:present[0]
   if(a.kind==='select'){
     shiftOrbit(a.step)
   }else if(i!==undefined){
     if(sun)back()
     adjust(i,'orbit',settings[i].orbit+a.step*.25)
   }
 }}/>
 {!overview&&<button className="back sq" aria-label="К системе" onClick={back}><Arrow left/></button>}

 {(!overview||cursor>=0)&&display>0&&<section className="name"><h2 key={cursor}>{sun?(gravity===1?'Солнце':'Чёрная дыра'):planets[cursor].name}</h2>{sun?(gravity===1?notes[phase]:'Ход времени ×'+gravity):'Орбита '+String(cursor+1).padStart(2,'0')+' / 07'}</section>}
 {sun&&display>0&&<button className="params label" onClick={()=>option(6,(cycle+1)%3)}>{choices[6][cycle]}</button>}
 {!sun&&cursor>=0&&display>0&&<section className={overview?'params overview-controls':'params'}>
 {(['orbit','spin'] as const).map((k,i)=><label key={k}>{i?'Вращение вокруг оси':'Скорость орбиты'}
 <small>{i?Math.round(w.spin*100)+'%':w.orbit+'×'}</small>
 <input type="range" min="0" max={i?1:2} step={i ? .01 : .25} value={w[k]} onChange={e=>adjust(cursor,k,+e.target.value)}/></label>)}</section>}
 {!overview&&(sun||present.length>1)&&<nav className={sun?"strip":"strip planet-strip"} onPointerEnter={()=>setRail(true)} onPointerLeave={()=>setRail(false)} onFocus={()=>setRail(true)} onBlur={()=>setRail(false)} aria-label={sun?'Стадии Солнца':'Планеты'}>{(sun?stages.map((_,i)=>i):present).map(i=>{
   const title=sun?stages[i].name:planets[i].name
   return <button key={i} aria-label={title} title={display>0?title:undefined} aria-current={sun?phase===i:cursor===i} onClick={()=>sun?advance(i):select(i)}></button>
 })}</nav>}
 {display>0&&<PhaseSelector phase={phase} title={stages[phase].name} advance={advance} focus={()=>{armDestroyer(false);look('sun')}} finish={finish}/>}
 {display>0&&<div className="extras"><ArtifactIcons/>
 <button className="sq" title={armed?'Отменить наведение':'Разрушитель · выбрать цель'} data-armed={armed} disabled={attack>=0} onClick={toggleAim}><span className="sr-only">Разрушитель</span></button>
 <button className="sq" title="Черепаха · добавить планету" onClick={bring}><span className="sr-only">Черепаха</span></button>
 <button className="sq" title="Чёрная дыра · изменить ход времени" aria-pressed={gravity!==1} onClick={changeTime}><span className="sr-only">Чёрная дыра</span></button>{gravity!==1&&<small>×{gravity}</small>}
 </div>}
 {(armed||notice||attack>=0)&&<button className="notice" onClick={()=>{if(armed)armDestroyer(false);else if(attack>=0){back();select(attack)}else say('')}}>{attack>=0?'Разрушитель · '+planets[attack].name+' · '+seconds+' с · '+(evaded(intercept.current,settings[attack].orbit)?'вне траектории':'измените скорость + / −'):armed?'Разрушитель · выберите планету или нажмите 1–7':notice}</button>}
 {tip&&<aside className="hint"><header>Управление<button aria-label="Закрыть подсказку" onClick={dismiss}><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 3L13 13M3 13L13 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></button></header><p>{matchMedia('(pointer:coarse)').matches?(sun?'Коснитесь стадии в нижнем ряду.':overview?'Коснитесь планеты для выбора, ещё раз для приближения.':'Ведите вверх или вниз для смены ритма, в стороны для вращения.'):<>1–7 · планеты &nbsp; 0 · Солнце<br/>↑ ↓ · выбор орбиты &nbsp; + − · скорость<br/>← → · вращение вокруг оси<br/>Option / Alt + 1 · Разрушитель<br/>Option / Alt + 2 · Черепаха<br/>Option / Alt + 3 · Чёрная дыра<br/>G · жесты</>}</p></aside>}
 <div className={'dock '+((!display&&untouched)||panel||tip?'visible':'')}>
 {panel&&<PausePanel soundMode={soundMode} setSoundMode={setSoundMode} recording={recording} record={record} recordError={recordError} muted={muted} toggleSound={()=>mute(v=>!v)} camera={camera} toggleCamera={()=>{setCamera(v=>!v);menu('')}} options={options} option={option} resume={()=>menu('')} start={start} finish={finish}/>}
 <button className="sq" aria-label="Справка" aria-expanded={tip} onClick={()=>{menu('');if(tip)dismiss();else hint(true)}}>?</button>
 <button className="sq black" aria-label={panel?'Закрыть меню':'Меню'} aria-expanded={!!panel} onClick={()=>{hint(false);menu(panel?'':'pause')}}><span className="plus" aria-hidden="true"/></button>
 </div>
 {paused&&<div className="veil" onClick={()=>menu('')}/>}
 </>}
 </>}
 </main>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
