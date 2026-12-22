import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,mm} from './src/model.js'
import {estimate,inventory} from './src/listings.js'
import {valid} from './src/validate.js'
import {products,cartItems} from './src/shopify.js'
import {service} from './server.js'

function example(){
 const b=defaults('Rogue FM-6 Twin')
 Object.assign(b.mounts,{0:mm(44),1:mm(24),4:mm(24)})
 b.picks={0:'vts',1:'iso3',4:'iso3'}
 return b
}
test('one VTS pair, two individual isolators, unpriced rack and cable components',()=>{
 const b=example()
 assert.ok(valid(b))
 assert.equal(estimate(b).subtotalCents,269898)
 assert.equal(estimate(b).unpriced,5)
 const key=products(b).find(p=>p.name.startsWith('VTS')).key
 b.picks[0]='lite'
 assert.equal(estimate(b).subtotalCents,239898)
 assert.ok(!products(b).some(p=>p.key===key))
 assert.equal(cartItems(products(b)),null)
})
test('incorrect size, hole and width prevent prices and malformed selections are rejected',()=>{
 const b=example()
 b.s=75
 assert.equal(estimate(b).subtotalCents,0)
 b.s=mm(3)
 b.width=mm(45)
 assert.equal(estimate(b).subtotalCents,179998)
 b.hole=mm(.625)
 assert.equal(estimate(b).subtotalCents,0)
 b.picks[1]='vts'
 assert.equal(valid(b),false)
 b.picks={2:'iso2'}
 assert.equal(valid(b),false)
 b.s=mm(2)
 b.hole=mm(1)
 b.picks={1:'iso2'}
 assert.equal(estimate(b).subtotalCents,89999)
 delete b.mounts[1]
 assert.equal(valid(b),false)
})
test('reviewer product overrides persist separately from saved builds',t=>{
 const {api,close}=service(':memory:')
 t.after(close)
 const token=api('',{action:'register',user:'reviewer',password:'test-only-123'}).token
 const update={action:'configure',kind:'listings',name:'vts',value:{sku:'TEST-1',cents:50000,hidden:false}}
 assert.throws(()=>api('',update))
 assert.throws(()=>api(token,{...update,value:{...update.value,cents:-1}}))
 api(token,update)
 const read=()=>api('',{action:'catalog'}).listings
 assert.equal(inventory(read())[0].sku,'TEST-1')
 assert.equal(estimate(example(),read()).subtotalCents,229998)
 api(token,{...update,value:{...update.value,hidden:true}})
 assert.equal(estimate(example(),read()).subtotalCents,179998)
 api(token,{...update,removeEntry:true})
 assert.equal(estimate(example(),read()).subtotalCents,269898)
})


test('PR-5000 reference starts bare and supports the standard VTS conditions',async()=>{
 const {defaults,repReference,mm}=await import('./src/model.js')
 const {fitProduct,listings}=await import('./src/listings.js')
 const rack=defaults(repReference)
 assert.equal(rack.posts,4)
 assert.deepEqual(rack.mounts,{})
 const vts=listings.find(item=>item.id==='vts')
 assert.equal(fitProduct(vts,rack),'')
 assert.ok(fitProduct(vts,{...rack,hole:mm(.75)}))
 assert.ok(fitProduct(vts,{...rack,width:mm(44)}))
})

test('attached VTS is checked again after its rack width changes',async()=>{
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}

 const [initial,...scope]=assess(build,{},[])
 assert.equal(initial,'Dimensional fit within modeled scope')
 assert.match(scope.join(' '),/Operating clearance:.*unverified/)
 assert.match(scope.join(' '),/Structural suitability:.*unverified/)

 build.width=mm(43)
 assert.equal(assess(build,{},[])[0],initial)
 build.width=mm(44)
 const [overLimit,...notes]=assess(build,{},[])
 assert.equal(overLimit,'Interference')
 assert.match(notes.join(' '),/43 in maximum inside rack width/)
})

test('FitCheck flags missing horns and a 50 mm latch for ISO Handles',async()=>{
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009L',handles:'30007'}
 const result=assess(build,{},[])
 assert.equal(result[0],'Interference')
 assert.match(result.join(' '),/28–30 mm VTS latch/)
 assert.match(result.join(' '),/Select VTS weight horns/)
 build.vtsHardware.latch='30009S'
 build.vtsHardware.horns='3000WH9'
 assert.equal(assess(build,{},[])[0],'Dimensional fit within modeled scope')
})

test('loaded width is screened against the chosen VTS horn length',async()=>{
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 build.plate=mm(17)
 build.thickness=mm(10)
 assert.match(assess(build,{},[]).join(' '),/exceeds the selected 9 in horn/)
 build.vtsHardware.horns='3000WH12'
 assert.equal(assess(build,{},[])[0],'Dimensional fit within modeled scope')
 build.thickness=mm(12.1)
 assert.match(assess(build,{},[]).join(' '),/exceeds the selected 12 in horn/)
})
