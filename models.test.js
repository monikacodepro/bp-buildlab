import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {Box3,BoxGeometry} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {defaults} from './src/model.js'
export function example(){
 const geometry=new BoxGeometry(.25,.28,.18).toNonIndexed()
 const data=Buffer.from(geometry.attributes.position.array.buffer)
 const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],materials:[{pbrMetallicRoughness:{baseColorFactor:[1,.12,.01,1],metallicFactor:0}}],accessors:[{bufferView:0,componentType:5126,count:36,type:'VEC3',min:[-.125,-.14,-.09],max:[.125,.14,.09]}],buffers:[{byteLength:data.length}],bufferViews:[{buffer:0,byteLength:data.length}]}
 const json=JSON.stringify(doc)
 const bytes=Buffer.from(json.padEnd(Math.ceil(json.length/4)*4))
 const ints=(...values)=>Buffer.from(new Uint32Array(values).buffer)
 return Buffer.concat([ints(0x46546c67,2,28+bytes.length+data.length,bytes.length,0x4e4f534a),bytes,ints(data.length,0x004e4942),data])
}
test('private CAD, draft GLB, publish, replace, rollback and unpublish over HTTP',async t=>{
 const server=await createServer({mode:'journey',server:{port:0,hmr:false,host:'localhost'},logLevel:'error'})
 await server.listen()
 t.after(()=>server.close())
 const origin=new URL(server.resolvedUrls.local[0]).origin
 const call=async(token,action,options={})=>{
 const r=await fetch(origin+'/api',{method:'POST',headers:{origin,authorization:token,'Content-Type':'application/json'},body:JSON.stringify({action,...options})})
 if(!r.ok)throw Error((await r.json()).error)
 return ['modelFile','presetModelFile'].includes(action)?Buffer.from(await r.arrayBuffer()):r.json()
 }
 const upload=async(token,name,bytes,preset)=>{
  const headers={origin,authorization:token,'x-name':encodeURIComponent(name)}
  if(preset)headers['x-rack-preset']=encodeURIComponent(preset)
  else headers['x-slot']='2'
  const r=await fetch(origin+'/api/upload',{method:'POST',headers,body:bytes})
  if(!r.ok)throw Error((await r.json()).error)
  return r.json()
 }
 const {token}=await call('','register',{user:'reviewer',password:'temporary-test'})
 const customer=(await call('','register',{user:'customer',password:'temporary-test'})).token
 const source=await upload(token,'private file.step','CAD content')
 await assert.rejects(upload(customer,'bad.glb',example()))
 await assert.rejects(upload(token,'invalid.glb','broken'))
 await assert.rejects(call(customer,'modelList'))
 await assert.rejects(call('','modelFile',source))
 await assert.rejects(call(token,'modelPublish',source))
 assert.equal((await call(token,'modelFile',source)).toString(),'CAD content')
 const a=await upload(token,'model.glb',example()),b=await upload(token,'new.glb',example())
 assert.deepEqual(await call('','liveModels'),[])
 const pose={scale:1,x:0,y:0,z:100,yaw:15}
 for(const v of [a,b,a]){
 await assert.rejects(call(customer,'modelPublish',{...v,pose}))
 await call(token,'modelPublish',{...v,pose})
 assert.deepEqual(await call('','liveModels'),[{...v,slot:2,pose}])
 assert.deepEqual(await call('','modelFile',v),example())
 }
 await assert.rejects(call('','modelFile',b))
 await call(token,'modelUnpublish',a)
 assert.deepEqual(await call('','liveModels'),[])
 assert.equal((await call(token,'modelList'))[0].version,2)
 const build=defaults('REP PR-5000')
 const preset={kind:'presets',name:'Rack model test'}
 await call(token,'configure',{...preset,build})
 await assert.rejects(upload(customer,'rack.glb',example(),preset.name),/Access denied/)
 await assert.rejects(upload(token,'rack.step',example(),preset.name),/Choose a .glb/)
 await assert.rejects(upload(token,'rack.glb',Buffer.from('invalid'),preset.name),/self-contained GLB/)
 const {id}=await upload(token,'rack.glb',example(),preset.name)
 assert.deepEqual((await call('','catalog')).presets[0].rackModel,{id,filename:'rack.glb'})
 const settings={...preset,rackAlignment:{id,yaw:90,x:2,z:-3}}
 await assert.rejects(call(customer,'configure',settings),/Access denied/)
 await assert.rejects(call(token,'configure',{...settings,rackAlignment:{...settings.rackAlignment,yaw:181}}),/Use rotation/)
 await call(token,'configure',settings)
 const alignment={yaw:90,x:2,z:-3}
 assert.deepEqual((await call('','catalog')).presets[0].rackModel.alignment,alignment)
 const bytes=await call('','presetModelFile',{id})
 assert.deepEqual(bytes,example())
 const parsed=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 assert.equal(new Box3().setFromObject(parsed.scene).isEmpty(),false)
 await call(token,'configure',{...preset,renameTo:'Renamed rack model test'})
 const renamed={...preset,name:'Renamed rack model test'}
 await call(token,'configure',{...renamed,build:{...build,width:build.width+15}})
 assert.equal((await call('','catalog')).presets[0].rackModel.id,id)
 assert.deepEqual((await call('','catalog')).presets[0].rackModel.alignment,alignment)
 const replacement=await upload(token,'new rack.glb',example(),renamed.name)
 assert.equal((await call('','catalog')).presets[0].rackModel.alignment,undefined)
 await assert.rejects(call(token,'configure',{...settings,name:renamed.name}),/rack model changed/)
 await assert.rejects(call('','presetModelFile',{id}),/Rack model unavailable/)
 await call(token,'configure',{...renamed,removeRackModel:true})
 await assert.rejects(call('','presetModelFile',replacement),/Rack model unavailable/)
 assert.equal((await call('','catalog')).presets[0].rackModel,undefined)
})
