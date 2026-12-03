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
    return { config, volume, play(time:number, velocity:number, beat:number) {
      if (synth instanceof Tone.NoiseSynth) synth.triggerAttackRelease(beat/8,time,velocity)
      else synth.triggerAttackRelease(config.notes[phrase++%config.notes.length],voice==='pad'?beat*1.5:beat/4,time,velocity)
    }, dispose(){ synth.dispose(); filter.dispose(); delay?.dispose(); volume.dispose() }}
}

export const initialSettings = () => presets.map(() => ({ spin: .035, speeds: [0,0,0,0] }))
type Settings = ReturnType<typeof initialSettings>
type Track = ReturnType<typeof createTrack>

class Engine {
  private settings = initialSettings()
  private clocks = new Map<number,{next:number; step:number; tracks:Map<number,Track>}>()
  private master?: Tone.Gain
  private limiter?: Tone.Limiter
  private generation = 0

  unlock() { return Tone.start() }

  // Schedule each world's grid against the same Web Audio clock.
  private tick = () => {
    const now = Tone.immediate()
    const horizon = Tone.now()
    for (const [index, clock] of this.clocks) {
      const state = this.settings[index]
      const beat = 60 / (64 + state.spin * 320)
      const interval = beat / 4
      if (clock.next < now) {
        const missed = Math.ceil((now-clock.next)/interval)
        clock.next += missed * interval
        clock.step += missed
      }
      while (clock.next <= horizon) {
        const slot = clock.step % 16
        for (const [sector, track] of clock.tracks) {
          const accent = Math.abs(state.speeds[sector]) >= .5 && slot % 4 === 2
          if ((track.config.pattern[slot] === 'x' || accent) && Math.random() < track.config.chance)
            track.play(clock.next, track.config.velocity * (slot % 4 === 0 ? 1 : .8),beat)
        }
        clock.next += interval
        clock.step++
      }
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
      this.master = new Tone.Gain(.85).connect(this.limiter)
      Tone.getContext().on('tick',this.tick)
    }
    if (!this.master) return
    this.master.gain.rampTo(.85/Math.sqrt(Math.max(1,count/3)),.12)
    settings.forEach((state,index)=>{
      let clock = this.clocks.get(index)
      if (!clock && state.speeds.some(Boolean)) {
        clock = {next:Tone.now(),step:0,tracks:new Map()}
        this.clocks.set(index,clock)
      }
      if (!clock) return
      for (const [sector,speed] of state.speeds.entries()) {
        const track = clock.tracks.get(sector)
        if (speed && !track) clock.tracks.set(sector,createTrack(presets[index].tracks[sector],this.master!))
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
