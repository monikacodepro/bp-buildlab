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
 build.vtsFrontHole=true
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
 build.vtsFrontHole=true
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
 build.vtsFrontHole=true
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

test('published cable travel matches Rev C for each supported rack height',async()=>{
 const {presets}=await import('./src/model.js')
 const rogue=presets['Rogue FM-6 Twin'].publishedCableTravel
 const ares=presets['REP Ares 2.0'].publishedCableTravel
 assert.deepEqual(rogue,{
  [mm(80)]:{250:mm(74.7),300:mm(65)},
  [mm(90)]:{250:mm(94.7),300:mm(85)},
  [mm(100)]:{250:mm(114.7),300:mm(105)}
 })
 assert.deepEqual(ares,{[mm(80)]:mm(71.3),[mm(93)]:mm(94.9)})
})

test('VTS estimate includes the selected hook once and prices separate accessories',()=>{
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 assert.equal(estimate(build).subtotalCents,89900)
 assert.equal(estimate(build).unpriced,1)
 build.vtsHardware.latch='30010CS'
 assert.equal(estimate(build).subtotalCents,91900)
 build.vtsHardware={latch:'30010CS',horns:'3000WH9',handles:'30007',perch:'3000VTSSA'}
 const quote=estimate(build)
 assert.equal(quote.subtotalCents,156399)
 assert.equal(quote.rows.find(row=>row.sku==='30010CS').cents,0)
 assert.equal(quote.rows.filter(row=>row.sku==='3000VTSSA').length,2)
 assert.equal(quote.unpriced,2)
})

test('Shopify link contains exactly one VTS pair package for each latch option',async()=>{
 const {vtsPackageCartUrl,vtsPackageCheckout}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 assert.equal(vtsPackageCartUrl(build),null)
 assert.match(vtsPackageCheckout(build).issue,/Choose a VTS latch hook/)
 assert.match(vtsPackageCheckout({...build,mounts:{}}).issue,/Mount the VTS pair/)
 const variants={
  '30009S':'42077926293619','30009L':'42077932585075',
  '30010CS':'42077926326387','30010S':'42077926326387',
  '30010CL':'42077932617843','30010L':'42077932617843'
 }
 for(const [latch,id] of Object.entries(variants)){
  build.vtsHardware={latch}
  assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/'+id+':1')
 }
 assert.equal(vtsPackageCartUrl({...build,width:mm(44)}),null)
 assert.match(vtsPackageCheckout({...build,width:mm(44)}).issue,/43 in inside width/)
 assert.match(vtsPackageCheckout({...build,vtsFrontHole:false,vtsHardware:{latch:'30009S'}}).issue,/front-facing holes/)
 assert.equal(vtsPackageCartUrl({...build,picks:{0:'lite'}}),null)
})

