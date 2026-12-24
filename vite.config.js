import {maxBytes} from './assets.js'
import {mkdirSync,readFileSync} from 'node:fs'
import {service} from './server.js'
mkdirSync('.data',{recursive:true})
export default {
 server:{cors:false,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.data/**','**/*.sqlite*']}},
 plugins:[{
  name:'local-builder-template',
  // Root index.html is the static Pages demo. Vite serves the full app instead.
  transformIndexHtml:{order:'pre',handler(html,ctx){
   if(!ctx.filename.replaceAll('\\','/').endsWith('/index.html'))return html
   return readFileSync(new URL('./builder.template.html',import.meta.url),'utf8')
  }}
 },{name:'local-library',configureServer(server){
 const store=service(server.config.mode==='journey'?':memory:':'.data/builds.sqlite')
 server.httpServer?.once('close',store.close)
 server.middlewares.use('/api',async(req,res)=>{
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 try{
 if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host)throw Error('Local requests only')
 const token=req.headers.authorization
 if(req.url==='/upload'){
  store.api(token,{action:'modelList'})
  const chunks=[]
  let length=0
  for await(const chunk of req){
   length+=chunk.length
   if(length>maxBytes)throw Error('Maximum upload is 50 MB')
   chunks.push(chunk)
  }
  const filename=decodeURIComponent(req.headers['x-name'])
  const slot=Number(req.headers['x-slot'])
  return res.end(JSON.stringify(store.api(token,{action:'modelUpload',slot,filename,bytes:Buffer.concat(chunks)})))
 }
 if(req.headers['content-type']!=='application/json')throw Error('JSON required')
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>32000)throw Error('Too large')}
 const result=await store.api(req.headers.authorization,JSON.parse(raw))
 if(Buffer.isBuffer(result)){
  res.setHeader('Content-Type','application/octet-stream')
  res.setHeader('X-Content-Type-Options','nosniff')
  return res.end(result)
 }
 res.end(JSON.stringify(result))
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.code?'Storage error':e.message}))}
 })
 }}]
}

