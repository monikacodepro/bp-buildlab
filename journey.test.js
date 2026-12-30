import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {defaults} from './src/model.js'
import {createServer} from 'vite'

test('local HTTP customer journey with isolated storage',async t=>{
 const server=await createServer({mode:'journey',server:{port:0,hmr:false,host:'localhost'},logLevel:'error'})
 await server.listen()
 t.after(()=>server.close())
 const origin=new URL(server.resolvedUrls.local[0]).origin
 const api=async(token,action,data={})=>{
 const res=await fetch(origin+'/api',{method:'POST',headers:{origin,authorization:token,'content-type':'application/json'},body:JSON.stringify({action,...data})})
 const body=await res.json()
 if(!res.ok)throw Error(body.error)
 return body
 }
 const account=async(user,action='register')=>(await api('',action,{user,password:'only-in-memory'})).token
 const reviewer=await account('reviewer'),owner=await account('customer'),visitor=await account('visitor')
 assert.equal((await api(reviewer,'list')).review,true)
 const build=defaults('REP Ares 2.0')
 build.stacks[0].x=-210
 const {id}=await api(owner,'save',{build,title:'Test'})
 await api(owner,'pending',{id,note:'private evidence'})
 await assert.rejects(api(visitor,'approve',{id,note:'no'}))
 await api(reviewer,'approve',{id,note:'private reply'})
 const published=(await api('','list')).rows[0]
 assert.equal(published.note,'')
 assert.equal(published.reply,'')
 const copy=(await api(visitor,'open',{id})).build
 copy.mounts[2]=900
 const clone=await api(visitor,'save',{title:'Clone',build:copy,parent:id})
 assert.deepEqual((await api(owner,'open',{id})).build,build)
 await api(visitor,'support',{...clone,note:'adjust right pulley'})
 const revised=(await api(reviewer,'open',clone)).build
 revised.mounts[2]=800
 await assert.rejects(api(owner,'revise',{...clone,build:revised,note:'invalid'}))
 const version=await api(reviewer,'revise',{...clone,build:revised,note:'adjusted'})
 await assert.rejects(api(reviewer,'open',version))
 await assert.rejects(api('','open',version))
 await api(visitor,'logout')
 await assert.rejects(api(visitor,'open',clone))
 const again=await account('visitor','login')
 assert.deepEqual((await api(again,'open',version)).build,revised)
 assert.deepEqual((await api(again,'open',clone)).build,copy)
 await api(again,'link',{...version,note:''})
 assert.deepEqual((await api('','open',version)).build,revised)
 await api(again,'private',{...version,note:''})
 await assert.rejects(api('','open',version))

 const image=readFileSync(new URL('./src/product-images/vts.jpg',import.meta.url))
 const preset={kind:'presets',name:'Rack with photo'}
 await api(reviewer,'configure',{...preset,build})
 await assert.rejects(api(owner,'configure',{...preset,thumbnail:image.toString('base64')}),/Access denied/)
 await assert.rejects(api(reviewer,'configure',{...preset,thumbnail:'cG5n'}),/valid JPEG/)
 const updated=await api(reviewer,'configure',{...preset,thumbnail:image.toString('base64')})
 const {thumbnail}=updated.presets[0]
 const imageUrl=origin+'/api/preset-thumbnail/'+thumbnail
 const response=await fetch(imageUrl)
 assert.equal(response.headers.get('content-type'),'image/jpeg')
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),image)
 await api(reviewer,'configure',{...preset,renameTo:'Renamed rack'})
 await api(reviewer,'configure',{...preset,name:'Renamed rack',build:{...build,width:build.width+20}})
 const [renamed]=(await api('','catalog')).presets
 assert.equal(renamed.name,'Renamed rack')
 assert.equal(renamed.thumbnail,thumbnail)
 assert.equal(renamed.value.width,build.width+20)
 const libraryBuild={...build,width:build.width+40,rackPreset:renamed.name}
 const linked=await api(owner,'save',{build:libraryBuild,title:'Rack model build'})
 assert.deepEqual((await api(owner,'open',linked)).build,libraryBuild)
 await assert.rejects(api(visitor,'open',linked),/Access denied/)
 await assert.rejects(api(owner,'save',{build:{...libraryBuild,rackPreset:{}},title:'Invalid preset reference'}),/Invalid build/)
 assert.equal((await api(reviewer,'configure',{...preset,name:renamed.name,thumbnail:null})).presets[0].thumbnail,undefined)
 assert.equal((await fetch(imageUrl)).status,404)
 const replacement=await api(reviewer,'configure',{...preset,name:renamed.name,thumbnail:image.toString('base64')})
 const replacementUrl=origin+'/api/preset-thumbnail/'+replacement.presets[0].thumbnail
 await api(reviewer,'configure',{...preset,name:renamed.name,removeEntry:true})
 assert.equal((await fetch(replacementUrl)).status,404)
})
