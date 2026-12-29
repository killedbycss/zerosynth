// Mirrored camera coordinates. Compare motion to the size of the hand, in
// units of image height, so a wrist turn and a translation stay distinct.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function describe(points,aspect){
  const p=points.map(({x,y})=>({x:(1-x)*aspect,y}));
  const span=Math.max(.032,distance(p[5],p[17]),distance(p[0],p[9])*.8);
  const mean=indices=>indices.reduce((v,i)=>({x:v.x+p[i].x/indices.length,y:v.y+p[i].y/indices.length}),{x:0,y:0});
  const center=mean([0,5,9,13,17]);
  // A tilted finger can be straight even when its projected reach is short.
  const extended=[8,12,16,20].filter(i=>{
    const reach=distance(p[0],p[i])-distance(p[0],p[i-2]);
    const path=distance(p[i-3],p[i-2])+distance(p[i-2],p[i]);
    return reach>span*.16 || (reach>span*.06 && path>span*.42 &&
      distance(p[i-3],p[i])>.91*path);
  }).length;
  const curled=[8,12,16,20].filter(i=>distance(p[0],p[i])<distance(p[0],p[i-2])+span*.035).length;
  const upright=mean([8,12,16,20]).y<center.y-span*.45;
  return {...center,span,upright,open:extended>=3,fist:curled>=3&&extended===0,
    contact:distance(p[4],p[12])/span,fold:distance(p[12],p[0])/span};
}

export function palmInput(){
  let spread,mode='',lock=0,last=-Infinity,grip,wide,loaded;
  function clear(){spread=grip=wide=loaded=undefined;}
  return (landmarks,now,stage,aspect=4/3)=>{
    if(stage!==mode||now-last>720||now<last){clear();mode=stage;}
    last=now;
    if(now<lock||stage==='scroll'||stage==='end')return;
    const fire=(action,delay=490)=>{clear();lock=now+delay;return action;};
    const hands=landmarks.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v.y)))
      .map(p=>describe(p,aspect)).sort((a,b)=>a.x-b.x);
    const [a,b]=hands;
    if(!a){
      if(spread&&now-spread.seen>155)spread=undefined;
      grip=undefined;
      if(wide){
        wide.occludedAt=undefined;
        if(now-wide.closing<220)wide.lost=now;
      }
      return;
    }
    if(stage==='box'){
      if(b&&a.open&&b.open&&a.x<.49*aspect&&b.x>.51*aspect&&distance(a,b)<.78*aspect&&Math.abs(a.y-b.y)<.31){
        grip??=now;
        if(now-grip>260)return fire('touch',850);
      }else grip=undefined;
      return;
    }
    if((stage==='unfold'||stage==='screen-spread')&&b){
      const gap=b.x-a.x;
      // Palms facing each other project as narrow silhouettes.
      const size=(a.span+b.span)/2;
      if(spread&&(now-spread.seen>180||now-spread.time>950))spread=undefined;
      const together=a.upright&&b.upright&&!a.fist&&!b.fist&&
        gap<.30*aspect&&Math.abs(a.y-b.y)<Math.max(.09,size*1.25);
      if(together&&(!spread||gap<=spread.gap))spread={time:now,gap,a,b,seen:now};
      if(!spread)return;
      spread.seen=now;
      const travel=clamp(size,.085*aspect,.125*aspect);
      if(now-spread.time>=55&&gap-spread.gap>travel&&
        spread.a.x-a.x>travel*.22&&b.x-spread.b.x>travel*.22&&
        Math.abs(a.y-b.y)<Math.max(.16,size*1.6))return fire('spread');
      return;
    }
    if(stage==='clap'){
      if(wide&&now-wide.time>810)wide=undefined;
      if(b){
        const width=(a.span+b.span)*.5,gap=b.x-a.x;
        const center=(a.x+b.x)/2,height=(a.y+b.y)/2;
        if(wide){
          // A fast impact can fall between camera frames. Look for the
          // return stroke after two converging hands merged or disappeared.
          const bounce=now-(wide.occludedAt??wide.lost)<250;
          if(bounce&&gap>Math.max(.17,(wide.minimum??0)+.055)&&
            Math.abs(center-wide.center)<.14&&Math.abs(height-wide.height)<.17)
            return fire('clap',950);
          wide.occludedAt=undefined;
        }
        if(gap>Math.max(.175,1.35*width)&&(!wide||gap>wide.gap*.94)){
          wide={time:now,gap,a,b,center,height};
        }else if(wide&&gap<wide.gap*.79&&Math.abs(a.y-b.y)<Math.max(.16,width*1.3)
          &&a.x-wide.a.x>.006&&wide.b.x-b.x>.006&&Math.abs(center-wide.center)<wide.gap*.22){
          wide.closing=now;
          wide.minimum=Math.min(wide.minimum??Infinity,gap);
          if(gap<clamp(1.9*width,.175,.34)&&now-wide.time>=32)return fire('clap',900);
        }
        return;
      }
      // When palms overlap MediaPipe may report one hand. Require evidence
      // of convergence or two observations near the previous midpoint.
      if(wide&&Math.abs(a.x-wide.center)<Math.min(.17,wide.gap*.34)&&Math.abs(a.y-wide.height)<.165){
        wide.occludedAt??=now;
        if(now-wide.closing<285||now-wide.occludedAt>=62)return fire('clap',900);
      }else if(wide)wide.occludedAt=undefined;
    }
    if(stage==='clap')return;
    if(!b&&(stage==='orbit'||stage==='snap')){
      if(loaded&&(distance(a,loaded)>.19||now-loaded.time>480)){loaded=undefined;}
      if(loaded&&now-loaded.time>=28&&a.contact>.46&&a.contact-loaded.contact>.21&&a.fold<loaded.fold-.115)
        return fire('snap',920);
      if(a.contact<.43&&a.fold>.63&&(!loaded||a.contact<loaded.contact))loaded={...a,time:now};
    }else loaded=undefined;
  };
}

