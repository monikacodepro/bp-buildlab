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
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers.origin!=='http://'+req.headers.host)throw Error('Local requests only')
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;if(raw.length>32000)throw Error('Too large')}
 const result=store.api(req.headers.authorization,JSON.parse(raw))
 res.end(JSON.stringify(result))
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.code?'Storage error':e.message}))}
 })
 }}]
}

