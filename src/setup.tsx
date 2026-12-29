import {useState,useRef,useEffect} from 'react'
import {planets} from './space/models'

export const categories=['Аномалии','Сложность','Планеты','Интерфейс','Оптимизация','Фон','Цикл Солнца']
export const choices=[
 ['Выключены','На харде'],['Дзен','С подсказками','Самостоятельно','Хард'],
 ['Все',...planets.map(p=>p.name)],['Нулевой','Обычный'],
 ['Низкое','Среднее','Высокое'],['Белый','Тёмный'],['Вручную','Автоматически','Без финала']
]
const descriptions=[
 ['Аномалии','На харде разрушитель и черепаха появляются сами.'],
 ['Режим игры','Выберите, как будут двигаться планеты.'],
 ['Состав системы','Нажимайте на названия, чтобы добавить или убрать планету.'],
 ['Вид интерфейса','Выберите, какие элементы управления оставить на экране.'],
 ['Качество графики','Если планеты движутся рывками, снизьте качество.'],
 ['Фон','Вместе с фоном меняется освещение системы.'],
 ['Жизнь Солнца','Смена стадии меняет темп всей системы.']
]
const details=[
 ['Спонтанных событий не будет.','В режиме «Хард» меняйте скорость орбиты, чтобы уклониться от разрушителя.'],
 ['Планеты начнут движение сами. По умолчанию цикл бесконечный.','Подсказки помогут запустить первую планету.','Вы сами запускаете планеты и меняете стадии Солнца.','Управляйте планетами и следите за появлением аномалий.'],
 [],
 ['Кнопки появятся при наведении на нижний правый угол.','Стадии Солнца, параметры планет и три артефакта.'],
 ['До 30 кадров в секунду. Снижает разрешение, детализацию газа и нагрузку от камеры.','Разрешение сцены подстраивается под нагрузку. Детализация моделей сохраняется.','До 60 кадров в секунду. Повышенная детализация туманности и плотность пикселей.'],
 ['Мягкий свет на белом фоне.','Контрастное освещение на тёмном фоне.'],
 ['Вы сами переключаете стадии стрелками.','Стадия меняется каждые 45 секунд. После белого карлика наступит финал.','После белого карлика начинается новый цикл.']
]
export const defaults=[1,1,0,1,1,0,1]
function Caption({text}:{text:string}){
 const [shown,setShown]=useState(text)
 useEffect(()=>{
   if(text===shown)return
   const timer=setTimeout(()=>setShown(text),340)
   return ()=>clearTimeout(timer)
 },[text,shown])
 return <span aria-live="polite" style={{opacity:text===shown?1:0,transition:'opacity .31s ease'}}>{shown}</span>
}
function Wheel({items,value,left=false,choose,marked,browse}:{items:string[],value:number,left?:boolean,choose:(i:number)=>void,browse?:(i:number)=>void,marked?:(i:number)=>boolean}){
 // Track absolute positions so wrapping never sends a label through the centre.
 const [position,rotate]=useState(value)
 const last=useRef(-Infinity)
 const start=useRef(0)
 const n=items.length
 const loop=n>=7
 const index=(p:number)=>(p%n+n)%n
 const move=(p:number,click=false)=>{
   if(!loop&&(p<0||p>=n))return
   if(p!==position)navigator.vibrate?.(8)
   rotate(p)
   ;(click?choose:browse??choose)(index(p))
 }
 const positions=loop?Array.from({length:15},(_,i)=>position+i-7):items.map((_,i)=>i)
 return <div className={'wheel '+(left?'left':'right')} onWheel={e=>{
   const now=performance.now()
   const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
   if(!delta)return
   if(now-last.current>305){move(position+Math.sign(delta));last.current=now}
 }} onTouchStart={e=>start.current=e.touches[0].clientY} onTouchEnd={e=>{
   const dy=start.current-e.changedTouches[0].clientY
   if(Math.abs(dy)>30)move(position+Math.sign(dy))
 }} onKeyDown={e=>{
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();move(position+(e.key==='ArrowUp'?-1:1))}
   if(e.key==='Enter'||e.key===' '){e.preventDefault();move(position,true)}
 }}>
 {positions.map(p=>{
   const i=index(p),d=p-position,hidden=Math.abs(d)>3
   return <button key={p} aria-hidden={hidden} tabIndex={d?-1:0} aria-pressed={marked?marked(i):!d} onClick={()=>move(p,true)}
    style={{transform:'rotate('+d*(left?-16:16)+'deg)',opacity:hidden?0:Math.max(.15,1-Math.abs(d)*.28),pointerEvents:hidden?'none':'auto'}}>
    <span style={{animationDelay:(.72+(d+3)*.185)+'s'}}>{marked?.(i)?'· ':''}{items[i]}</span></button>
 })}
 </div>
}
export function Setup({options,update,worlds,change,start,show,ready}:{ready:boolean,show:(v:boolean)=>void,options:number[],update:(v:number[])=>void,worlds:number[],change:(w:number[])=>void,start:()=>void}){
 const [compact,setCompact]=useState(()=>matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1), (max-height: 500px)').matches)
 const sheet=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const mq=matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1), (max-height: 500px)')
   const changeLayout=()=>setCompact(mq.matches)
   mq.addEventListener('change',changeLayout)
   return ()=>mq.removeEventListener('change',changeLayout)
 },[])
 const [category,setCategory]=useState(3)
 const [destination,selectCategory]=useState(3)
 const moving=destination!==category
 useEffect(()=>{
   if(!moving)return
   const timer=setTimeout(()=>setCategory(destination),260)
   return ()=>clearTimeout(timer)
 },[moving,destination])
 const [editing,edit]=useState(false)
 const [preview,peek]=useState(false)
 function previewHero(v:boolean){peek(v);show(v||!editing)}
 const [picked,pick]=useState(false)
 const many=category===2
 const current=options[category]
 const description=moving?descriptions[destination][1]:!picked?descriptions[category][1]:many
   ? (current===0?'Выбрано планет: '+worlds.length+' из '+planets.length+'.':planets[current-1].name+(worlds.includes(current-1)?worlds.length===1?' — последняя планета. Сначала добавьте другую.':' входит в систему. Нажмите, чтобы убрать.':' вне системы. Нажмите, чтобы добавить.'))
   :details[category][current]
 function choose(i:number,categoryIndex=category){
   pick(true)
   if(categoryIndex===2){
     const w=i===0?planets.map((_,k)=>k):worlds.includes(i-1)?worlds.filter(k=>k!==i-1):[...worlds,i-1]
     if(w.length)change(w)
   }
   const next=[...options];next[categoryIndex]=i
   if(categoryIndex===1)next[6]=[2,1,0,1][i]
   update(next)
 }
 if(compact)return <div className={'setup compact '+(ready?'ready':'')}>
   <p className="welcome"><Caption text={ready?'Создайте свою солнечную систему.':'Загружаем персонажа и готовим свет…'}/></p>
   {ready&&<div className="mobile-launch">
     <button className="launch" onClick={start}>Нулевой синтезатор<small>Нажмите, чтобы начать</small></button>
     <button className="configure" onClick={()=>{show(false);sheet.current?.showModal()}}>Настроить</button>
   </div>}
   <dialog onClose={()=>show(true)} ref={sheet} className="mobile-options" aria-label="Настройки синтезатора">
     <header>Настройки<button onClick={()=>sheet.current?.close()}>Готово</button></header>
     {categories.map((title,k)=>k===2?<fieldset key={k}><legend>Планеты · {worlds.length} / {planets.length}</legend>
       {choices[k].map((name,i)=><button key={name} aria-pressed={i===0?worlds.length===planets.length:worlds.includes(i-1)}
        disabled={i>0&&worlds.length===1&&worlds[0]===i-1} onClick={()=>choose(i,k)}>{name}</button>)}
     </fieldset>:<label key={k}>{k===4?'Качество':title}
       <select value={options[k]} onChange={e=>choose(Number(e.target.value),k)}>
         {choices[k].map((name,i)=><option key={name} value={i}>{name}</option>)}
       </select>
     </label>)}
   </dialog>
 </div>
 return <div className={"setup "+(preview?"preview ":"")+(editing?"editing ":"opening ")+(ready?"ready ":"")+(moving?"moving":"")}>
 {editing&&<div className="values" inert={moving||preview}><Wheel key={category} left items={choices[category]} value={options[category]} choose={choose} browse={many?i=>{pick(true);update(options.map((v,k)=>k===2?i:v))}:undefined} marked={many?i=>i?worlds.includes(i-1):worlds.length===planets.length:undefined}/></div>}
 <p className="welcome" aria-hidden={editing&&!preview}><Caption text={!ready?'Загружаем персонажа и готовим свет…':preview?'Всё готово. Нажмите на название, чтобы начать.':'Можно сразу начать игру или настроить синтезатор справа.'}/></p>
 {editing&&<p className="explain" aria-hidden={preview}><Caption text={description}/></p>}
 <Wheel items={categories} value={category} choose={i=>{peek(false);show(false);pick(false);if(!editing)setCategory(i);edit(true);selectCategory(i)}}/>
 <button className="launch" disabled={!ready} onPointerEnter={()=>previewHero(true)} onPointerLeave={()=>previewHero(false)} onFocus={()=>previewHero(true)} onBlur={()=>previewHero(false)} onClick={start}>Нулевой синтезатор<small>Нажмите на название, чтобы начать</small></button>
 </div>
}
