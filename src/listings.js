import {vtsHardwareLines,vtsPostSize,vtsRequiredPins} from './vtsHardware.js'
import {mm,parts,repReference,postDepth} from './model.js'

// Storefront snapshot. Prices are USD cents, never checkout authorization.
// Model slots match the existing 3D publisher. Both Isolators use the same family photo.
export const listings=[
 {id:'vts',name:'VTS Rack Attachment (pair)',group:'VTS',slots:[0],post:3,cents:89900,
  handle:'vts-rack-attachment-pair-11',variant:'42077926293619',image:'vts',baseSku:'30001',
  description:'Roller carriages for a guided barbell. Front-hole latch, 28–30 mm bar.'},
 {id:'vts23',name:'VTS Rack Attachment 2×3 (pair)',group:'VTS',slots:[0],post:2,postDepth:3,cents:89900,
  handle:'vts-rack-attachment-pair-11',variant:'42077926359155',image:'vts',baseSku:'30002',
  description:'For nominal 2-inch wide × 3-inch deep uprights.'},
 {id:'vts22',name:'VTS Rack Attachment 2×2 (pair)',group:'VTS',slots:[0],post:2,cents:89900,
  handle:'vts-rack-attachment-pair-11',variant:'42077926424691',image:'vts',baseSku:'30003',
  description:'For nominal square 2×2 uprights. Confirm availability with Bulletproof.'},
 {id:'lite',name:'VTS Lite (pair)',group:'VTS',slots:[0],post:3,cents:59900,
  handle:'vts-lite-rack-attachment-pair-1',variant:'42077913153651',image:'lite',
  description:'Lightweight roller carriages for a guided bar. Confirm the bar and latch options.'},
 {id:'iso3',name:'Isolator 3×3',group:'Isolator',slots:[4,1],post:3,cents:89999,
  handle:'isolator-3x3-2',variant:'67224021991539',image:'iso',
  description:'Single rack-mounted lever with adjustable pads. Black finish, 1-inch pin.'},
 {id:'iso2',name:'Isolator 2×2 / 2×3',group:'Isolator',slots:[4,1],post:2,cents:89999,
  handle:'isolator-2x2-2x3-1',variant:'67224171184243',image:'iso',
  description:'Single lever attachment for smaller posts. Black finish, 1-inch pin. Builder models square posts only.'}
]
export const usd=cents=>'$'+(cents/100).toFixed(2)
export const source=p=>'https://bulletprooffitnessequipment.com/products/'+p.handle+(p.variant?'?variant='+p.variant:'')
export function inventory(entries=[]){
 return listings.map(p=>({...p,sku:'',hidden:false,...entries.find(e=>e.name===p.id)?.value}))
}
export function validPicks(b){
 return b.picks===undefined||!!b.picks&&typeof b.picks==='object'&&!Array.isArray(b.picks)&&
 Object.entries(b.picks).every(([key,id])=>/^[014]$/.test(key)&&key in b.mounts&&listings.some(p=>p.id===id&&p.slots.includes(+key)))
}
export function fitProduct(p,b){
 const near=(value,inches)=>Math.abs(value-mm(inches))<.05
 if(p.hidden)return 'Listing disabled locally'
 const expectedDepth=p.postDepth??p.post
 if(!near(b.s,p.post)||!near(postDepth(b),expectedDepth)){
  return 'Check upright dimensions · requires '+p.post+' × '+expectedDepth+' in (width × depth)'
 }
 if(p.id==='vts'&&b.name===repReference&&(!near(b.hole,1)||!near(b.pitch,2)))return 'PR-5000 reference requires 1 in holes and 2 in spacing'
 if(p.group==='VTS'){
  if(b.width>mm(43)+.05)return 'Above the tested 43 in inside width'
  if(b.hole&&![1,.75,.625].some(n=>near(b.hole,n)))return 'Check hole size · 1, ¾ or ⅝ in'
 }else if((b.hole&&!near(b.hole,1))||(b.pin&&!near(b.pin,1)))return 'Check the 1 in pin option'
 return ''
}
// Active Shopify CSV listings. Hook options are included in the VTS package.
const vtsAccessoryPrices={
 '30007':12999,
 '3000WH9':11900,
 '3000WH12':12900,
 '3000VTSD':9900,
 '3000VTSSA':9900
}
export function estimate(b,entries){
 const items=inventory(entries),rows=[]
 for(const key of Object.keys(b.mounts)){
  const p=items.find(item=>item.id===b.picks?.[key]&&item.slots.includes(+key))
  if(!p)continue
  const issue=fitProduct(p,b)
  const latch=+key===0&&vtsPostSize(b)?b.vtsHardware?.latch:undefined
  const cents=p.cents+(latch?.startsWith('30010')?2000:0)
  rows.push({slot:+key,latch,mount:parts[key],name:p.name,image:p.image,sku:p.sku||null,variant:p.variant,source:source(p),issue,cents:issue?null:cents})
 }
 const vts=rows.find(row=>row.slot===0&&vtsPostSize(b))
 for(const name of vtsHardwareLines(b)){
  const sku=name.split(' · ').at(-1)
  const included=sku===vts?.latch
  rows.push({name,sku,included,cents:included?(vts.cents==null?null:0):(vtsAccessoryPrices[sku]??null)})
 }
 const priced=rows.filter(r=>r.cents!==null)
 return {currency:'USD',basis:'Product estimates only. Excludes unmapped items, tax and shipping.',rows,
  subtotalCents:priced.reduce((n,r)=>n+r.cents,0),unpriced:1+Object.keys(b.mounts).length+vtsHardwareLines(b).length+Number(!!vtsRequiredPins(b))-priced.length}
}

