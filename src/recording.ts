export function waveHeader(bytes:number,rate:number){
 const h=new DataView(new ArrayBuffer(44))
 const tag=(at:number,s:string)=>[...s].forEach((ch,i)=>h.setUint8(at+i,ch.charCodeAt(0)))
 tag(0,'RIFF');h.setUint32(4,bytes+36,true);tag(8,'WAVEfmt ')
 h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,2,true)
 h.setUint32(24,rate,true);h.setUint32(28,rate*4,true)
 h.setUint16(32,4,true);h.setUint16(34,16,true)
 tag(36,'data');h.setUint32(40,bytes,true)
 return h.buffer
}

export function capture(ctx:AudioContext,output:AudioNode){
 const tap=new AudioWorkletNode(ctx,'zero-capture',{channelCount:2,channelCountMode:'explicit',numberOfOutputs:0})
 const parts:ArrayBuffer[]=[]
 let bytes=0
 let done=false
 function save(){
  if(done)return
  done=true
  output.disconnect(tap)
  tap.port.close()
  if(!bytes)return
  const file=new Blob([waveHeader(bytes,ctx.sampleRate),...parts],{type:'audio/wav'})
  parts.length=0
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='ZeroSynth-'+new Date().toISOString().replace(/[:.]/g,'-')+'.wav'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 tap.port.onmessage=({data})=>{
  if(!data){save();return}
  parts.push(data.buffer)
  bytes+=data.byteLength
 }
 output.connect(tap)
 return ()=>{
  tap.port.postMessage('flush')
  // A suspended audio thread may not process messages until playback resumes.
  setTimeout(save,250)
 }
}
