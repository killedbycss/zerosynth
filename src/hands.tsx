import {useEffect,useRef,useState} from 'react'
import {palmInput,palmScroll,type Stroke} from './palm-input.js'

type Action='clap'|'pinch'|Stroke
type Props={enabled:boolean;failed:()=>void;sun:boolean;overview:boolean;action:(event:Action)=>void;paused:boolean}
export function Hands({action,paused,enabled,failed,overview,sun}:Props) {
  const failure=useRef(failed)
  failure.current=failed
  const [status,setStatus]=useState('')
  const suspended=useRef(paused)
  suspended.current=paused
  const callback = useRef(action)
  callback.current = action
  useEffect(() => {
    if (!enabled) return
    const video = document.createElement('video')
    video.muted = video.playsInline = true
    let stream:MediaStream | undefined
    let worker:Worker | undefined
    let stopped = false
    let timer = 0
    const clap=palmInput(),scroll=palmScroll()
    let last = 0
    function fail() {
      if (stopped) return
      setStatus('Проверьте доступ к камере и поддержку распознавания')
      failure.current()
    }
    async function capture() {
      if (stopped || !worker) return
      if (suspended.current){timer=window.setTimeout(capture,180);return}
      try {
        const frame = await createImageBitmap(video)
        if (stopped) return frame.close()
        worker.postMessage({frame,time:performance.now()},[frame])
      } catch { fail() }
    }
    async function start() {
      setStatus('Подключение камеры…')
      stream = await navigator.mediaDevices.getUserMedia({video:{width:512,height:384,frameRate:{ideal:24,max:30}},audio:false})
      if (stopped) return stream.getTracks().forEach(track => track.stop())
      stream.getVideoTracks()[0].onended = fail
      video.srcObject = stream
      await video.play()
      if (stopped) return
      worker = new Worker('./src/hand-worker.js')
      worker.onerror = fail
      worker.onmessage = ({data}) => {
        if (stopped) return
        if (data.error) return fail()
        if(data.ready)setStatus('ready')
        if(data.landmarks&&!suspended.current){
          const now=performance.now(),aspect=video.videoWidth/video.videoHeight
          const hands=data.landmarks
          const gesture=clap(hands,now,'clap',aspect)||scroll(hands,now,aspect)
          if(gesture&&gesture!=='snap'&&now>=last){
            callback.current(gesture)
            last=now+(typeof gesture==='string'?500:110)
          }
        }
        timer = window.setTimeout(capture,35)
      }
    }
    void start().catch(fail)
    return () => {
      stopped = true
      clearTimeout(timer)
      worker?.terminate()
      stream?.getTracks().forEach(track => track.stop())
      video.srcObject = null
    }
  },[enabled])
  if(!enabled&&status!=='Проверьте доступ к камере и поддержку распознавания')return null
  return <small className="gesture-guide" role="status">{status!=='ready'?status:
    sun?'Ладонь — стадия Солнца · Щипок или хлопок назад':
    overview?'Ладонь ↑↓ ритм · ←→ выбор · Щипок открыть · Хлопок сменить Солнце':
    'Ладонь ↑↓ ритм · ←→ вращение / громкость · Щипок или хлопок назад'}</small>
}
