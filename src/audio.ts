import {capture} from './recording'
const captureURL=new URL('./audio-capture-worklet.js',import.meta.url).href
import {phaseRates,type initialSettings} from './orbit'
import type {Mode} from './motion'

const files=['ereb','selena','gaia','hephaestus','hypatia','kronos','ether']
const balance=[.56,.87,.68,.38,.55,.4,.27]
const colours=[
 [.4,1,.45,.2,.65,.1,1],[1,.7,.45,.45,.8,.8,.3],
 [.95,1,1,.85,1,.8,.85],[.85,1,1,1,.85,1,.85],
 [1,.78,1,1.4,.8,1.25,1.5],[.22,.72,1,.36,1,.1,1.3],[.17,1,.31,.11,.32,.08,.48]
]
type Scene={settings:ReturnType<typeof initialSettings>,phase:number,gravity:number,attack:number,
 safe:boolean,mode:Mode,paused:boolean,muted:boolean,focus:number,delivery:number,waiting:boolean}

function channel(ctx:AudioContext,out:AudioNode,buffer:AudioBuffer){
 const pan=ctx.createStereoPanner()
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
 source.buffer=buffer
 source.loop=true
 gain.gain.value=0
 filter.Q.value=-4
 // Modulate dynamics rather than detuning individual parts.
 const pulse=ctx.createOscillator(),depth=ctx.createGain(),accent=ctx.createGain()
 accent.gain.value=.88
 depth.gain.value=0
 pulse.connect(depth).connect(accent.gain)
 source.connect(filter).connect(accent).connect(gain).connect(pan).connect(out)
 return {source,filter,gain,pulse,depth,pan}
}

