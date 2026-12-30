import {useEffect,useRef,useState} from 'react'
import {conductor,type Command} from './palm-input.js'

const hints=['Щипок вверх или вниз · выбор орбиты','Ладонь · ускорить','Кулак · замедлить','Две ладони · следующая стадия','Два кулака · предыдущая стадия','Хлопок · завершить игру']
function Guide({i}:{i:number}){
 const hand=<g className={i===5?'meet':i===0?'pinch':'raise'}>
 {i===2||i===4?<path d="M9 37 5 29V17Q7 12 11 15Q13 10 17 13Q20 10 23 15Q28 14 28 20V28L24 37Z M5 23Q10 19 19 21Q21 24 17 26H12M11 15V20M17 13V19M23 15V22"/>:
 i===0?<path d="M11 38 5 26Q3 21 7 19L14 15Q17 13 18 16L12 22H19L17 10Q15 5 12 9L8 15Q4 15 5 11L10 5Q16 0 21 6L27 20V30L23 38Z M32 10V32M29 13L32 10L35 13M29 29L32 32L35 29"/>:
 <path d="M12 38C9 36 8 32 6 29L2 22Q1 18 5 19L10 24V9Q12 5 14 9V20 4Q16 0 18 4V19 6Q20 2 22 6V20 11Q24 7 26 11V27Q26 34 22 38Z"/>}</g>
 return <span key={i} className="demo"><svg viewBox="0 -5 72 52" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">{i>=3?<>{hand}<g transform="translate(72 0) scale(-1 1)">{hand}</g></>:<g transform="translate(19 0)">{hand}</g>}</svg>{hints[i]}</span>
}
type Props={enabled:boolean;failed:()=>void;quality:number;action:(event:Command)=>void;paused:boolean}
export function Hands({action,paused,enabled,failed,quality}:Props) {
  const [guide,show]=useState(0)
  const last=useRef(0)
  useEffect(()=>{
    if(!enabled){show(0);return}
    if(paused)return
    const id=setInterval(()=>{
      if(performance.now()-last.current>7000)show(i=>(i+1)%hints.length)
    },7500)
    return ()=>clearInterval(id)
  },[enabled,paused])
  const level=useRef(quality)
  level.current=quality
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
    const recognize=conductor()
    let sent=0,previous=-1

    function fail() {
      if (stopped) return
      setStatus('Проверьте доступ к камере и поддержку распознавания')
      failure.current()
    }
    async function capture() {
      if (stopped || !worker) return
      if (suspended.current){timer=window.setTimeout(capture,180);return}
      try {
        if(previous===video.currentTime||!video.videoWidth){timer=window.setTimeout(capture,12);return}
        previous=video.currentTime
        sent=performance.now()
        const width=Math.min([288,352,384][level.current],video.videoWidth)
        const frame = await createImageBitmap(video,{resizeWidth:width,resizeHeight:Math.round(width*video.videoHeight/video.videoWidth)})
        if (stopped) return frame.close()
        worker.postMessage({frame,time:sent},[frame])
      } catch { fail() }
    }
    async function start() {
      setStatus('Подключение камеры…')
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false})
      if (stopped) return stream.getTracks().forEach(track => track.stop())
      stream.getVideoTracks()[0].onended = fail
      video.srcObject = stream
      await video.play()
      if (stopped) return
      worker = new Worker('./workers/hand-tracking.js?v=2')
      worker.onerror = fail
      worker.onmessage = ({data}) => {
        if (stopped) return
        if (data.error) return fail()
        if(data.ready)setStatus('ready')
        if(data.landmarks&&!suspended.current){
          const aspect=video.videoWidth/video.videoHeight
          const hands=data.landmarks
          const gesture=recognize(hands,sent,aspect)
          if(gesture){
            last.current=performance.now()
            show(gesture==='clap'?5:gesture.kind==='select'?0:(gesture.kind==='speed'?1:3)+Number(gesture.step<0))
            callback.current(gesture)
          }
        }
        timer = window.setTimeout(capture,Math.max(0,[90,67,55][level.current]-(performance.now()-sent)))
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
  if(paused)return null
  return <small className="gesture-guide">{status==='ready'?<Guide i={guide}/>:status}</small>
}