test('2×2 VTS is a separate planning option and 2×3 requires rectangular uprights',async()=>{
 const {fitProduct,listings}=await import('./src/listings.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('Custom rack')
 build.s=mm(2)
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts22'}
 build.vtsHardware={latch:'30010CS',perch:'3000VTSSA'}
 assert.ok(valid(build))
 assert.equal(fitProduct(listings.find(p=>p.id==='vts22'),build),'')
 assert.match(fitProduct(listings.find(p=>p.id==='vts23'),build),/requires 2 × 3 in/)
 assert.equal(estimate(build).subtotalCents,91900)
 assert.equal(estimate(build).rows.length,2)
 assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/42077926457459:1')
})

test('small VTS pairs keep each size-specific variant mapping',async()=>{
 const {vtsVariantId,vtsPackageCartUrl}=await import('./src/shopify.js')
 const options=['30009S','30009L','30010CS','30010CL']
 assert.deepEqual(options.map(latch=>vtsVariantId('vts22',latch)),
  ['42077926424691','42077932716147','42077926457459','42077932748915'])
 assert.deepEqual(options.map(latch=>vtsVariantId('vts23',latch)),
  ['42077926359155','42077932650611','42077926391923','42077932683379'])
 const build=defaults('Custom rack')
 build.s=mm(2)
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts23'}
 build.vtsHardware={latch:'30009S'}
 assert.equal(vtsPackageCartUrl(build),null)
 build.postDepth=mm(3)
 assert.ok(valid(build))
 for(const [latch,id] of options.map(latch=>[latch,vtsVariantId('vts23',latch)])){
  build.vtsHardware.latch=latch
  assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/'+id+':1')
 }
 assert.equal(vtsPackageCartUrl({...build,s:mm(3),postDepth:mm(2)}),null)
})

test('Shopify cart includes selected 3×3 accessories with package quantities',async()=>{
 const {vtsPackageCartUrl,vtsPackageCheckoutItems}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9',handles:'30007',perch:'3000VTSSA'}
 const cart='https://bulletprooffitnessequipment.com/cart/'
 assert.equal(vtsPackageCartUrl(build),cart+
  '42077926293619:1,42231322476659:1,41169896669299:1,42935883694195:2,42935775395955:2')
 assert.deepEqual(vtsPackageCheckoutItems(build).at(-1),{id:'42935775395955',quantity:2,labels:['Shock Absorber']})
 build.vtsHardware.horns='3000WH12'
 build.vtsHardware.perch='3000VTSD'
 assert.equal(vtsPackageCartUrl(build),cart+
  '42077926293619:1,41440868925555:1,41169896669299:1,42935883694195:2')
 assert.equal(vtsPackageCartUrl({...build,hole:mm(.75)}),null)
 delete build.vtsHardware.horns
 assert.equal(vtsPackageCartUrl(build),null)
})

test('hitch-pin latch adds a separate unpriced requirement without adding a Shopify item',async()=>{
 const {lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30010CS'}
 const pins=row=>row.name.startsWith('Rack-matched horizontal hitch pins')
 assert.equal(lines(build).filter(pins).length,1)
 assert.equal(estimate(build).subtotalCents,91900)
 assert.equal(estimate(build).unpriced,2)
 assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/42077926326387:1')
 build.vtsHardware.latch='30009S'
 assert.equal(lines(build).filter(pins).length,0)
 assert.equal(estimate(build).unpriced,1)
})

test('checkout uses saved package and accessory overrides without changing defaults',async()=>{
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 const overrides=[{name:'vts:0',value:{id:'1234'}},{name:'3000WH9',value:{id:'5678'}}]
 assert.equal(vtsPackageCartUrl(build,[],overrides),'https://bulletprooffitnessequipment.com/cart/1234:1,5678:1')
 assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/42077926293619:1,42231322476659:1')
})

test('FitCheck and checkout agree on the selected trolley perch hole sizes',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 assert.ok(vtsPackageCartUrl(build))
 const custom={...build,name:'Custom rack',hole:mm(.75)}
 assert.match(assess(custom,{},[]).join(' '),/Trolley Perches require/)
 assert.equal(vtsPackageCartUrl(custom),null)
 custom.hole=mm(.625)
 assert.ok(vtsPackageCartUrl(custom))
 delete custom.hole
 assert.match(assess(custom,{},[]).join(' '),/Enter the rack hole diameter to check/)
})

test('a workbook-excluded specialty bar flags FitCheck and hides VTS checkout',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsBar='Rogue MG4CN'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Rogue MG4CN is listed as incompatible/)
 assert.equal(vtsPackageCartUrl(build),null)
 delete build.vtsBar
 assert.ok(vtsPackageCartUrl(build))
})

test('standard VTS hitch-pin hooks distinguish unknown and absent lateral holes',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHardwareNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.vtsFrontHole=true
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30010L'}
 build.pin=mm(.98)
 assert.match(vtsHardwareNotice(build),/mid-rep catching/)
 assert.match(assess(build,{},[]).join(' '),/Confirm whether.*lateral through-holes/)
 build.vtsThroughHole=false
 assert.ok(valid(build))
 assert.equal(vtsPackageCartUrl(build),null)
 assert.equal(assess(build,{},[])[0],'Interference')
 build.vtsThroughHole=true
 assert.ok(vtsPackageCartUrl(build))
 assert.equal(assess(build,{},[])[0],'Dimensional fit within modeled scope')
 build.vtsHardware.latch='30009S'
 assert.doesNotMatch(vtsHardwareNotice(build),/through-hole|mid-rep/)
})

test('front-hole latch distinguishes absent, present and unverified front-facing holes',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 assert.match(assess(build,{},[]).join(' '),/Confirm whether.*front-facing holes/)
 build.vtsFrontHole=false
 assert.ok(valid(build))
 assert.equal(vtsPackageCartUrl(build),null)
 assert.equal(assess(build,{},[])[0],'Interference')
 build.vtsFrontHole=true
 assert.ok(vtsPackageCartUrl(build))
 assert.equal(assess(build,{},[])[0],'Dimensional fit within modeled scope')
})

