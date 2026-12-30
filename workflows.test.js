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
 Object.assign(build,{pin:24,hole:25,required:build.s,postDepth:50.8,vtsHitchPinSize:1,vtsFrontHole:false,vtsLiftAssistNeedsTop:true})
 const value={gap:20,clearance:2}
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'configure',kind:'rules',value}))
 assert.throws(()=>config('rules',{value:{gap:-1,clearance:1}}))
 const checkout={kind:'checkout',name:'vts:0',value:{id:'123456'}}
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'configure',...checkout}))
 assert.throws(()=>config('checkout',{name:'vts:0',value:{id:'invalid'}}))
 assert.throws(()=>config('checkout',{name:'unknown',value:{id:'123456'}}))
 assert.throws(()=>config('checkout',{name:'vts:0',value:{id:'42935775395955'}}),/belongs to Shock Absorber/)
 config('checkout',{...checkout,expectedCheckoutId:'42077926293619'})
 const outdated={name:'vts:0',expectedCheckoutId:'42077926293619'}
 assert.throws(()=>config('checkout',{...outdated,value:{id:'654321'}}),/changed in another tab/)
 assert.throws(()=>config('checkout',{...outdated,removeEntry:true}),/changed in another tab/)
 assert.throws(()=>config('checkout',{name:'vts:1',value:{id:'123456'}}),/belongs to 3/)
 assert.throws(()=>config('checkout',{name:'vts:1',value:{id:'42077926293619'}}),/belongs to 3/)
 assert.deepEqual(api('',{action:'catalog'}).checkout,[{name:'vts:0',value:{id:'123456'}}])
 config('checkout',checkout)
 config('checkout',{name:'vts:0',removeEntry:true,expectedCheckoutId:'123456'})
 config('checkout',{name:'vts:0',removeEntry:true})
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'checkoutHistory'}),/Access denied/)
 const history=api(admin,{action:'checkoutHistory'})
 assert.deepEqual(history.map(({action,previous,current,reviewer})=>({action,previous,current,reviewer})),[
  {action:'restore',previous:'123456',current:'42077926293619',reviewer:'reviewer'},
  {action:'save',previous:'42077926293619',current:'123456',reviewer:'reviewer'}
 ])
 assert.equal(Object.hasOwn(api('',{action:'catalog'}),'checkoutHistory'),false)
 const undo={name:'vts:0',undoId:history[0].id}
 assert.throws(()=>config('checkout',{...undo,undoId:history[1].id}),/mapping changed/)
 config('checkout',{name:'vts:1',value:{id:'123456'}})
 assert.throws(()=>config('checkout',undo),/belongs to 3/)
 config('checkout',{name:'vts:1',removeEntry:true})
 assert.deepEqual(config('checkout',undo).checkout,[{name:'vts:0',value:{id:'123456'}}])
 assert.equal(api(admin,{action:'checkoutHistory'})[0].action,'undo')
 assert.throws(()=>config('checkout',undo),/mapping changed/)
 config('checkout',{name:'vts:0',removeEntry:true})
 assert.deepEqual(api('',{action:'catalog'}).checkout,[])
 config('rules',{value})
 config('presets',{name:'Local test',build})
 const name=products(build)[0].key
 config('variants',{name,build,value:{id:'123456',available:true}})
 const catalog=api('',{action:'catalog'})
 assert.equal(catalog.presets[0].value.pin,undefined)
 assert.equal(catalog.presets[0].value.width,build.width)
 for(const key of ['postDepth','hole','vtsHitchPinSize','vtsFrontHole','vtsLiftAssistNeedsTop']){
  assert.equal(catalog.presets[0].value[key],build[key],key)
 }
 assert.equal(assess(build,catalog.rules)[0],'Interference')
 applyCatalog(catalog)
 assert.equal(products(build)[0].id,'123456')
 assert.equal(products({...build,width:build.width+10})[0].id,null)
 const copy={name:'Already in use',build:defaults('REP PR-5000'),createOnly:true}
 const copyResult=config('presets',copy)
 assert.equal(copyResult.presets.find(p=>p.name===copy.name).value.name,'REP PR-5000')
 assert.throws(()=>config('presets',{...copy,build}),/already exists/)
 assert.equal(api('',{action:'catalog'}).presets.find(p=>p.name===copy.name).value.name,'REP PR-5000')
 const rename={kind:'presets',name:'Local test',renameTo:'Renamed test'}
 for(const token of ['',customer])assert.throws(()=>api(token,{action:'configure',...rename}),/Access denied/)
 assert.throws(()=>config('presets',{...rename,renameTo:'Already in use'}),/already in use/)
 config('presets',{name:'Local test',renameTo:' Renamed test '})
 const renamed=api('',{action:'catalog'}).presets
 assert.deepEqual(renamed.map(p=>p.name),['Already in use','Renamed test'])
 assert.deepEqual(renamed[1].value,catalog.presets[0].value)
 const expectedPreset=renamed[1].value
 const dimensions={name:'Renamed test',expectedPreset,build:{...expectedPreset,width:expectedPreset.width+25.4}}
 assert.throws(()=>api(customer,{action:'configure',kind:'presets',...dimensions}),/Access denied/)
 const saved=config('presets',dimensions).presets.find(p=>p.name===dimensions.name)
 assert.deepEqual(saved.value,dimensions.build)
 assert.throws(()=>config('presets',dimensions),/preset changed/)
 assert.throws(()=>config('presets',{...dimensions,expectedPreset:saved.value,build:{...saved.value,width:0}}),/outside the supported range/)
 assert.throws(()=>config('presets',{name:'Local test',renameTo:'Missing source'}),/original preset is missing/)
 config('presets',{name:'Renamed test',removeEntry:true})
 config('presets',{name:'Already in use',removeEntry:true})
 const removed=config('variants',{name,removeEntry:true})
 applyCatalog(removed)
 assert.equal(removed.presets.length,0)
 assert.equal(products(build)[0].available,false)
 close()
})