// A closed hand brakes immediately. Only an uninterrupted hold reverses.
export function palmDrive(){
  let pose=0,since=0,last=-Infinity,lastOpen=-Infinity;
  return (landmarks,now,aspect=4/3)=>{
    const hands=landmarks.filter(p=>p?.length===21&&p.every(v=>Number.isFinite(v?.x)&&Number.isFinite(v.y)))
      .map(p=>describe(p,aspect));
    const next=hands.length&&hands.every(h=>h.fist)?-1:
      hands.length&&hands.every(h=>h.open)?1:0;
    if(next===1)lastOpen=now;
    // Bridge one ambiguous sample, but stop on a fist or lost tracking.
    if(!next&&pose===1&&hands.length===1&&!hands[0].fist&&now>=lastOpen&&now-lastOpen<115)
      return lastOpen-since>=95?1:0;
    if(next!==pose||now-last>300||now<last)since=now;
    last=now;pose=next;
    return now-since>=(pose>0?95:140)?pose:0;
  };
}

// Redbox palm coordinates, in palm widths. One open-hand stroke owns one
// axis until it settles. Closing the hand lets the user move back freely.
export function palmScroll(){
  let anchor,filtered,axis='',pinchAt,last=-Infinity,locked=false,quiet=0;
  return (hands,now,aspect=4/3)=>{
    const points=hands[0],dt=now-last;
    last=now;
    const valid=hands.length===1&&points?.length===21&&
      points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
    if(dt>220||dt<0||!valid){
      anchor=filtered=pinchAt=undefined;axis='';locked=false;
      if(!valid)return;
    }
    const p=describe(points,aspect);
    const gap=Math.hypot((points[4].x-points[8].x)*aspect,points[4].y-points[8].y)/p.span;
    if(gap>.53)locked=false;
    if(gap<.28&&!p.fist){
      anchor=filtered=undefined;
      pinchAt??=now;
      if(!locked&&now-pinchAt>105){locked=true;return 'pinch'}
      return;
    }
    pinchAt=undefined;
    if(!p.open||locked){anchor=filtered=undefined;return}
    if(!anchor){anchor=filtered=p;quiet=now;axis='';return}
    const k=1-Math.exp(-dt/57);
    const next={x:filtered.x+(p.x-filtered.x)*k,y:filtered.y+(p.y-filtered.y)*k};
    if(distance(filtered,next)>.028*p.span)quiet=now;
    filtered=next;
    if(now-quiet>235){anchor=next;axis='';return}
    const x=(next.x-anchor.x)/p.span,y=(anchor.y-next.y)/p.span;
    if(!axis){
      if(Math.max(Math.abs(x),Math.abs(y))<.32)return;
      if(Math.abs(x)>1.35*Math.abs(y))axis='horizontal';
      else if(Math.abs(y)>1.35*Math.abs(x))axis='vertical';
      else return;
    }
    const d=axis==='vertical'?y:x;
    if(Math.abs(d)<.32)return;
    anchor=next;
    return {axis,step:Math.sign(d)};
  }
}

// One owner per gesture. Wait through the second hand's arrival and give a
// converging pair priority over a held pose.
export function conductor(){
  const clap=palmInput()
  let since=0,pose='',anchor,last=-Infinity,next=0,paired=false,cool=0,pinched=-Infinity
  return (hands,now,aspect=4/3)=>{
    if(now-last>380||now<last){pose='';anchor=undefined;paired=false}
    last=now
    if(clap(hands,now,'clap',aspect)==='clap')return 'clap'
    if(!hands.length){pose='';if(now-pinched>145)anchor=undefined;paired=false;return}
    if(hands.some(h=>h.length!==21||h.some(p=>!Number.isFinite(p.x+p.y))))return
    const p=hands.map(h=>describe(h,aspect)),a=p[0],h=hands[0]
    if(p.length===2){cool=now+280;anchor=undefined}
    if(p.length===1&&now<cool)return
    const gap=Math.hypot((h[4].x-h[8].x)*aspect,h[4].y-h[8].y)/a.span
    if(now-pinched>295)anchor=undefined
    const pinch=p.length===1&&(!a.fist||anchor!==undefined)&&gap<(anchor===undefined?.41:.57)
    if(pinch){
      pinched=now
      pose='';paired=false
      const y=(h[4].y+h[8].y)*.5
      anchor??=y
      const dy=(anchor-y)/a.span
      if(Math.abs(dy)>.29&&now>=next){
        anchor=y;next=now+175
        return {kind:'select',step:Math.sign(dy)}
      }
      return
    }
    if(anchor!==undefined&&now-pinched<125)return
    anchor=undefined
    const step=p.every(b=>b.open&&b.upright)?1:p.every(b=>b.fist)?-1:0
    const key=step?p.length+'/'+step:''
    if(key!==pose){pose=key;since=now;paired=false}
    if(!step||!key||now<next)return
    if(p.length===2){
      if(paired||now-since<500||distance(a,p[1])<1.65*a.span)return
      paired=true;next=now+400
      return {kind:'phase',step}
    }
    if(now-since>=300){next=now+420;return {kind:'speed',step}}
  }
}
