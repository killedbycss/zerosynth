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
for(const file of ['./models/synthesizer.glb','./workers/hand-tracking.js','./vendor/mediapipe/vision_bundle.mjs',
  './vendor/mediapipe/hand_landmarker.task'])check(file)
for(const variant of ['vision_wasm_internal','vision_wasm_nosimd_internal']){
  for(const ext of ['js','wasm'])check('./vendor/mediapipe/wasm/'+variant+'.'+ext)
}
const assets=readdirSync(resolve(root,'assets'))
for(const id of ['ereb', 'selena', 'gaia', 'hephaestus', 'hypatia', 'kronos', 'ether']){
  check('./textures/planets/'+id+'.png')
  check('./music/'+id+'.wav')
}
for(const id of ['nebula', 'protostar', 'young-sun', 'mature-sun', 'red-giant', 'planetary-nebula', 'white-dwarf']){
  const plate=assets.find(f=>f.startsWith(id+'-')&&f.endsWith('.png'))
  assert.ok(plate,'Missing solar texture '+id)
  check('./assets/'+plate)
}
for(const item of readdirSync(root,{recursive:true})){
  const path=resolve(root,item)
  assert.ok(!statSync(path).isFile()||!relative(root,path).endsWith('.map'),item)
}
console.log('Pages assets OK at /zerosynth/')