test('blocked upright tops flag VTS installation and hide the Shopify link',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsFrontHole=true
 assert.match(assess(build,{},[]).join(' '),/Installation access: confirm/)
 build.vtsTopAccess=false
 assert.ok(valid(build))
 assert.equal(vtsPackageCartUrl(build),null)
 assert.match(assess(build,{},[]).join(' '),/requires access to the tops/)
 build.vtsTopAccess=true
 assert.ok(vtsPackageCartUrl(build))
 assert.doesNotMatch(assess(build,{},[]).join(' '),/Installation access: confirm/)
})

test('front-hole hook tips are checked only for the applicable latch',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHardwareNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsFrontHole=true
 assert.match(assess(build,{},[]).join(' '),/Hook tips: confirm/)
 build.vtsHookTips=false
 assert.ok(valid(build))
 assert.equal(vtsPackageCartUrl(build),null)
 assert.match(assess(build,{},[]).join(' '),/requires compatible hook tips/)
 build.vtsHardware.latch='30010CS'
 assert.ok(vtsPackageCartUrl(build))
 build.vtsHardware.latch='30009S'
 build.vtsHookTips=true
 assert.ok(vtsPackageCartUrl(build))
 assert.match(vtsHardwareNotice({...build,hole:mm(.625)}),/HTVTS retrofit/)
})

test('workbook bar-tilt advisory applies to front-hole latches without blocking checkout',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHardwareNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsFrontHole=true
 build.vtsAsymmetricTilt=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/uneven bar tilt/)
 assert.match(vtsHardwareNotice(build),/uneven bar tilt/)
 assert.ok(vtsPackageCartUrl(build))
 build.vtsHardware.latch='30010CS'
 assert.doesNotMatch(vtsHardwareNotice(build),/uneven bar tilt/)
})

test('nominal hitch-pin size is checked independently of measured diameter',async()=>{
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30010CS'}
 build.vtsThroughHole=true
 build.vtsHitchPinSize=.625
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/nominal hitch pin does not match/)
 build.vtsHitchPinSize=1
 const fit=assess(build,{},[]).join(' ')
 assert.match(fit,/Nominal hitch-pin size matches/)
 assert.match(fit,/Enter the measured diameter/)
 build.vtsHardware.latch='30009S'
 assert.doesNotMatch(assess(build,{},[]).join(' '),/Nominal hitch-pin size/)
})

test('uneven loading is flagged only when standard VTS weight horns are selected',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHornLoadingNotice}=await import('./src/vtsHardware.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 assert.match(vtsHornLoadingNotice(build),/Confirm that plate loading/)
 build.vtsHornLoadBalanced=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Planned plate loading is uneven/)
 build.vtsHornLoadBalanced=true
 assert.equal(vtsHornLoadingNotice(build),'')
 build.vtsHornLoadBalanced=false
 delete build.vtsHardware.horns
 assert.equal(vtsHornLoadingNotice(build),'')
})

test('switching to VTS Lite excludes standard horns and handles from the parts list and estimate',async()=>{
 const {vtsLiteAccessoryNotice}=await import('./src/vtsHardware.js')
 const {lines}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9',handles:'30007'}
 assert.ok(lines(build).some(row=>row.name.includes('3000WH9')))
 assert.equal(vtsLiteAccessoryNotice(build),'')
 build.picks[0]='lite'
 assert.match(vtsLiteAccessoryNotice(build),/weight horns and ISO Handles are incompatible/)
 assert.ok(lines(build).every(row=>!row.name.includes('3000WH9')&&!row.name.includes('30007')))
 assert.equal(estimate(build).subtotalCents,59900)
})

test('3×3 trolley supports are excluded from both smaller VTS sizes',async()=>{
 const {lines}=await import('./src/checks.js')
 const {vtsPerchExclusion}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('Custom rack')
 build.mounts[0]=mm(40)
 build.s=mm(2)
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 for(const [size,depth,id] of [
  ['vts22',2,'42077926424691'],['vts23',3,'42077926359155']
 ]){
  build.picks={0:size}
  build.postDepth=mm(depth)
  assert.match(vtsPerchExclusion(build),/require 3×3 uprights/)
  assert.ok(lines(build).every(row=>!row.name.includes('3000VTSD')&&!row.name.includes('3000VTSSA')))
  assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/'+id+':1')
 }
})

test('Ares placement checks the workbook rule without claiming clearance',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsFrontHole=true
 build.vtsAresPlacement='conflict'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/above the Ares trolley/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsAresPlacement='correct'
 assert.ok(vtsPackageCartUrl(build))
 assert.match(assess(build,{},[]).join(' '),/loaded-plate clearance are unverified/)
 build.vtsAresPlacement='unverified'
 assert.match(assess(build,{},[]).join(' '),/Ares placement unverified/)
})

