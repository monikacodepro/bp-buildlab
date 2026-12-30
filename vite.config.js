import {handleApi} from './api-handler.js'
import {mkdirSync,readFileSync} from 'node:fs'
import {service} from './server.js'
mkdirSync('.data',{recursive:true})
export default ({mode})=>({
 server:{cors:false,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.data/**','**/*.sqlite*']}},
 plugins:[{
  name:'local-builder-template',
  // Root index.html is the static Pages demo. Vite serves the full app instead.
  transformIndexHtml:{order:'pre',handler(html,ctx){
   if(!ctx.filename.replaceAll('\\','/').endsWith('/index.html'))return html
   const template=readFileSync(new URL('./builder.template.html',import.meta.url),'utf8')
   return mode==='hosted'
    ? template.replace('Use a local test account. The first account reviews submissions and support requests.','Sign in to manage your builds, or create a customer account.')
    : template
  }}
 },{name:'local-library',configureServer(server){
 const store=service(server.config.mode==='journey'?':memory:':'.data/builds.sqlite')
 server.httpServer?.once('close',store.close)
 server.middlewares.use('/api',async(req,res)=>{
 return handleApi(req,res,store,'http://'+req.headers.host,req.url==='/upload')
 })
 }}]
})