// One shared transport. Silent voices keep their position in the four-bar phrase.
class Score {
 private profile=0
 private recorderReady?:Promise<void>
 private save?:()=>void
 async record(){
   if(!this.ctx||!this.limit||!this.ctx.audioWorklet)throw Error('AudioWorklet')
   const bus=this.limit
   this.recorderReady??=this.ctx.audioWorklet.addModule(captureURL)
   await this.recorderReady
   if(bus!==this.limit||this.save)return false
   this.save=capture(this.ctx,bus)
   return true
 }
 export(){
   this.save?.()
   this.save=undefined
 }
 quality(index:number){
   this.profile=index
   if(this.scene)this.mix(this.scene)
 }
 private cinema?:GainNode
 private ctx?:AudioContext
 private master?:GainNode
 private voices:ReturnType<typeof channel>[]=[]
 private scene?:Scene
 private session?:AbortController
 private limit?:DynamicsCompressorNode
 private lastClick=-1
 private alarm?:GainNode
 private cache?:Promise<AudioBuffer[]>
 start(){
   this.stop()
   const ctx=this.ctx??=new AudioContext({latencyHint:'interactive'})
   void ctx.resume()
   const master=this.master=ctx.createGain(),limit=this.limit=ctx.createDynamicsCompressor()
   limit.threshold.value=-6
   limit.knee.value=5
   limit.ratio.value=12
   limit.attack.value=.004
   master.connect(limit).connect(ctx.destination)
   const session=this.session=new AbortController()
   this.cache??=Promise.all(files.map(async file=>{
     const response=await fetch(new URL('music/'+file+'.wav',document.baseURI))
     if(!response.ok)throw Error(file)
     return ctx.decodeAudioData(await response.arrayBuffer())
   }))
   return this.cache.then(buffers=>{
     if(session.signal.aborted)return
     this.voices=buffers.map(buffer=>channel(ctx,master,buffer))
     const start=ctx.currentTime+.06
     for(const {source,pulse} of this.voices){source.start(start);pulse.start(start)}
     if(this.scene)this.mix(this.scene)
   }).catch(error=>{
     this.cache=undefined
     if(!session.signal.aborted)throw error
   })
 }
 stop(){
   this.export()
   this.cinema?.disconnect()
   this.cinema=undefined
   this.session?.abort()
   this.voices.forEach(v=>{v.source.stop();v.pulse.stop()})
   this.voices=[]
   this.limit?.disconnect()
   this.master?.disconnect()
   this.master=undefined
   this.scene=undefined
   this.alarm=undefined
 }
 private tone(hz:number,to:number,volume:number,length:number,delay=0,attack=.025,bus=this.master){
   const c=this.ctx
   if(!c||!bus)return
   const t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain()
   o.frequency.setValueAtTime(hz,t).exponentialRampToValueAtTime(to,t+length)
   g.gain.setValueAtTime(0,t).linearRampToValueAtTime(volume,t+attack).exponentialRampToValueAtTime(.00001,t+length)
   o.connect(g).connect(bus)
   o.start(t);o.stop(t+length)
   return g
 }
 // Fire cues on crossings of visual time, even when the renderer drops frames.
 film(mode:'intro'|'end',from:number,to:number){
   const c=this.ctx
   if(!c||!this.master)return
   if(!this.cinema){this.cinema=c.createGain();this.cinema.connect(this.master)}
   const bus=this.cinema
   const cue=(time:number,notes:number[],level:number,length:number,attack:number,step=0)=>{
     if(from>=time||to<time)return
     notes.forEach((f,i)=>this.tone(f,f,level/(1+.36*i),length,i*step,attack,bus))
   }
   if(mode==='intro'){
     cue(.41,[73.42,110,220],.07,4.6,1.65,.17)
     cue(1.08,[440,659.26,880,1174.66],.022,2.7,.14,.32)
     cue(2.78,[55,110.4],.12,1.6,.73)
     cue(3.73,[73.42,146.83,220,293.66,440,587.33],.112,3.1,.045,.036)
     cue(4.42,[880,659.26,440],.024,2.1,.18,.24)
   }else{
     cue(.05,[146.83,220,293.66],.058,4.1,.92,.1)
     cue(2.42,[55,73.42,110],.095,2.1,.75)
     cue(3.61,[587.33,440,293.66,220],.048,2.5,.075,.19)
     cue(4.7,[146.83,293.66,440],.046,2.64,.42)
   }
 }
 click(){
   const now=this.ctx?.currentTime??0
   if(now-this.lastClick<.09)return
   this.lastClick=now
   this.tone(880,660,.018,.1,0,.005)
 }
 outcome(result:'miss'|'hit'|'blocked'|'arrival'){
   if(result==='hit'){
     this.tone(155,28,.27,2.5)
     this.tone(76,37,.13,3,.09)
   }else if(result==='arrival'){
     ;[220,330,440].forEach((f,i)=>this.tone(f,f,.06,1.8,i*.17))
   }else if(result==='miss')this.tone(220,660,.055,.76)
   else this.tone(147,110,.055,.35)
 }
 update(s:Scene){
   const c=this.ctx,old=this.scene
   if(!c||!this.master)return
   if(s.mode==='setup'){this.stop();void c.suspend();return}
   this.scene=s
   if(s.paused!==old?.paused)void (s.paused?c.suspend():c.resume())
   if(!old&&s.muted)this.master.gain.value=0
   this.master.gain.setTargetAtTime(s.muted?0:.87,c.currentTime,.025)
   if(old?.mode!==s.mode&&this.cinema){
     this.cinema.gain.setTargetAtTime(0,c.currentTime,.035)
     this.cinema=undefined
   }
   if(s.mode==='play'){
     if(old&&old.gravity!==s.gravity)this.tone(110,110*s.gravity,.11,2.95,0,.6)
     if(s.delivery&&old?.delivery!==s.delivery)this.tone(146.83,220,.07,2)
     if(old?.attack!==s.attack||old.safe!==s.safe){
       if(this.alarm){
         this.alarm.gain.cancelScheduledValues(c.currentTime)
         this.alarm.gain.setTargetAtTime(0,c.currentTime,.05)
       }
       this.alarm=s.attack>=0&&!s.safe?this.tone(55,98,.085,8.1,0,7.95):undefined
     }
     if(old&&s.focus!==old.focus&&s.focus>=0)this.click()
   }
   this.mix(s,old?.phase!==s.phase)
 }
 private mix(s:Scene,transition=false){
   const t=this.ctx!.currentTime
   const rate=phaseRates[s.phase]*s.gravity
   this.voices.forEach(({source,gain,filter,pulse,depth,pan},i)=>{
     const w=s.settings[i]
     const active=w.present&&w.orbit>0&&s.mode!=='intro'&&!(s.waiting&&s.delivery%10===i)
     const focus=s.focus<0?1:s.focus===i?1.28:.59
     const danger=s.attack===i&&!s.safe
     const volume=active?balance[i]*colours[s.phase][i]*focus*w.spin*(.4+.17*w.orbit)*(danger?.38:1):0
     const cutoff=[1400,3200,9700,13500,16500,5000,2400][s.phase]*(.2+.8*w.spin)*(.45+.55*w.orbit)
     const fade=transition ? .62 : .18
     pulse.frequency.setTargetAtTime(rate*w.orbit*80/60,t,fade)
     depth.gain.setTargetAtTime(.14*w.orbit,t,.12)
     const ceiling=this.profile===1?19000:15000
     const width=this.profile===2?[.12,-.39,-.22,.46,.32,0,-.56][i]:0
     pan.pan.setTargetAtTime(width,t,.2)
     filter.frequency.setTargetAtTime(Math.min(ceiling,danger?570:cutoff*(this.profile===1?1.6:1)),t,fade)
     source.playbackRate.setTargetAtTime(s.gravity,t,.26)
     gain.gain.setTargetAtTime(s.mode==='end'?0:volume,t,s.mode==='end'?1.1:active?fade:.045)
   })
 }
}
export const score=new Score()
