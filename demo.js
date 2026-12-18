import {build} from 'vite'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {gzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'

export async function demoPage(){
 const result=await build({
  configFile:false,publicDir:false,mode:'demo',logLevel:'error',
  build:{write:false,lib:{entry:'src/main.js',name:'BuildLab',formats:['iife']}}
 })
 const script=(Array.isArray(result)?result[0]:result).output[0].code
 const style=readFileSync('src/style.css','utf8')
 const template=readFileSync('builder.template.html','utf8').split('<dialog id="library">')[0]
 const page=template.replace('<link rel="stylesheet" href="/src/style.css">',()=>'<style>'+style+'</style>')
 .replace('<button id="browse">Library</button>','')
 .replace('RACK CONFIGURATOR','CLIENT DEMO')
 .replace('This device shares one cart across local accounts.','Cart items stay in this browser.')
 .replace('Shopify offline · Planning estimates only','Demo only · No live purchases')
 .replace('<title>BP BuildLab</title>','<title>BP BuildLab · Demo</title><meta name="robots" content="noindex,nofollow">')
 +'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
 if(!template.includes('id="basket"')||/\/admin|\/api\b|bpToken|bpDraft|bpTicket|\.sqlite|id="library"|id="browse"/.test(page))throw Error('Demo isolation check failed')
 return page
}

export function demoServer(page){
 const compressed=gzipSync(page)
 return createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
  if(req.url.split('?')[0]!=='/'){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const gzip=req.headers['accept-encoding']?.includes('gzip')
  if(gzip)res.setHeader('Content-Encoding','gzip')
  res.end(req.method==='HEAD'?undefined:gzip?compressed:page)
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const page=await demoPage()
 if(process.argv.includes('--pages')){
  writeFileSync('index.html',page)
  console.log('Generated standalone GitHub Pages index.html')
  process.exit(0)
 }
 mkdirSync('demo-output',{recursive:true})
 writeFileSync('demo-output/BP-BuildLab-Demo.html',page)
 console.log('Standalone demo saved')
 if(!process.argv.includes('--build-only'))demoServer(page).listen(4174,'127.0.0.1',()=>console.log('Demo: http://127.0.0.1:4174/'))
}

