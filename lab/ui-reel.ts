import {ramp} from '../src/motion'
import {categories,choices} from '../src/setup'
import {paths,actionGroups,settingOrder,labels as titles} from '../src/panel'

export async function fonts(){
 for(const [name,file] of [['Bebas','bebas'],['Inter','inter-cyrillic'],['Inter','inter-latin']]){
   document.fonts.add(await new FontFace(name,'url(/fonts/'+file+'.woff2)').load())
 }
}
export function drawMenu(c:CanvasRenderingContext2D,w:number,h:number,scene:string,t:number){
 const wide=scene==='wide',dark=wide||scene==='dark',setup=scene==='setup',k=h/(setup?750:wide?630:760)
 c.setTransform(1,0,0,1,0,0);c.fillStyle=wide?'#000':dark?'#090a0c':'white';c.fillRect(0,0,w,h)
 c.translate(w/2,h/2);c.scale(k,k)
 c.textBaseline='middle'
 const text=(s:string,x:number,y:number,size:number,color='#111',align:CanvasTextAlign='center',font='Inter')=>{
   c.fillStyle=color;c.textAlign=align;c.font=size+'px '+font;c.fillText(s,x,y)
 }
 const rect=(x:number,y:number,b:number,d:number,r:number|number[],color:string)=>{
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
 c.save()
 if(wide){
   c.translate(-247,0)
   c.scale(1.26,1.26)
   c.translate(0,309)
 }
 const pinch=t>2.3
 c.globalAlpha=ramp(t,0,.34)*(1-ramp(t,4,4.38))*ramp(Math.abs(t-2.3),0,.22)
 const width=pinch?286:386
 rect(-width/2,-331,width,44,16,wide?'#202020':'#111')
 text(pinch?'Щипок вверх или вниз · выбор орбиты':'Разрушитель · Гипатия · '+Math.ceil(8-t)+' с · измените скорость + / −',pinch?16:0,-308,12,'white')
 if(pinch){
   c.translate(-131,-325+4*Math.sin(4*t));c.scale(.77,.77);c.strokeStyle='white';c.lineWidth=2
   c.stroke(new Path2D('M11 38 5 26Q3 21 7 19L14 15Q17 13 18 16L12 22H19L17 10Q15 5 12 9L8 15Q4 15 5 11L10 5Q16 0 21 6L27 20V30L23 38Z M32 10V32M29 13L32 10L35 13M29 29L32 32L35 29'))
 }
 c.restore()
 if(wide)c.translate(269,4)
 const pop=ramp(t,0,.5)*(1-ramp(t,3.91,4.38))
 const actions=actionGroups.flat()
 const labels=[...actions.map(a=>a.label),...settingOrder.map(i=>titles[i])]
 const icons=[...actions.map(a=>paths[a.icon]),...settingOrder.map(()=>paths.more)]
 const value=ramp(t,1.37,1.8)+ramp(t,2.03,2.46)+ramp(t,2.72,3.15)
 const active=ramp(t,.79,1.15)*(1-ramp(t,3.4,3.76))
 const values=settingOrder.map(i=>choices[i][i===4?(1+Math.round(value))%3:i===3||i===5&&dark?1:0])
 c.translate(0,23)
 c.save()
 c.translate(146,190);c.scale(.95+.05*pop,.95+.05*pop);c.translate(-146,-190+(1-pop)*12)
 c.globalAlpha=pop
 c.shadowColor='#09111c21';c.shadowBlur=wide?0:38*k;c.shadowOffsetY=12*k
 rect(-146,-297,292,488,22,'white')
 c.shadowColor='transparent'
 for(let i=0;i<labels.length;i++){
   const j=i-actions.length,action=j<0,group=i<actionGroups[0].length?0:1
   const a=ramp(t-i*.033,.025,.45),y=(action?-263+i*46+group*19:6+j*50)+6*(1-a)
   c.save();c.globalAlpha=pop*a
   if(a<1&&!wide)c.filter='blur('+((1-a)*k*4)+'px)'
   if(action){
     const top=i===0||i===actionGroups[0].length?12:3
     const bottom=i===actionGroups[0].length-1||i===actions.length-1?12:3
     rect(-131,y-22,262,44,[top,top,bottom,bottom],'#f3f3f4')
   }
   text(labels[i],action?-117:73,y-(action?0:8),15,actions[i]?.icon==='end'?'#666':'#111',action?'left':'right')
   if(!action){text(values[j],73,y+10,12,'#666','right');rect(87,y-22,44,44,11,'#111')}
   c.save();c.translate(97,y-12);c.strokeStyle=action?'#111':'white';c.lineWidth=1.65;c.lineJoin='round';c.lineCap='round';c.stroke(new Path2D(icons[i]));c.restore()
   if(settingOrder[j]===4&&active){
     rect(87-active*218,y-22,44+218*active,44,11,'#111')
     c.globalAlpha*=ramp(active,.61,1)
     text('Качество',0,y-9,10,'#ccc')
     const slide=value-Math.round(value)
     c.save();c.globalAlpha*=1-Math.abs(slide)*2
     text(values[j],-24*slide,y+7,14,'white');c.restore()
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
