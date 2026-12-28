import {OrbitClock} from './orbit'
import * as Tone from 'tone'
import { presets } from './presets'

function createTrack(config: typeof presets[number]['tracks'][number], output: Tone.Gain) {
    const {voice} = config
    const volume = new Tone.Volume(config.level).connect(output)
    const delay = config.echo ? new Tone.FeedbackDelay(.3,.27).connect(volume) : undefined
    if (delay) delay.wet.value = config.echo
    const filter = new Tone.Filter(config.cutoff,'lowpass').connect(delay ?? volume)
    const envelope = {attack:voice==='pad'?.35:.004, decay:.17, sustain:voice==='pad'?.62:.09, release:voice==='pad'?.75:.16}
    const synth = voice==='noise' ? new Tone.NoiseSynth({envelope}) :
      voice==='kick' ? new Tone.MembraneSynth({envelope}) :
      voice==='bell' || voice==='metal' || voice==='wood' ? new Tone.FMSynth({harmonicity:voice==='metal'?3.71:2, modulationIndex:voice==='wood'?1:5,envelope}) :
      new Tone.Synth({oscillator:{type:voice==='lead'?'triangle':voice==='pad'?'sawtooth':'sine'},envelope})
    synth.connect(filter)
    let phrase = 0
    return { config, volume, reset(){phrase=0}, play(time:number, velocity:number, beat:number) {
      if (synth instanceof Tone.NoiseSynth) synth.triggerAttackRelease(beat/8,time,velocity)
      else synth.triggerAttackRelease(config.notes[phrase++%config.notes.length],voice==='pad'?beat*1.5:beat/4,time,velocity)
    }, dispose(){ synth.dispose(); filter.dispose(); delay?.dispose(); volume.dispose() }}
}

const rates=[.65,.85,1,1.15,1.3,.8,.5]
const voices = [2,4,1,3,4,2,0,0]
export const initialSettings = () => voices.map(() => ({ present:true, orbit:0, spin:0, speeds: [0,0,0,0] }))
type Settings = ReturnType<typeof initialSettings>
type Track = ReturnType<typeof createTrack>

class Engine {
  phase = 2
  private sun?: Tone.Oscillator
  private sunlight?: Tone.Gain
  gravity = 1
  paused = false
  sound(level:number) {
    if (!this.sun && level) {
      this.sunlight = new Tone.Gain(0).toDestination()
      this.sun = new Tone.Oscillator(110,'sine').connect(this.sunlight).start()
    }
    this.sun?.frequency.rampTo([73,82,110,123,98,82,55][this.phase],1)
    this.sunlight?.gain.rampTo(level*.035,.35)
    this.master?.gain.rampTo(level*.55,.1)
  }
  private settings = initialSettings()
  private clocks = new Map<number,{last:number; orbit?:OrbitClock; tracks:Map<number,Track>}>()
  private master?: Tone.Gain
  private limiter?: Tone.Limiter
  private generation = 0

  private beat(orbit:number){
    return 60/(96*rates[this.phase]*Math.max(.25,orbit)*this.gravity)
  }

  // The renderer supplies the starting location only. Audio owns playback
  // position thereafter, including while the camera is inside a planet.
  location(index:number,theta:number,ray:number){
    const clock=this.clocks.get(index)
    if(!clock||this.paused)return theta
    if(!clock.orbit){
      clock.orbit=new OrbitClock(theta,ray)
      clock.last=Tone.immediate()
    }
    const dt=Math.max(0,Tone.immediate()-clock.last)
    return clock.orbit.angle(ray,dt,this.beat(this.settings[index].orbit))
  }

  trackCount(){
    let total=0
    for(const clock of this.clocks.values())total+=clock.tracks.size
    return total
  }
  unlock() { return Tone.start() }

  private tick = () => {
    const now=Tone.immediate()
    for(const [index,clock] of this.clocks){
      const seconds=Math.max(0,now-clock.last)
      clock.last=now
      if(this.paused||!clock.orbit)continue
      const state=this.settings[index]
      const beat=this.beat(state.orbit)
      clock.orbit.advance(seconds,beat,(step,age)=>{
        const slot=step%16
        for(const track of clock.tracks.values()){
          if(step===0)track.reset()
          if(state.spin>0&&track.config.pattern[slot]==='x'&&Math.random()<track.config.chance)
            track.play(now+Math.max(.002,.03-age),track.config.velocity*state.spin*(slot%4===0?1:.8),beat)
        }
      })
    }
  }

  async update(settings: Settings) {
    this.settings = settings
    const version = ++this.generation
    const count = settings.reduce((n,w)=>n+w.speeds.filter(Boolean).length,0)
    if (count && !this.master) {
      await this.unlock()
      if (version !== this.generation) return
      this.limiter = new Tone.Limiter(-2).toDestination()
      this.master = new Tone.Gain(0).connect(this.limiter)
      Tone.getContext().on('tick',this.tick)
    }
    if (!this.master) return

    settings.forEach((state,index)=>{
      let clock = this.clocks.get(index)
      if (!clock && state.speeds.some(Boolean)) {
        clock = {last:Tone.immediate(),tracks:new Map()}
        this.clocks.set(index,clock)
      }
      if (!clock) return
      for (const [sector,speed] of state.speeds.entries()) {
        const track = clock.tracks.get(sector)
        if (speed && !track) clock.tracks.set(sector,createTrack(presets[voices[index]].tracks[sector],this.master!))
        if (!speed && track) {
          clock.tracks.delete(sector)
          track.volume.volume.rampTo(-96,.035)
          setTimeout(()=>track.dispose(),180)
        }
      }
      if (!clock.tracks.size) this.clocks.delete(index)
    })
  }

  dispose(){
    this.sun?.dispose(); this.sunlight?.dispose(); this.sun=undefined; this.sunlight=undefined
    this.generation++
    if(this.master) Tone.getContext().off('tick',this.tick)
    for(const clock of this.clocks.values()) for(const track of clock.tracks.values()) track.dispose()
    this.clocks.clear()
    this.master?.dispose()
    this.limiter?.dispose()
    this.master=undefined
  }
}
export const engine=new Engine()