test('perches placed at or above the trolleys are flagged even with compatible rack holes',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsFrontHole=true
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 assert.match(vtsPerchNotice(build),/Confirm the perches will sit below/)
 build.vtsPerchBelow=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Trolley Perches must sit below/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsPerchBelow=true
 assert.ok(vtsPackageCartUrl(build))
 assert.doesNotMatch(assess(build,{},[]).join(' '),/Trolley Perches must sit below/)
 build.vtsPerchBelow=false
 delete build.vtsHardware.perch
 assert.ok(vtsPackageCartUrl(build))
})

test('perch thumb-nut status is checked only when perches are selected',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsFrontHole=true
 build.vtsHardware={latch:'30009S',perch:'3000VTSD'}
 build.vtsPerchBelow=true
 assert.match(vtsPerchNotice(build),/Confirm the rear thumb nuts/)
 build.vtsPerchLocked=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/rear thumb nuts are not secured/)
 assert.ok(vtsPackageCartUrl(build))
 build.vtsPerchLocked=true
 assert.doesNotMatch(assess(build,{},[]).join(' '),/rear thumb nuts/)
 build.vtsPerchLocked=false
 delete build.vtsHardware.perch
 assert.doesNotMatch(assess(build,{},[]).join(' '),/rear thumb nuts/)
})

test('Shock Absorber seating is checked only when absorbers are selected',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsFrontHole=true
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 assert.match(vtsPerchNotice(build),/Confirm that each Shock Absorber is seated/)
 build.vtsAbsorbersSeated=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Shock Absorbers are not seated/)
 assert.match(vtsPerchNotice(build),/Shock Absorbers are not seated/)
 assert.ok(vtsPackageCartUrl(build))
 build.vtsAbsorbersSeated=true
 assert.doesNotMatch(assess(build,{},[]).join(' '),/Shock Absorbers are not seated/)
 build.vtsAbsorbersSeated=false
 build.vtsHardware.perch='3000VTSD'
 assert.doesNotMatch(vtsPerchNotice(build),/Shock Absorber/)
})

test('ISO Handles placement checks one handle per trolley without changing cart quantities',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHandlesNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsFrontHole=true
 build.vtsHardware={latch:'30009S',horns:'3000WH9',handles:'30007'}
 const cart=vtsPackageCartUrl(build)
 assert.match(vtsHandlesNotice(build),/Confirm one ISO Handle per VTS trolley/)
 build.vtsHandlesOnePerTrolley=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/require one handle in each/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsHandlesOnePerTrolley=true
 assert.doesNotMatch(assess(build,{},[]).join(' '),/require one handle in each/)
 delete build.vtsHardware.handles
 assert.equal(vtsHandlesNotice(build),'')
})

test('12-inch VTS horns show unverified side clearance without changing checkout',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHornSideClearanceNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH12'}
 assert.match(assess(build,{},[]).join(' '),/Side clearance for the 12-inch VTS horns is unverified/)
 assert.match(vtsPackageCartUrl(build),/41440868925555:1$/)
 build.vtsHardware.horns='3000WH9'
 assert.equal(vtsHornSideClearanceNotice(build),'')
 build.vtsHardware.horns='3000WH12'
 build.picks[0]='lite'
 assert.equal(vtsHornSideClearanceNotice(build),'')
})

