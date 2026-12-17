import {test} from 'node:test'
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
})
