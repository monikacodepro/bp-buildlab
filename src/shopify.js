import {estimate,fitProduct,inventory,usd} from './listings.js'
import {presets} from './model.js'
import {vtsHardwareLines,vtsPerchIssue,vtsBarIssue,vtsThroughHoleIssue,vtsFrontHoleIssue,vtsTopAccessIssue,vtsHookTipsIssue,vtsAresCheck,vtsPerchPlacementIssue,vtsLowerAccessCheck,vtsHornPortCheck} from './vtsHardware.js'
import {lines} from './checks.js'
// Only exact configuration mappings are eligible for a Shopify payload.
export const variants={}
export function products(b){
 return lines(b).map(row=>{
 const key=[row.name,b.name,b.h,b.width,b.front,b.rear,b.posts,b.s,b.pitch,...(b.postDepth!=null&&b.postDepth!==b.s?[b.postDepth]:[])].join('|')
 const variant=variants[key]
 return {...row,key,id:variant?.id??null,available:variant?.available===true&&!!variant.id}
 })
}
export function cartItems(rows){
 if(!rows.length||rows.some(r=>!r.available))return null
 const totals=new Map()
 for(const {id,quantity} of rows)totals.set(id,(totals.get(id)||0)+quantity)
 return [...totals].map(([id,quantity])=>({id,quantity}))
}
// Shopify groups straight and curved hitch-pin hooks by bar size.
const vtsVariantIds={
 vts:['42077926293619','42077932585075','42077926326387','42077932617843'],
 vts23:['42077926359155','42077932650611','42077926391923','42077932683379'],
 vts22:['42077926424691','42077932716147','42077926457459','42077932748915']
}
const latchOption={'30009S':0,'30009L':1,'30010CS':2,'30010S':2,'30010CL':3,'30010L':3}
export function vtsVariantId(size,latch,overrides){
 if(!Object.hasOwn(vtsVariantIds,size)||!Object.hasOwn(latchOption,latch))return null
 const option=latchOption[latch]
 return checkoutVariantId(size+':'+option,overrides) 
}
const vtsAccessoryVariants={
 '3000WH9':'42231322476659',
 '3000WH12':'41440868925555',
 '30007':'41169896669299',
 '3000VTSD':'42935883694195',
 '3000VTSSA':'42935775395955'
}
const packageSizes={vts:'3×3',vts23:'2×3',vts22:'2×2'}
const packageHooks=['Front-hole · 28–30 mm','Front-hole · 50 mm','Hitch-pin · 28–30 mm','Hitch-pin · 50 mm']
const accessoryNames={
 '3000WH9':'9-inch weight horns',
 '3000WH12':'12-inch weight horns',
 '30007':'ISO Handles',
 '3000VTSD':'Trolley Perch',
 '3000VTSSA':'Shock Absorber'
}
export const checkoutMappings=[
 ...Object.entries(vtsVariantIds).flatMap(([size,ids])=>ids.map((id,i)=>({
  name:size+':'+i,label:packageSizes[size]+' pair · '+packageHooks[i],id
 }))),
 ...Object.entries(vtsAccessoryVariants).map(([sku,id])=>({
  name:sku,label:accessoryNames[sku]+' · '+sku,id
 }))
]
export function checkoutVariantId(name,overrides=[]){
 const mapping=checkoutMappings.find(item=>item.name===name)
 if(!mapping)return null
 return overrides.find(item=>item.name===name)?.value.id??mapping.id
}
export function checkoutBackupEntries(backup){
 if(backup?.version!==1||!Array.isArray(backup.overrides)||backup.overrides.length>checkoutMappings.length)
  throw Error('Choose a version 1 BuildLab checkout backup.')
 const names=new Set()
 return backup.overrides.map(entry=>{
  const {name,id}=entry??{}
  if(!checkoutMappings.some(item=>item.name===name)||names.has(name)||typeof id!=='string'||!/^[1-9][0-9]{0,19}$/.test(id))
   throw Error('The backup contains an invalid or repeated checkout mapping.')
  names.add(name)
  return {name,id}
 })
}
function vtsAccessoryIssue(build){
 if(build.picks?.[0]!=='vts')return ''
 const {handles,horns,latch}=build.vtsHardware??{}
 const hornIssue=vtsHornPortCheck(build).issue
 if(hornIssue)return hornIssue
 const barIssue=vtsBarIssue(build)||vtsThroughHoleIssue(build)||vtsFrontHoleIssue(build)||vtsTopAccessIssue(build)||vtsHookTipsIssue(build)||vtsAresCheck(build).issue
 if(barIssue)return barIssue
 const perchIssue=vtsPerchIssue(build)||vtsPerchPlacementIssue(build)||vtsLowerAccessCheck(build).issue
 if(perchIssue)return perchIssue
 if(handles&&(!horns||!latch||latch.endsWith('L')))
  return 'For ISO Handles, choose VTS weight horns and a 28–30 mm latch pair in Parts.'
 return ''
}
export function vtsPackageCheckout(build,settings,overrides){
 const size=build.picks?.[0]
 if(!Object.hasOwn(packageSizes,size))return {items:[],issue:''}
 if(!Object.hasOwn(build.mounts,0))return {items:[],issue:'Mount the VTS pair in Parts to continue.'}
 const listing=inventory(settings).find(item=>item.id===size)
 const fitIssue=fitProduct(listing,build)
 if(fitIssue)return {items:[],issue:fitIssue}
 const id=vtsVariantId(size,build.vtsHardware?.latch,overrides)
 if(!id)return {items:[],issue:'Choose a VTS latch hook option in Parts to continue.'}
 const issue=vtsAccessoryIssue(build)
 if(issue)return {items:[],issue}
 const items=new Map([[id,{id,quantity:1,labels:[packageSizes[size]+' VTS pair with hooks']}]])
 for(const part of vtsHardwareLines(build)){
  const sku=part.split(' · ').at(-1)
  if(!Object.hasOwn(vtsAccessoryVariants,sku))continue
  const accessoryId=checkoutVariantId(sku,overrides)
  const label=accessoryNames[sku]
  const item=items.get(accessoryId)
  if(item){
   item.quantity++
   if(!item.labels.includes(label))item.labels.push(label)
  }else items.set(accessoryId,{id:accessoryId,quantity:1,labels:[label]})
 }
 return {items:[...items.values()],issue:''}
}
export function vtsPackageCheckoutItems(build,settings,overrides){
 return vtsPackageCheckout(build,settings,overrides).items
}
function packageCartUrl(items){
 if(!items.length)return null
 return 'https://bulletprooffitnessequipment.com/cart/'+items.map(({id,quantity})=>id+':'+quantity).join(',')
}
export function vtsPackageCartUrl(build,settings,overrides){
 return packageCartUrl(vtsPackageCheckoutItems(build,settings,overrides))
}
export function updateVtsCheckout(build,settings,overrides){
 const section=document.getElementById('vtsCheckout')
 const link=document.getElementById('vtsCheckoutLink')
 const status=document.getElementById('vtsCheckoutStatus')
 const preview=document.getElementById('vtsCheckoutPreview')
 const rows=document.getElementById('vtsCheckoutRows')
 section.hidden=!['vts','vts22','vts23'].includes(build.picks?.[0])
 const {items,issue}=vtsPackageCheckout(build,settings,overrides)
 const url=packageCartUrl(items)
 link.hidden=preview.hidden=!url
 if(url)link.href=url
 else link.removeAttribute('href')
 rows.replaceChildren(...items.map(({id,quantity,labels})=>{
  const row=document.createElement('li')
  row.textContent=quantity+' × '+labels.join(' / ')+' · Variant '+id
  return row
 }))
 const message=url?
  'Includes the selected VTS pair, bundled hooks, and selected VTS accessories. The rack, separate hitch pins, and other attachments are excluded.':
  issue
 if(status.textContent!==message)status.textContent=message
}
export function cartUI(read,settings=()=>[]){
 const el=id=>document.getElementById(id)
 const key='bp-local-cart-v1'
 let rows=JSON.parse(localStorage.getItem(key)||'[]')
 function render(){
 el('clearCart').hidden=!rows.length
 const panel=el('basketRows')
 panel.replaceChildren()
 for(const item of rows){
 const row=document.createElement('div')
 row.className='version'
 const variant=variants[item.key]
 const label=document.createElement('p')
 label.textContent=item.name+(item.included?' · Included in VTS package':item.estimateCents!=null?' · '+usd(item.estimateCents*item.quantity)+' estimated':'')+' · '+(variant?.available&&variant.id?'Local variant '+variant.id:'Unavailable · no active variant')
 row.append(label)
 for(const change of [-1,1]){
 const btn=document.createElement('button')
 btn.textContent=change===1?'+':'−'
 btn.setAttribute('aria-label',(change===1?'Increase ':'Decrease ')+item.name)
 btn.onclick=()=>{
 item.quantity+=change
 rows=rows.filter(r=>r.quantity>0)
 render()
 }
 if(change===1)row.append(String(item.quantity)+' ')
 row.append(btn)
 }
 panel.append(row)
 }
 if(!rows.length)panel.textContent='Your local cart is empty.'
 else{
  const summary=document.createElement('p')
  const cents=rows.reduce((n,r)=>n+(r.estimateCents??0)*r.quantity,0)
  summary.textContent='Estimated subtotal at time of adding · '+usd(cents)+' USD · Excludes '+rows.filter(r=>r.estimateCents==null).reduce((n,r)=>n+r.quantity,0)+' unpriced items, tax and shipping.'
  panel.append(summary)
 }
 localStorage.setItem(key,JSON.stringify(rows))
 el('basketCount').textContent=rows.reduce((sum,r)=>sum+r.quantity,0)
 }
 el('addLocal').onclick=()=>{
 const build=read(),quote=estimate(build,settings())
 const items=products(build)
 for(const item of presets[build.name]?.referenceOnly?items.slice(1):items){
 const price=quote.rows.find(row=>row.name===item.name)
 item.estimateCents=price?.cents??null
 item.included=price?.included&&price.cents===0
 const found=rows.find(r=>r.key===item.key&&(r.estimateCents??null)===item.estimateCents)
 if(found)found.quantity+=item.quantity
 else rows.push(item)
 }
 render()
 el('basket').showModal()
 }
 el('viewLocal').onclick=()=>{render();el('basket').showModal()}
 el('clearCart').onclick=()=>{
 rows=[]
 render()
 el('closeCart').focus()
 }
 el('closeCart').onclick=()=>el('basket').close()
 render()
}

