import {createServer} from 'vite'
import {writeFile} from 'node:fs/promises'
const server=await createServer({server:{hmr:false,port:5186,host:'127.0.0.1',strictPort:true},plugins:[{
 name:'local-gif',
 configureServer(vite){
   vite.middlewares.use('/save-gif',async(req,res)=>{
     if(req.headers.origin!=='http://127.0.0.1:5186'||req.method!=='POST'||req.headers['content-type']!=='image/gif'||!(Number(req.headers['content-length'])<20e6)){res.writeHead(400).end();return}
     const id=req.url.slice(1)||'Hypatia'
     if(!['Hypatia','destruction','hole','birth','orbits','light','dark','setup','wide'].includes(id)){res.writeHead(400).end();return}
     const parts=[]
     for await(const part of req)parts.push(part)
     const gif=Buffer.concat(parts)
     if(gif.toString('ascii',0,6)!=='GIF89a'){res.writeHead(400).end();return}
     await writeFile('previews/'+id+'.gif',gif)
     res.end('ok')
   })
 }
}]})
await server.listen()
server.printUrls()
