// Run from the repository root with node lab/standalone.mjs.
// Nothing from the game's deployment configuration or its dist/ is used.
import {build} from 'vite'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const dir=resolve('lab/dist')
const file=(p)=>readFileSync(p,'utf8')
const data=(p,mime)=>'data:'+mime+';base64,'+readFileSync(p).toString('base64')
const result=await build({
 configFile:false,publicDir:false,base:'./',esbuild:{jsx:'automatic'},
 plugins:[{
   name:'embedded-planets',enforce:'pre',
   transform(code,id){
     if(id.endsWith('/src/space/models.tsx'))return code.replace(/\.\/space\/maps\/\d+\.png/g,p=>data('public/'+p,'image/png'))
   }
 }],
 build:{write:false,reportCompressedSize:false,assetsInlineLimit:10000000,target:'es2022',
   rollupOptions:{input:resolve('lab/lab.tsx'),output:{format:'iife',inlineDynamicImports:true}}}
})
const outputs=Array.isArray(result)?result[0].output:result.output
if(outputs.length!==1||outputs[0].type!=='chunk')throw Error('Unexpected external asset')
const code=outputs[0].code.replace(/<\/script/gi,'<\\/script')
const css=file('lab/style.css').replace(/\/fonts\/[a-z-]+\.woff2/g,p=>data('public'+p,'font/woff2'))
const html=file('lab/index.html').replace('<base href="/">','')
 .replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>')
 .replace(/<script type=module.*?<\/script>/,()=>'<script>'+code+'</script>')
mkdirSync(dir,{recursive:true})
writeFileSync(resolve(dir,'ZeroSynth.html'),html)
console.log('Ready',dir)
