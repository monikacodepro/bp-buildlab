import test from 'node:test'
import assert from 'node:assert/strict'
import {service} from './server.js'
import {defaults,mm} from './src/model.js'
import {assess,lines} from './src/checks.js'
test('private, public, review, immutable copy, link revocation, support',()=>{
 const {api,close}=service(':memory:')
 const create=user=>api('',{action:'register',user,password:'test-only-123'}).token
 const reviewer=create('reviewer'),owner=create('customer'),other=create('visitor')
 const build=defaults('REP Ares 2.0')
 build.stacks[0].x=-200
 const {id}=api(owner,{action:'save',title:'Replica',build})
 const open=token=>api(token,{action:'open',id}).build
 assert.throws(()=>open(other))
 assert.throws(()=>open(reviewer))
 assert.deepEqual(open(owner),build)
 const change=(token,action)=>api(token,{action,id,note:'check stack'})
 change(owner,'pending')
 assert.throws(()=>change(other,'approve'))
 change(reviewer,'approve')
 const copy=open(other)
 copy.h=2000
 api(other,{action:'save',build:copy,title:'copy',parent:id})
 assert.deepEqual(open(owner),build)
 change(owner,'link')
 assert.deepEqual(open(''),build)
 change(owner,'private')
 assert.throws(()=>open(''))
 change(owner,'support')
 assert.deepEqual(open(reviewer),build)
 change(reviewer,'return')
 assert.throws(()=>open(reviewer))
 close()
})
test('fit, tolerance, travel, quantities',()=>{
 const b=defaults('Rogue FM-6 Twin')
 assert.equal(assess(b)[0],'Insufficient information')
 assert.equal(lines(b).find(r=>r.name==='pulley').quantity,2)
 Object.assign(b,{hole:25,pin:24,required:b.s})
 assert.match(assess(b)[0],/Dimensional/)
 b.pin=26
 assert.equal(assess(b)[0],'Interference')
 b.pin=24
 b.mounts[0]=mm(44)
 b.gap=mm(7)
 assert.equal(assess(b)[0],'Interference')
 b.gap=0
 b.travel=mm(12)
 assert.match(assess(b).join(),/VTS lift/)
 b.posts=4
 assert.equal(assess(b)[0],'Unsupported configuration')
})

import {cartItems,products} from './src/shopify.js'
test('offline checkout blocked and mapped quantities merged',()=>{
 assert.equal(cartItems(products(defaults('REP Ares 2.0'))),null)
 assert.deepEqual(cartItems([1,2].map(quantity=>({id:14,quantity,available:true}))),[{id:14,quantity:3}])
})

import {applyCatalog} from './src/admin.js'
test('reviewer catalog, guest presets, local cart mappings and screening thresholds',()=>{
 const {api,close}=service(':memory:')
 const register=user=>api('',{action:'register',user,password:'test-only-123'}).token
 const admin=register('reviewer'),customer=register('customer')
 const config=(kind,data)=>api(admin,{action:'configure',kind,...data})
 const build=defaults('Rogue FM-6 Twin')
 Object.assign(build,{pin:24,hole:25,required:build.s})
 const value={gap:20,clearance:2}
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'configure',kind:'rules',value}))
 assert.throws(()=>config('rules',{value:{gap:-1,clearance:1}}))
 const checkout={kind:'checkout',name:'vts:0',value:{id:'123456'}}
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'configure',...checkout}))
 assert.throws(()=>config('checkout',{name:'vts:0',value:{id:'invalid'}}))
 assert.throws(()=>config('checkout',{name:'unknown',value:{id:'123456'}}))
 config('checkout',checkout)
 assert.deepEqual(api('',{action:'catalog'}).checkout,[{name:'vts:0',value:{id:'123456'}}])
 config('checkout',{name:'vts:0',removeEntry:true})
 assert.deepEqual(api('',{action:'catalog'}).checkout,[])
 config('rules',{value})
 config('presets',{name:'Local test',build})
 const name=products(build)[0].key
 config('variants',{name,build,value:{id:'123456',available:true}})
 const catalog=api('',{action:'catalog'})
 assert.equal(catalog.presets[0].value.pin,undefined)
 assert.equal(catalog.presets[0].value.width,build.width)
 assert.equal(assess(build,catalog.rules)[0],'Interference')
 applyCatalog(catalog)
 assert.equal(products(build)[0].id,'123456')
 assert.equal(products({...build,width:build.width+10})[0].id,null)
 config('presets',{name:'Local test',removeEntry:true})
 const removed=config('variants',{name,removeEntry:true})
 applyCatalog(removed)
 assert.equal(removed.presets.length,0)
 assert.equal(products(build)[0].available,false)
 close()
})

test('Shopify picker reads a paged catalog without exposing credentials',async()=>{
 const {findShopifyVariants}=await import('./shopify-catalog.js')
 assert.deepEqual(await findShopifyVariants({},{}),{connected:false})
 const env={BUILDLAB_SHOPIFY_SHOP:'test.myshopify.com',BUILDLAB_SHOPIFY_ADMIN_TOKEN:'fixture-only'}
 const fake=async(url,req)=>{
  assert.equal(url,'https://test.myshopify.com/admin/api/2026-10/graphql.json')
  assert.equal(req.headers['X-Shopify-Access-Token'],'fixture-only')
  assert.equal(req.redirect,'error')
  assert.deepEqual(JSON.parse(req.body).variables,{query:'sku:30007',after:'cursor-1'})
  return {ok:true,json:async()=>({data:{
   shop:{primaryDomain:{host:'bulletprooffitnessequipment.com'}},
   productVariants:{nodes:[{id:'gid://shopify/ProductVariant/41169896669299',sku:'30007',
    price:'129.99',selectedOptions:[],product:{title:'ISO Handles',status:'ACTIVE'}}],
    pageInfo:{hasNextPage:true,endCursor:'cursor-2'}}
  }})}
 }
 const reply=await findShopifyVariants({query:'sku:30007',after:'cursor-1'},env,fake)
 assert.equal(reply.variants[0].id,'41169896669299')
 assert.equal(reply.next,'cursor-2')
 assert.ok(!JSON.stringify(reply).includes('fixture-only'))
 const store=service(':memory:')
 try{assert.throws(()=>store.api('',{action:'shopifyVariants'}),/Access denied/)}
 finally{store.close()}
})
