import {cues} from '../src/scene/collapse'
export const lab={t:8.2,ship:false,solar:false,stage:4,system:false,blocked:false,avoid:false,inspect:false,size:1,
 fresh:true,playing:true,speed:1,rx:0,ry:0,night:{value:0}}
export const scale=()=>!lab.fresh?1:(lab.ship?[1,1.15,1.25]:[1,1.36,1.5])[lab.size]
const $=(s:string)=>document.querySelector<HTMLElement>(s)!
const bar=document.querySelector('input')!
const periods=[
 [[0,'Вход'],[3,'Перенос'],[10,'Торможение'],[12.685,'Отделение'],[15,'Свободный ход']],
 [[0,'Вход'],[1.6,'Наведение'],[4.84,'Заряд'],[6.86,'Выстрел'],[7.18,'Разлом'],[8,'Распад'],[9.65,'Осколки']],
 [[0,'До перехода'],[1,'Переход'],[4.9,'После перехода']]
] as [number,string][][]
const names=['Туманность','Протозвезда','Молодое Солнце','Зрелое Солнце','Красный гигант','Сброс оболочки','Белый карлик','Чёрная дыра']
export const fromPhase=(i:number)=>i>=6?i-6:i
const stage=$('#stage') as HTMLSelectElement
const hole=$('#hole')
function phases(){
 const collapse=lab.stage>=6
 hole.hidden=!lab.solar
 hole.classList.toggle('on',collapse)
 hole.setAttribute('aria-pressed',String(collapse))
 const entries=names.slice(0,collapse?7:6)
 stage.innerHTML=entries.map((name,i)=>'<option>'+name+' → '+(collapse?names[7]:names[i+1])+'</option>').join('')
 stage.selectedIndex=fromPhase(lab.stage)
}
hole.onclick=()=>{
 lab.stage=lab.stage<6?lab.stage+6:Math.min(5,lab.stage-6)
 lab.t=0;lab.playing=true;update()
}
stage.onchange=()=>{lab.stage=stage.selectedIndex+(lab.stage>=6?6:0);lab.t=0;lab.playing=true;update()}
const index=()=>lab.solar?2:Number(lab.ship)
function update(){
 const i=index()
 phases()
 const source=fromPhase(lab.stage)
 periods[2]=lab.stage>=6?[[0,names[source]],[1,cues[source][0]],[2.5,cues[source][1]],[3.55,'Формирование диска'],[4.9,'Чёрная дыра']]:[[0,'До перехода'],[1,'Переход'],[4.9,'После перехода']]
 bar.max=['21.5','13','6'][i]
 $('#num').textContent='0'+(i+1)+'  /  03'
 $('h1').textContent=['Несущая мир','Разлом','Метаморфозы'][i]
 for(const [name,on] of Object.entries({ship:lab.ship,turtle:!i,sun:lab.solar,old:!lab.fresh,fresh:lab.fresh,inspect:lab.inspect,system:lab.system,avoid:lab.avoid})) $('#'+name).classList.toggle('on',on)
 $('#ticks').innerHTML=periods[i].map(([t,n])=>'<b title="'+n+'" style="left:'+100*t/Number(bar.max)+'%"></b>').join('')
 $('#ticks').querySelectorAll('b').forEach((b,j)=>b.onclick=()=>{lab.t=periods[i][j][0];lab.playing=false})
 $('#speed').textContent=lab.speed+'×'
 $('#size').textContent='Размер '+Math.round(scale()*100)+'%'
 $('#size').hidden=lab.solar||!lab.fresh
 $('#system').hidden=lab.solar||!lab.fresh
 $('#avoid').hidden=!lab.ship||!lab.system
 stage.hidden=!lab.solar
 $('#inspect').textContent=lab.inspect?'Общий план':'Крупный план'
 $('#reset').textContent=lab.solar?'Переходы　 /　↑ ↓':'Потяните для поворота　 /　Сбросить ракурс'
}
export function tick(dt:number){
 $('#ready').hidden=true
 if(lab.playing)lab.t=(lab.t+Math.min(dt,.12)*lab.speed)%Number(bar.max)
 bar.value=String(lab.t)
 bar.style.setProperty('--p',100*lab.t/Number(bar.max)+'%')
 const phase=periods[index()].filter(([t])=>t<=lab.t).at(-1)![1]
 $('#phase').textContent=lab.solar?phase:lab.ship&&lab.blocked?'Нет безопасного маршрута':lab.avoid&&lab.t>=6.85?'Промах':phase+'   ·   Гипатия'
 $('output').textContent=lab.t.toFixed(2)+' / '+bar.max
 $('#play').textContent=lab.playing?'Ⅱ':'▶'
}
function reset(){lab.rx=lab.ry=0}
for(const id of ['ship','turtle','sun'])$('#'+id).onclick=()=>{
 lab.ship=id==='ship';lab.solar=id==='sun';lab.t=0;lab.playing=true;lab.avoid=lab.blocked=false
 if(lab.solar)lab.system=false
 reset();update()
}
for(const id of ['old','fresh'])$('#'+id).onclick=()=>{
 lab.fresh=id==='fresh'
 if(!lab.fresh)lab.system=lab.avoid=false
 update()
}
$('#size').onclick=()=>{lab.size=(lab.size+1)%3;update()}
$('#inspect').onclick=()=>{lab.inspect=!lab.inspect;update()}
$('#system').onclick=()=>{lab.system=!lab.system;lab.avoid=false;update()}
$('#avoid').onclick=()=>{lab.avoid=!lab.avoid;lab.t=0;lab.playing=true;update()}
$('#clean').onclick=()=>document.body.classList.toggle('clean')
$('#theme').onclick=()=>lab.night.value=Number(document.body.classList.toggle('dark'))
$('#again').onclick=()=>{lab.t=0;lab.playing=true}
function next(d:number){
 stage.selectedIndex=(stage.selectedIndex+d+stage.length)%stage.length;stage.dispatchEvent(new Event('change'))
}
$('#reset').onclick=()=>lab.solar?next(1):reset()
const speeds=[.1,.25,.5,1,2]
$('#speed').onclick=()=>{lab.speed=speeds[(speeds.indexOf(lab.speed)+1)%speeds.length];update()}
$('#play').onclick=()=>lab.playing=!lab.playing
bar.oninput=()=>{lab.t=+bar.value;lab.playing=false}
window.onkeydown=e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 const id=({Space:'play',KeyA:'old',KeyB:'fresh',KeyH:'clean',KeyZ:'inspect',Digit1:'turtle',Digit2:'ship',Digit3:'sun'} as Record<string,string>)[e.code]
 if(id){e.preventDefault();$('#'+id).click()}
 if(e.code==='Escape')document.body.classList.remove('clean')
 if(lab.solar&&['ArrowDown','ArrowUp'].includes(e.code)){e.preventDefault();next(e.code==='ArrowDown'?1:-1)}
 if(['ArrowRight','ArrowLeft'].includes(e.code)){e.preventDefault();lab.playing=false;lab.t=Math.min(+bar.max,Math.max(0,lab.t+(e.code==='ArrowRight'?1:-1)/60))}
}
const screen=$('#ink')
screen.onpointerdown=e=>{
 if(document.body.classList.contains('clean')){document.body.classList.remove('clean');return}
 if(!lab.solar){screen.setPointerCapture(e.pointerId);lab.playing=false}
}
screen.onpointermove=e=>{if(screen.hasPointerCapture(e.pointerId)){lab.rx+=e.movementY*.014;lab.ry+=e.movementX*.014}}
screen.ondblclick=reset
// Share a specific frame without persisting UI choices in the game.
const opt=new URLSearchParams(location.search)
lab.ship=opt.get('scene')==='ship'
lab.solar=opt.get('scene')==='sun'
lab.system=opt.has('system')&&!lab.solar
lab.inspect=opt.has('detail')
const phase=Number(opt.get('stage'))
if(opt.has('stage')&&Number.isInteger(phase)&&phase>=0&&phase<7)lab.stage=phase===6?8:phase
if(opt.has('collapse')&&Number.isInteger(+opt.get('collapse')!)&&+opt.get('collapse')!>=0&&+opt.get('collapse')!<7)
 lab.stage=6+Number(opt.get('collapse'))
if(lab.ship||lab.solar)lab.t=0
update()
if(opt.has('t')&&Number.isFinite(Number(opt.get('t')))){
 lab.t=Math.max(0,Math.min(+bar.max,Number(opt.get('t'))))
 lab.playing=false
}

