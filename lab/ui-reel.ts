import {ramp} from '../src/motion'
import {categories,choices} from '../src/setup'
import {paths} from '../src/panel'

export async function fonts(){
 for(const [name,file] of [['Bebas','bebas'],['Inter','inter-cyrillic'],['Inter','inter-latin']]){
   document.fonts.add(await new FontFace(name,'url(/fonts/'+file+'.woff2)').load())
 }
}
export function drawMenu(c:CanvasRenderingContext2D,w:number,h:number,scene:string,t:number){
 const dark=scene==='dark',setup=scene==='setup',k=h/(setup?750:610)
 c.setTransform(1,0,0,1,0,0);c.fillStyle=dark?'#090a0c':'white';c.fillRect(0,0,w,h)
 c.translate(w/2,h/2);c.scale(k,k)
 c.textBaseline='middle'
 const text=(s:string,x:number,y:number,size:number,color='#111',align:CanvasTextAlign='center',font='Inter')=>{
   c.fillStyle=color;c.textAlign=align;c.font=size+'px '+font;c.fillText(s,x,y)
 }
 const rect=(x:number,y:number,b:number,d:number,r:number,color:string)=>{
   c.beginPath();c.roundRect(x,y,b,d,r);c.fillStyle=color;c.fill()
 }
 if(setup){
   const pos=3+ramp(t,.45,1.14)+ramp(t,1.42,2.11)+ramp(t,2.38,3.08)-3*ramp(t,3.53,4.78)
   const selected=Math.round(pos)
   const subtitles=['','','','Выберите, какие элементы управления','Если планеты движутся рывками,','Вместе с фоном меняется','Смена стадии меняет темп']
   const ending=['','','','оставить на экране.','снизьте качество.','освещение системы.','всей системы.']
   for(const side of [-1,1]){
     const items=side>0?categories:choices[selected]
     const centre=side>0?pos:[0,0,0,1,1,0,1][selected]
     for(let j=side>0?-1:0;j<(side>0?11:items.length);j++){
       const offset=j-centre,d=Math.abs(offset)
       if(d>3.7)continue
       c.save()
       c.globalAlpha=Math.max(0,1-.28*d)*(side<0?1-ramp(Math.abs(pos-selected),.12,.5):1)
       c.rotate(side*offset*Math.PI/11.25)
       text(items[(j+items.length)%items.length].toUpperCase(),side*225,0,37,'#111',side>0?'left':'right','Bebas')
       c.restore()
     }
   }
   c.globalAlpha=1-ramp(Math.abs(pos-selected),.12,.5)
   text(subtitles[selected],0,-13,18,'#222','center','Georgia')
   text(ending[selected],0,13,18,'#222','center','Georgia')
   c.globalAlpha=1
   text('НУЛЕВОЙ СИНТЕЗАТОР',0,302,37,'#111','center','Bebas')
   text('Нажмите на название, чтобы начать',0,338,14)
   return
 }
 const pop=ramp(t,0,.5)*(1-ramp(t,3.91,4.38))
 const labels=['Продолжить','Начать заново','Завершить','Жесты · камера','Интерфейс','Цикл','Качество','Фон']
 const icons=[paths.play,paths.restart,paths.end,paths.camera,...Array(4).fill(paths.more)]
 const value=ramp(t,1.37,1.8)+ramp(t,2.03,2.46)+ramp(t,2.72,3.15)
 const active=ramp(t,.79,1.15)*(1-ramp(t,3.4,3.76))
 const values=['','','','','Обычный','Автоматически',choices[4][(1+Math.round(value))%3],dark?'Тёмный':'Белый']
 c.save()
 c.translate(146,190);c.scale(.95+.05*pop,.95+.05*pop);c.translate(-146,-190+(1-pop)*12)
 c.globalAlpha=pop
 c.shadowColor='#09111c21';c.shadowBlur=38*k;c.shadowOffsetY=12*k
 rect(-146,-259,292,450,22,'white')
 c.shadowColor='transparent'
 for(let i=0;i<8;i++){
   const a=ramp(t-i*.033,.025,.45),y=-224+i*50+(i>2?15:0)+(i>3?15:0)+6*(1-a)
   c.save();c.globalAlpha=pop*a
   if(a<1)c.filter='blur('+((1-a)*k*4)+'px)'
   text(labels[i],73,y-(i>3?8:0),15,i===2?'#666':'#111','right')
   if(i>3)text(values[i],73,y+10,12,'#666','right')
   rect(87,y-22,44,44,11,'#111')
   c.save();c.translate(97,y-12);c.strokeStyle='white';c.lineWidth=1.65;c.lineJoin='round';c.lineCap='round';c.stroke(new Path2D(icons[i]));c.restore()
   if(i===6&&active){
     rect(87-active*218,y-22,44+218*active,44,11,'#111')
     c.globalAlpha*=ramp(active,.61,1)
     text('Качество',0,y-9,10,'#ccc')
     const slide=value-Math.round(value)
     c.save();c.globalAlpha*=1-Math.abs(slide)*2
     text(values[i],-24*slide,y+7,14,'white');c.restore()
     for(const side of [-1,1]){
       c.save();c.translate(109*side,y);c.scale(side,1)
       c.strokeStyle='white';c.lineWidth=1.3;c.stroke(new Path2D('M-10 0H10 M6 -4L10 0L6 4'));c.restore()
     }
   }
   c.restore()
 }
 c.restore()
 for(const x of [58,109])rect(x-22,207,44,44,11,x===58?'#ededed':dark?'white':'#111')
 text('?',58,230,23)
 c.save();c.translate(109,229);c.rotate(pop*Math.PI/4)
 c.strokeStyle=dark?'#111':'white';c.lineWidth=2;c.stroke(new Path2D('M-9 0H9 M0 -9V9'));c.restore()
}