test('Shopify picker reads a paged catalog without exposing credentials',async()=>{
 const {checkShopifyConnection,findShopifyVariants}=await import('./shopify-catalog.js')
 assert.deepEqual(await findShopifyVariants({},{}),{connected:false})
 assert.deepEqual(await checkShopifyConnection({},()=>assert.fail('Unexpected Shopify request')),{connected:false})
 const env={BUILDLAB_SHOPIFY_SHOP:'test.myshopify.com',BUILDLAB_SHOPIFY_ADMIN_TOKEN:'fixture-only'}
 const fake=async(url,req,expected={query:'sku:30007',after:'cursor-1'})=>{
  assert.equal(url,'https://test.myshopify.com/admin/api/2026-10/graphql.json')
  assert.equal(req.headers['X-Shopify-Access-Token'],'fixture-only')
  assert.equal(req.redirect,'error')
  assert.deepEqual(JSON.parse(req.body).variables,expected)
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
 assert.deepEqual(await checkShopifyConnection(env,(url,req)=>fake(url,req,{query:null,after:null})),{connected:true})
 await assert.rejects(checkShopifyConnection(env,async()=>({ok:false})),/Shopify catalog request failed/)
 assert.ok(!JSON.stringify(reply).includes('fixture-only'))
 const store=service(':memory:')
 try{
  const register=user=>store.api('',{action:'register',user,password:'fixture-password'}).token
  register('reviewer')
  const customer=register('customer')
  assert.throws(()=>store.api('',{action:'shopifyVariants'}),/Access denied/)
  for(const token of ['',customer])assert.throws(()=>store.api(token,{action:'shopifyConnection'}),/Access denied/)
 }
 finally{store.close()}
})

test('reviewer checkout backup import is atomic and preserves unrelated mappings',()=>{
 const {api,close}=service(':memory:')
 const signUp=user=>api('',{action:'register',user,password:'fixture-password'}).token
 const reviewer=signUp('reviewer'),customer=signUp('customer')
 const payload={
  action:'importCheckout',
  backup:{version:1,overrides:[{name:'vts:0',id:'123456'},{name:'vts:1',id:'654321'}]},
  expected:{'vts:0':'42077926293619','vts:1':'42077932585075'}
 }
 const read=()=>api('',{action:'catalog'}).checkout
 try{
  api(reviewer,{action:'configure',kind:'checkout',name:'vts:2',value:{id:'112233'}})
  assert.throws(()=>api(customer,payload),/Access denied/)
  const invalid=structuredClone(payload)
  invalid.backup.overrides[1].id='112233'
  assert.throws(()=>api(reviewer,invalid),/belongs to/)
  assert.deepEqual(read(),[{name:'vts:2',value:{id:'112233'}}])
  assert.equal(api(reviewer,{action:'checkoutHistory'}).length,1)
  api(reviewer,payload)
  assert.deepEqual(read().map(({value})=>value.id),['123456','654321','112233'])
  assert.deepEqual(api(reviewer,{action:'checkoutHistory'}).map(({action})=>action),['import','import','save'])
  assert.throws(()=>api(reviewer,payload),/preview the backup again/)
 }finally{close()}
})
