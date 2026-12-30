import {maxBytes} from './assets.js'

export async function handleApi(req,res,store,origin,upload,path=req.url){
 const thumbnail=path.split('?')[0].match(/^\/(?:api\/)?preset-thumbnail\/([0-9a-f-]{36})$/)
 if(thumbnail&&['GET','HEAD'].includes(req.method)){
  const image=store.presetThumbnail(thumbnail[1])
  if(!image){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':image.length,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'})
  return res.end(req.method==='HEAD'?undefined:image)
 }
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 try{
 if(req.method!=='POST'||req.headers.origin!==origin)throw Error('Same-origin POST required')
 const token=req.headers.authorization
 if(upload){
  store.api(token,{action:'modelList'})
  const chunks=[]
  let length=0
  for await(const chunk of req){
   length+=chunk.length
   if(length>maxBytes)throw Error('Maximum upload is 50 MB')
   chunks.push(chunk)
  }
  const filename=decodeURIComponent(req.headers['x-name'])
  const bytes=Buffer.concat(chunks)
  const preset=req.headers['x-rack-preset']
  const request=preset===undefined
   ?{action:'modelUpload',slot:Number(req.headers['x-slot']),filename,bytes}
   :{action:'presetModelUpload',name:decodeURIComponent(preset),filename,bytes}
  return res.end(JSON.stringify(store.api(token,request)))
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
}
