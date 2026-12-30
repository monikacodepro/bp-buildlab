import {createServer} from 'node:http'
import {createReadStream,existsSync,mkdirSync,statSync} from 'node:fs'
import {join,dirname,basename} from 'node:path'
import {fileURLToPath} from 'node:url'
import {service} from './server.js'
import {handleApi} from './api-handler.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const base='/bp-buildlab'
const types={'.js':'text/javascript','.css':'text/css'}
const index=join(root,'dist','index.html')

export function start({database=join(root,'.data','hosted.sqlite'),port=process.env.PORT||3000}={}){
 const origin=process.env.BUILDLAB_ORIGIN
 if(!origin||new URL(origin).origin!==origin||!origin.startsWith('https://')){
  throw Error('Set BUILDLAB_ORIGIN to the HTTPS origin, without a path or trailing slash.')
 }
 if(!existsSync(index))throw Error('Run npm run cpanel:build before starting BuildLab.')
 mkdirSync(dirname(database),{recursive:true,mode:0o700})
 const store=service(database,{hosted:true})
 try{
  store.bootstrapReviewer(process.env.BUILDLAB_REVIEWER,process.env.BUILDLAB_REVIEWER_PASSWORD)
 }catch{
  store.close()
  throw Error('On first start set a valid BUILDLAB_REVIEWER and BUILDLAB_REVIEWER_PASSWORD.')
 }
 const server=createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  const pathname=req.url.split('?')[0]
  // Passenger may pass either the mounted URL or the path relative to the mount.
  const path=pathname===base?'/':pathname.startsWith(base+'/')?pathname.slice(base.length):pathname
  if(path==='/api'||path==='/api/upload'||path.startsWith('/api/preset-thumbnail/'))return handleApi(req,res,store,origin,path.endsWith('/upload'),path)
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
  const asset=path.match(/^\/assets\/([\w.-]+)(\.js|\.css)$/)
  const page=path==='/'||/^\/admin(?:\/[a-z]+)?\/?$/.test(path)
  if(!asset&&!page){res.writeHead(404);return res.end()}
  const file=page?index:join(root,'dist','assets',basename(path))
  if(!existsSync(file)){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',page?'text/html; charset=utf-8':types[asset[2]])
  res.setHeader('Content-Length',statSync(file).size)
  if(req.method==='HEAD')return res.end()
  createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 })
 server.once('close',store.close)
 server.listen(Number(port))
 return server
}
