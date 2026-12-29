import {readFileSync,statSync,readdirSync} from 'node:fs'
import {resolve,relative} from 'node:path'
import assert from 'node:assert/strict'

const root=resolve('dist')
const base=new URL('https://example.org/zerosynth/')
const read=file=>readFileSync(resolve(root,file),'utf8')
function check(path,parent='index.html'){
  const url=new URL(path,new URL(parent,base))
  assert.ok(url.href.startsWith(base.href),'Outside Pages subdirectory: '+path)
  const file=decodeURIComponent(url.pathname.slice(base.pathname.length))
  assert.ok(statSync(resolve(root,file)).size>0,file)
  return file
}
const html=read('index.html')
for(const [,path] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  const file=check(path)
  if(file.endsWith('.css')){
    for(const [,url] of read(file).matchAll(/url\(["']?([^"')]+)["']?\)/g))
      if(!url.startsWith('data:'))check(url,file)
  }
}
for(const file of ['./bust.glb','./src/hand-worker.js','./vendor/mediapipe/vision_bundle.mjs',
  './vendor/mediapipe/hand_landmarker.task','./vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  './vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm'])check(file)
 check("./space/maps/kronos.png")
for(let n=11;n<=17;n++)check('./space/maps/'+n+'.png')
for(let n=130;n<=136;n++){
 const plate=readdirSync(resolve(root,'assets')).find(f=>f.startsWith('image '+n+'-'))
 assert.ok(plate,'Missing solar texture '+n)
 check('./assets/'+plate)
}
for(const item of readdirSync(root,{recursive:true})){
  const path=resolve(root,item)
  assert.ok(!statSync(path).isFile()||!relative(root,path).endsWith('.map'),item)
}
console.log('Pages assets OK at /zerosynth/')
