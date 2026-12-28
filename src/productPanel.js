import iso from './product-images/iso.jpg?inline'
import vts from './product-images/vts.jpg?inline'
import lite from './product-images/lite.jpg?inline'
import {vtsHardwareNotice,vtsPerchNotice,vtsHandlesNotice,vtsHornLoadingNotice,vtsHornSideClearanceNotice,vtsLiteAccessoryNotice,vtsPerchExclusion,universalLadderHookReference} from './vtsHardware.js'
import {lines} from './checks.js'
import {repReference} from './model.js'
import {inventory,fitProduct,source,usd,estimate} from './listings.js'
const photos={iso,vts,lite}
const aresPlacement='On a PR-5000 with Ares, the matrix specifies placing the standard VTS above the Ares trolley with the VTS latch facing into the rack.'
const aresClearance='The trolleys cannot pass on the same upright. Full VTS travel and loaded-plate clearance are unverified.'
const el=id=>document.getElementById(id)
function node(parent,type,text,cls=''){
 const item=document.createElement(type)
 item.textContent=text
 item.className=cls
 parent.append(item)
 return item
}
export function productPanel(b,entries,choose){
 const items=inventory(entries),quote=estimate(b,entries)
 for(const id of ['partsEstimate','reviewEstimate']){
  const box=el(id)
  box.replaceChildren()
  const hasPrices=quote.rows.some(row=>row.cents!==null)
  const accessoryExclusion=vtsLiteAccessoryNotice(b)||vtsPerchExclusion(b)
  node(box,'b',hasPrices?'Estimated attachments · '+usd(quote.subtotalCents):'No priced attachments in this build')
  if(accessoryExclusion)node(box,'p',accessoryExclusion,'problem')
  const ladderReference=universalLadderHookReference(b)
  if(id==='partsEstimate'&&ladderReference){
   const details=node(box,'details','')
   node(details,'summary','Universal Ladder Hook compatibility')
   node(details,'p',ladderReference,'muted')
  }
  const hornSideNotice=vtsHornSideClearanceNotice(b)
  if(hornSideNotice)node(box,'p',hornSideNotice,'problem')
  if(id==='reviewEstimate'&&b.vtsHornLoadBalanced===false){
   const loadingNotice=vtsHornLoadingNotice(b)
   if(loadingNotice)node(box,'p',loadingNotice,'problem')
  }
  for(const row of quote.rows){
   const label=(row.mount?row.mount+' · ':'')+row.name
   const price=row.issue||(row.cents==null?'Unpriced':row.included?'Included in VTS package':usd(row.cents))
   node(box,'div',label+' · '+price,row.issue?'problem':'')
  }
  if(id==='reviewEstimate'&&b.name==='REP Ares 2.0'){
   node(box,'b','VTS with Ares · Placement guidance')
   node(box,'div',aresPlacement)
   node(box,'div',aresClearance,'muted')
  }
  const hardwareNotice=vtsHardwareNotice(b)
  if(id==='reviewEstimate'&&hardwareNotice){
   node(box,'div',hardwareNotice,hardwareNotice.startsWith('Required')?'problem':'muted')
  }
  const handlesNotice=vtsHandlesNotice(b)
  if(id==='reviewEstimate'&&handlesNotice)
   node(box,'div',handlesNotice,handlesNotice.startsWith('ISO Handles:')?'problem':'muted')
  const perchNotice=vtsPerchNotice(b)
  if(id==='reviewEstimate'&&perchNotice)node(box,'div',perchNotice,'muted')
  node(box,'div',quote.unpriced+' unpriced parts-list entries, including the rack. USD before tax and shipping.','muted')
  if(id==='reviewEstimate'&&quote.unpriced){
   const remainingPrices=new Map()
   for(const row of quote.rows){
    if(row.cents!==null)remainingPrices.set(row.name,(remainingPrices.get(row.name)??0)+1)
   }
   const details=node(box,'details','')
   node(details,'summary','See unpriced parts')
   const list=node(details,'ul','')
   for(const {name,quantity} of lines(b)){
    const unpriced=quantity-(remainingPrices.get(name)??0)
    if(unpriced>0)node(list,'li',unpriced+' × '+name)
   }
  }
 }
 for(const row of quote.rows){
  if(row.slot==null)continue
  const btn=el('parts').querySelector('[data-slot="'+row.slot+'"]')
  if(btn)btn.style.setProperty('--thumb','url("'+photos[row.image]+'")')
 }
 const input=el('productSearch'),filter=el('productGroup')
 function draw(){
  const panel=el('productResults')
  panel.replaceChildren()
  for(const p of items){
   const query=input.value.toLowerCase().trim()
   if(p.hidden||filter.value&&filter.value!==p.group||![p.name,p.description,p.sku,p.variant].join(' ').toLowerCase().replaceAll('×','x').includes(query.replaceAll('×','x')))continue
   const card=node(panel,'div','','productCard')
   const photo=node(card,'img','')
   photo.src=photos[p.image]
   photo.alt=p.group+' product photo'
   const info=node(card,'div','')
   const link=node(info,'a',p.name)
   link.href=source(p)
   link.target='_blank'
   link.rel='noopener noreferrer'
   node(info,'div',(p.baseSku?'From ':'')+usd(p.cents)+' · '+p.post+'×'+(p.postDepth??p.post)+' in','rate')
   node(info,'div',p.description)
   node(info,'div',[p.sku?'SKU '+p.sku:p.baseSku?'Matrix base SKU '+p.baseSku:'',p.variant?'Variant '+p.variant:'Shopify checkout mapping pending'].filter(Boolean).join(' · '),'muted')
   if(p.id==='vts'&&b.name===repReference){
    node(info,'div','Matrix base SKU '+p.baseSku+' · Install over the top of the uprights. Requires compatible VTS latch hooks and tips. Maximum inside width is 43 in. Installation and travel depend on the actual hardware.','muted')
   }
   if(p.id==='vts'&&b.name==='REP Ares 2.0'){
    node(info,'div',aresPlacement+' '+aresClearance,'muted')
   }
   const issue=fitProduct(p,b)
   if(issue)node(card,'div',issue,'problem')
   const actions=node(card,'div','','productActions')
   for(const slot of p.slots){
    const active=b.picks?.[slot]===p.id
    const side=slot===0?'pair':slot===4?'left':'right'
    const btn=node(actions,'button',(active?'Unlink ':slot in b.mounts?'Use for ':'Add ')+side)
    btn.disabled=!!issue&&!active
    btn.setAttribute('aria-label',btn.textContent+' · '+p.name)
    btn.onclick=()=>choose(slot,active?null:p.id)
   }
  }
  if(!panel.children.length)node(panel,'p','No matching products. Try another name or category.')
 }
 input.oninput=filter.onchange=draw
 draw()
}