test('Ares loaded-horn advisory applies to shallow four-post rack depths only',async()=>{
 const {vtsAresCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH12'}
 build.vtsAresPlacement='correct'
 for(const depth of [16,24]){
  build.front=mm(depth)
  assert.match(assess(build,{},[]).join(' '),/may interfere with the Ares stack shrouds/)
 }
 build.front=mm(30)
 assert.doesNotMatch(vtsAresCheck(build).note,/may interfere/)
 build.front=mm(16)
 build.posts=6
 assert.doesNotMatch(vtsAresCheck(build).note,/may interfere/)
 build.posts=4
 delete build.vtsHardware.horns
 assert.doesNotMatch(vtsAresCheck(build).note,/may interfere/)
})

test('planned VTS travel cannot cross the parked Ares trolley on a shared upright',async()=>{
 const {vtsAresCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsAresPlacement='correct'
 assert.match(vtsAresCheck(build).note,/Confirm the planned VTS travel/)
 build.vtsAresTravelCrosses=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/travel crosses the parked Ares trolley/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsAresTravelCrosses=false
 assert.ok(vtsPackageCartUrl(build))
 assert.match(vtsAresCheck(build).note,/Full travel and loaded-plate clearance are unverified/)
 delete build.vtsAresPlacement
 build.vtsAresTravelCrosses=true
 assert.equal(vtsAresCheck(build).issue,'')
})

test('both workbook absorber faces are recorded without changing estimates or checkout',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 const cart=vtsPackageCartUrl(build), subtotal=estimate(build).subtotalCents
 assert.match(vtsPerchNotice(build),/orientation unverified/)
 for(const [springUp,face] of [[true,'four-spring'],[false,'firm']]){
  build.vtsAbsorberSpringUp=springUp
  assert.ok(valid(build))
  assert.ok(assess(build,{},[]).join(' ').includes(face+' side up'))
  assert.ok(vtsPerchNotice(build).includes(face+' side up'))
  assert.equal(vtsPackageCartUrl(build),cart)
  assert.equal(estimate(build).subtotalCents,subtotal)
 }
 build.vtsHardware.perch='3000VTSD'
 assert.doesNotMatch(vtsPerchNotice(build),/orientation/)
})

test('PR-5000 bottom obstructions block checkout for the perch and absorber setup only',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 assert.match(vtsPerchNotice(build),/crossmember or gusset blocks the perch/)
 build.vtsLowerAccess=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/crossmember or gusset blocks access/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsLowerAccess=true
 assert.ok(vtsPackageCartUrl(build))
 assert.match(vtsPerchNotice(build),/Spring compression under load is unverified/)
 build.vtsLowerAccess=false
 build.vtsHardware.perch='3000VTSD'
 assert.ok(vtsPackageCartUrl(build))
})

test('blocked rear thumb-nut access is flagged even when lower access is clear',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 build.vtsLowerAccess=true
 build.vtsPerchLocked=true
 assert.match(vtsPerchNotice(build),/Confirm rear thumb-nut access/)
 build.vtsPerchRearAccess=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Rear thumb-nut access is blocked/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsPerchRearAccess=true
 assert.ok(vtsPackageCartUrl(build))
 assert.doesNotMatch(vtsPerchNotice(build),/access is blocked/)
})

test('missing side hex ports block checkout only when standard VTS horns are selected',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 assert.match(assess(build,{},[]).join(' '),/Confirm both threaded outer side hex ports/)
 build.vtsHornPortsAvailable=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/require threaded outer side hex ports/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsHornPortsAvailable=true
 assert.ok(vtsPackageCartUrl(build))
 build.vtsHornPortsAvailable=false
 delete build.vtsHardware.horns
 assert.ok(vtsPackageCartUrl(build))
})

test('ISO Handles latch engagement warns independently of placement',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsHandlesNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9',handles:'30007'}
 build.vtsHandlesOnePerTrolley=true
 const cart=vtsPackageCartUrl(build)
 assert.match(vtsHandlesNotice(build),/Confirm both ISO Handles engage/)
 build.vtsHandlesLatched=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/do not engage the VTS latch hooks/)
 assert.match(vtsHandlesNotice(build),/do not engage the VTS latch hooks/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsHandlesLatched=true
 assert.doesNotMatch(vtsHandlesNotice(build),/engage/)
 delete build.vtsHardware.handles
 assert.equal(vtsHandlesNotice(build),'')
})

test('PR-5000 perch and absorber setup checks the workbook minimum above the mounting pin hole',async()=>{
 const {assess}=await import('./src/checks.js')
 const {vtsPerchNotice}=await import('./src/vtsHardware.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',perch:'3000VTSSA'}
 build.vtsLowerAccess=true
 build.vtsPerchRearAccess=true
 assert.match(vtsPerchNotice(build),/Mounting pin clearance is unverified/)
 build.vtsPerchPinClearance=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Available clearance is below the workbook minimum/)
 assert.match(vtsPerchNotice(build),/at least 4¼ in/)
 assert.equal(vtsPackageCartUrl(build),null)
 build.vtsPerchPinClearance=true
 assert.ok(vtsPackageCartUrl(build))
 assert.doesNotMatch(vtsPerchNotice(build),/below the workbook minimum/)
 build.vtsPerchPinClearance=false
 build.vtsHardware.perch='3000VTSD'
 assert.ok(vtsPackageCartUrl(build))
})

