// Consume the inertial tail of one trackpad swipe without skipping stages.
export function phaseWheel(){
 let time=-Infinity,total=0,fired=0
 return (dx:number,dy:number,now:number)=>{
   if(now-time>165){total=0;fired=0}
   if(!dx||Math.abs(dx)<=Math.abs(dy)){
     if(fired&&now-time<=165){time=now;return 0}
     return undefined
   }
   time=now
   if(Math.sign(dx)===fired)return 0
   if(Math.sign(total)!==Math.sign(dx))total=0
   total+=dx
   if(Math.abs(total)<24)return 0
   fired=Math.sign(total)
   total=0
   return fired
 }
}
