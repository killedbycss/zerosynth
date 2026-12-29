type Disc={x:number,y:number,r:number}
type Point={x:number,y:number}

// Obstacles live in projected coordinates. Inflate by the swept flippers,
// nose and shell. The cargo has its own centre above the shell.
export function steer(want:Point,prior:Point|null,bodies:Disc[],dt:number,load=0){
 const follow=prior?Math.exp(-dt*9):0
 const start={x:want.x+(prior?prior.x-want.x:0)*follow,y:want.y+(prior?prior.y-want.y:0)*follow}
 const obstacles=bodies.map(b=>({x:b.x,y:b.y,rx:b.r+.106,ry:b.r+.056}))
 if(load)for(const b of bodies)obstacles.push({x:b.x,y:b.y-.046-load,rx:b.r+load+.009,ry:b.r+load+.009})
 const p={...start}
 // Iterate contacts in a dense cluster. Correct along the local outward
 // normal so forward momentum carries the swimmer around the limb.
 for(let pass=0;pass<10;pass++){
   let clear=true
   for(const b of obstacles){
     const dx=(p.x-b.x)/b.rx,dy=(p.y-b.y)/b.ry
     const d=Math.hypot(dx,dy)
     if(d>=1)continue
     clear=false
     if(d<.0001){p.y=b.y-b.ry;continue}
     p.x=b.x+dx*b.rx*1.002/d
     p.y=b.y+dy*b.ry*1.002/d
   }
   if(clear)return p
 }
 // If two limbs form an impassable gap, use the nearest free outer lane.
 let top=start.y,bottom=start.y
 for(let i=0;i<obstacles.length;i++)for(const b of obstacles){
   const dx=(start.x-b.x)/b.rx
   if(Math.abs(dx)>=1)continue
   const half=b.ry*Math.sqrt(1-dx*dx)+.001
   if(Math.abs(top-b.y)<half)top=b.y+half
   if(Math.abs(bottom-b.y)<half)bottom=b.y-half
 }
 return {x:start.x,y:top-start.y<start.y-bottom?top:bottom}
}
