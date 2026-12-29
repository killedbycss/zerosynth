import {defineConfig} from 'vite'
import {cpSync, mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

export default defineConfig({
  base: './',
  build: {copyPublicDir:false},
  plugins:[{
    name:'pages-assets', apply:'build',
    writeBundle(options){
      const out=resolve(options.dir || 'dist')
      mkdirSync(out,{recursive:true})
      for(const path of ['music','cube.svg','bust.glb','fonts','space/maps','src/hand-worker.js','vendor/mediapipe']){
        cpSync(resolve('public',path),resolve(out,path),{recursive:true})
      }
      writeFileSync(resolve(out,'.nojekyll'),'')
    }
  }]
})
