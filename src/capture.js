// A silent tap on the final stereo bus. Transfer PCM in batches, off the UI thread.
class Capture extends AudioWorkletProcessor {
 constructor(){
  super()
  this.data=new Int16Array(8192)
  this.used=0
  this.port.onmessage=()=>{
   if(this.used)this.port.postMessage(this.data.slice(0,this.used))
   this.port.postMessage(null)
   this.done=true
  }
 }
 process([channels]){
  if(this.done)return false
  const [left,right=left]=channels
  if(!left)return true
  for(let i=0;i<left.length;i++){
   this.data[this.used++]=Math.round(Math.max(-1,Math.min(1,left[i]))*32767)
   this.data[this.used++]=Math.round(Math.max(-1,Math.min(1,right[i]))*32767)
   if(this.used===this.data.length){
    this.port.postMessage(this.data,[this.data.buffer])
    this.data=new Int16Array(8192)
    this.used=0
   }
  }
  return true
 }
}
registerProcessor('zero-capture',Capture)