test('Universal Ladder Hook is a reference for selected standard 3×3 and Lite pairs only',async()=>{
 const {universalLadderHookReference}=await import('./src/vtsHardware.js')
 const {lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30010CS'}
 assert.match(universalLadderHookReference(build),/30011U.*28–50 mm/)
 assert.ok(!lines(build).some(row=>row.name.includes('30011U')))
 assert.equal(vtsPackageCartUrl(build),'https://bulletprooffitnessequipment.com/cart/42077926326387:1')
 build.picks[0]='lite'
 assert.match(universalLadderHookReference(build),/Operating clearance.*unverified/)
 build.picks[0]='vts22'
 assert.equal(universalLadderHookReference(build),'')
 delete build.mounts[0]
 build.picks[0]='vts'
 assert.equal(universalLadderHookReference(build),'')
})

test('Feather Barbell planning checks the 3×3 latch, horns, and rack width',async()=>{
 const {vtsFeatherBarCheck}=await import('./src/vtsHardware.js')
 const {lines}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsFeatherBarPlanned=true
 build.vtsHardware={latch:'30009L'}
 assert.ok(valid(build))
 assert.match(vtsFeatherBarCheck(build).issue,/28–30 mm.*weight horns/)
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 assert.equal(vtsFeatherBarCheck(build).issue,'')
 assert.ok(!lines(build).some(row=>row.name.includes('3000FB')))
 build.width=mm(44)
 assert.match(vtsFeatherBarCheck(build).issue,/43 in or less/)
 build.picks[0]='lite'
 assert.match(vtsFeatherBarCheck(build).issue,/excludes.*VTS Lite/)
})

test('ALL BAR planning applies the workbook width bands and latch requirement',async()=>{
 const {vtsAllBarCheck}=await import('./src/vtsHardware.js')
 const {lines,assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsAllBar='BPAB35'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/39–40 in of inside rack width/)
 build.width=mm(40)
 assert.equal(vtsAllBarCheck(build).issue,'')
 build.width=mm(41)
 build.vtsAllBar='BPAB36'
 assert.equal(vtsAllBarCheck(build).issue,'')
 assert.match(vtsAllBarCheck(build).note,/Operating clearance remains unverified/)
 assert.ok(!lines(build).some(row=>row.name.includes('BPAB36')))
 build.vtsHardware.latch='30009L'
 assert.match(vtsAllBarCheck(build).issue,/28–30 mm VTS latch/)
 build.vtsAllBar='BPAB40'
 assert.match(vtsAllBarCheck(build).issue,/J-hooks only/)
})

test('Launch Pad reference checks rack width and dedicated hardware without changing checkout',async()=>{
 const {vtsLaunchPadCheck}=await import('./src/vtsHardware.js')
 const {lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsLaunchPadPlanned=true
 assert.match(vtsLaunchPadCheck(build).issue,/weight horns.*dedicated.*safety pins/i)
 build.vtsHardware.horns='3000WH9'
 build.vtsLaunchHooks='30010LPS'
 build.vtsLaunchSafetyPins=true
 assert.ok(valid(build))
 assert.equal(vtsLaunchPadCheck(build).issue,'')
 assert.match(vtsLaunchPadCheck(build).note,/offset remain unverified/)
 assert.ok(!lines(build).some(row=>row.name.includes('3000LP')))
 assert.ok(vtsPackageCartUrl(build))
 build.width=mm(38)
 assert.match(vtsLaunchPadCheck(build).issue,/39–43 in/)
 build.vtsLaunchPadPlanned=false
 assert.equal(vtsLaunchPadCheck(build).issue,'')
})

test('High/Low Pulley planning flags an occupied upright without adding a checkout item',async()=>{
 const {vtsHighLowCheck}=await import('./src/vtsHardware.js')
 const {assess,lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 const cart=vtsPackageCartUrl(build)
 build.vtsHighLowUpright='occupied'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/cannot share an upright occupied by an Ares/)
 assert.equal(vtsPackageCartUrl(build),cart)
 assert.ok(!lines(build).some(row=>row.name.includes('30008')))
 build.vtsHighLowUpright='clear'
 assert.equal(vtsHighLowCheck(build).issue,'')
 assert.match(vtsHighLowCheck(build).note,/cable clearance remain unverified/)
 build.hole=mm(.625)
 assert.match(vtsHighLowCheck(build).issue,/requires nominal 1-inch holes/)
})

test('Lift Assist Direct Hang checks workbook configurations without modeling the travel loss',async()=>{
 const {vtsLiftAssistCheck}=await import('./src/vtsHardware.js')
 const {lines,assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsLiftAssist='30101'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/30100.*bare VTS/)
 build.vtsLiftAssist='30100'
 assert.equal(vtsLiftAssistCheck(build).issue,'')
 build.vtsHardware.horns='3000WH9'
 assert.match(vtsLiftAssistCheck(build).issue,/30101.*horns or handles/)
 build.vtsLiftAssist='30101'
 assert.equal(vtsLiftAssistCheck(build).issue,'')
 assert.match(vtsLiftAssistCheck(build).note,/Exact travel loss is unverified/)
 assert.ok(!lines(build).some(row=>row.name.includes('30101')))
})

test('Hexport ISO Handles require the rear interface and exclude VTS Lite',async()=>{
 const {vtsHexportCheck}=await import('./src/vtsHardware.js')
 const {lines,assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHexportMount='front'
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/do not fit the front barbell latch clamp/)
 assert.match(vtsHexportCheck(build).issue,/Select VTS weight horns/)
 build.vtsHexportMount='rear'
 build.vtsHardware={horns:'3000WH9'}
 assert.equal(vtsHexportCheck(build).issue,'')
 assert.ok(!lines(build).some(row=>row.name.includes('300071H')))
 build.picks[0]='lite'
 assert.match(vtsHexportCheck(build).issue,/incompatible with VTS Lite/)
})

test('360 Bearing Handles planning checks tubes, plates, VTS size and rack holes',async()=>{
 const {vtsBearingHandlesCheck}=await import('./src/vtsHardware.js')
 const {assess,lines}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsBearingHandlesPlanned=true
 assert.match(vtsBearingHandlesCheck(build).note,/Confirm VTS Telescopic Tubes/)
 build.vtsBearingTube=false
 build.vtsBearingThreeSetting=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/3001TT.*300111.*weight horns/)
 build.vtsBearingTube=true
 build.vtsBearingThreeSetting=true
 build.vtsHardware.horns='3000WH9'
 assert.equal(vtsBearingHandlesCheck(build).issue,'')
 assert.ok(!lines(build).some(row=>row.name.includes('BP360BH')||row.name.includes('3001TT')))
 build.hole=mm(.625)
 assert.match(vtsBearingHandlesCheck(build).issue,/1-inch holes/)
 build.picks[0]='lite'
 assert.match(vtsBearingHandlesCheck(build).issue,/incompatible with VTS Lite/)
})

test('Swivel Handles allow front-hole hooks and distinguish the recommended hitch-pin option',async()=>{
 const {vtsSwivelHandleCheck}=await import('./src/vtsHardware.js')
 const {assess,lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsSwivelPlanned=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/Select a VTS latch for the Swivel Handles.*Select VTS weight horns/)
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 assert.equal(vtsSwivelHandleCheck(build).issue,'')
 assert.match(vtsSwivelHandleCheck(build).note,/Front-hole hooks are supported/)
 const cart=vtsPackageCartUrl(build)
 assert.ok(cart)
 assert.equal(vtsPackageCartUrl({...build,vtsSwivelPlanned:false}),cart)
 assert.ok(!lines(build).some(row=>row.name.includes('BPSHV')))
 build.vtsHardware.latch='30010CS'
 assert.match(vtsSwivelHandleCheck(build).note,/rack-matched horizontal hitch pins/)
 build.picks[0]='lite'
 assert.match(vtsSwivelHandleCheck(build).issue,/incompatible with VTS Lite/)
})

test('3D and Adjustable Handles planning checks the dual-port interface and horns',async()=>{
 const {vtsDualPortHandleCheck}=await import('./src/vtsHardware.js')
 const {assess,lines}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 const cart=vtsPackageCartUrl(build)
 build.vtsDualPortHandle='BP3DH1'
 assert.match(vtsDualPortHandleCheck(build).note,/Confirm the dual small VTS hex ports/)
 build.vtsDualSmallPorts=false
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/single large hex port is incompatible.*weight horns/)
 assert.match(vtsDualPortHandleCheck(build).note,/Smith-mode locking hook as still in testing/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsDualPortHandle='BPAH1'
 build.vtsDualSmallPorts=true
 build.vtsHardware.horns='3000WH9'
 assert.equal(vtsDualPortHandleCheck(build).issue,'')
 assert.match(vtsDualPortHandleCheck(build).note,/Neutral-grip rotation is unavailable/)
 assert.ok(!lines(build).some(row=>row.name.includes('BPAH1')))
 build.picks[0]='lite'
 assert.equal(vtsDualPortHandleCheck(build).note,'')
})

test('ALL BAR warns about the upper envelope for the documented 36-inch PR-5000 setup',async()=>{
 const {vtsAllBarCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsAllBar='BPAB36'
 const cart=vtsPackageCartUrl(build)
 assert.doesNotMatch(vtsAllBarCheck(build).note,/increase the top envelope/)
 build.vtsAllBarUpperSetup=true
 assert.ok(valid(build))
 assert.equal(vtsAllBarCheck(build).issue,'')
 assert.match(assess(build,{},[]).join(' '),/top crossmember and pull-up bar/)
 assert.match(vtsAllBarCheck(build).note,/Operating clearance remains unverified/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsAllBar='BPAB35'
 assert.doesNotMatch(vtsAllBarCheck(build).note,/increase the top envelope/)
})

test('Launch Pad side clearance uses the centered platform width and does not imply travel clearance',async()=>{
 const {vtsLaunchPadCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsLaunchPadPlanned=true
 build.vtsLaunchHooks='30010LPS'
 build.vtsLaunchSafetyPins=true
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 assert.match(assess(build,{},[]).join(' '),/4[.]75 in of nominal side clearance per side when centered at rest/)
 for(const [width,gap] of [[39,'3.75'],[43,'5.75']]){
  build.width=mm(width)
  assert.ok(vtsLaunchPadCheck(build).note.includes(gap+' in of nominal side clearance'))
 }
 assert.match(vtsLaunchPadCheck(build).note,/Operating clearance.*unverified/)
 build.width=mm(38)
 assert.match(vtsLaunchPadCheck(build).issue,/39–43 in/)
 assert.doesNotMatch(vtsLaunchPadCheck(build).note,/nominal side clearance/)
})

test('High/Low Pulley front obstruction is separate from unverified motion clearance',async()=>{
 const {vtsHighLowCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsHighLowUpright='clear'
 const cart=vtsPackageCartUrl(build)
 assert.match(vtsHighLowCheck(build).note,/25[.]16 in front projection/)
 build.vtsHighLowFrontBlocked=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/obstruction was reported in the planned High[/]Low Pulley front path/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsHighLowFrontBlocked=false
 assert.equal(vtsHighLowCheck(build).issue,'')
 assert.match(vtsHighLowCheck(build).note,/swivel and cable clearance remain unverified/)
 delete build.vtsHighLowUpright
 assert.equal(vtsHighLowCheck(build).note,'')
})

test('inward rear Isolator gets the workbook four-post advisory without asserting clearance',async()=>{
 const {vtsRearAttachmentNotice}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 const cart=vtsPackageCartUrl(build)
 build.vtsRearAttachment='inward'
 build.front=mm(16)
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/inward-facing Isolator.*16- and 24-inch/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.posts=6
 assert.doesNotMatch(vtsRearAttachmentNotice(build),/can interfere/)
 build.posts=4
 build.vtsRearAttachment='parked'
 assert.match(vtsRearAttachmentNotice(build),/remains unverified/)
 assert.doesNotMatch(vtsRearAttachmentNotice(build),/can interfere/)
 delete build.vtsRearAttachment
 assert.equal(vtsRearAttachmentNotice(build),'')
})

test('Launch Pad swing obstruction remains separate from nominal side clearance and checkout',async()=>{
 const {vtsLaunchPadCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S',horns:'3000WH9'}
 build.vtsLaunchPadPlanned=true
 build.vtsLaunchHooks='30010LPS'
 build.vtsLaunchSafetyPins=true
 const cart=vtsPackageCartUrl(build)
 assert.match(vtsLaunchPadCheck(build).note,/crossmembers, stabilizer bars, and rear attachments/)
 build.vtsLaunchSwingBlocked=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/obstruction was reported in the planned Launch Pad swing path/)
 assert.match(vtsLaunchPadCheck(build).note,/4[.]75 in of nominal side clearance/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsLaunchSwingBlocked=false
 assert.equal(vtsLaunchPadCheck(build).issue,'')
 assert.match(vtsLaunchPadCheck(build).note,/Operating clearance.*unverified/)
})

test('Lift Assist flags planned full-height travel without estimating the travel loss',async()=>{
 const {vtsLiftAssistCheck}=await import('./src/vtsHardware.js')
 const {assess}=await import('./src/checks.js')
 const {vtsPackageCartUrl}=await import('./src/shopify.js')
 const build=defaults('REP PR-5000')
 build.mounts[0]=mm(40)
 build.picks={0:'vts'}
 build.vtsHardware={latch:'30009S'}
 build.vtsLiftAssist='30100'
 const cart=vtsPackageCartUrl(build)
 build.vtsLiftAssistNeedsTop=true
 assert.ok(valid(build))
 assert.match(assess(build,{},[]).join(' '),/requires full upright height/)
 assert.equal(vtsPackageCartUrl(build),cart)
 build.vtsLiftAssistNeedsTop=false
 assert.equal(vtsLiftAssistCheck(build).issue,'')
 assert.match(vtsLiftAssistCheck(build).note,/Exact travel loss is unverified/)
 delete build.vtsLiftAssist
 assert.equal(vtsLiftAssistCheck(build).issue,'')
})
