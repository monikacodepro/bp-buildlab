import {inventory,source} from './listings.js'
import {products,variants} from './shopify.js'
export let catalog={presets:[],variants:[],rules:{gap:0,clearance:0}}
export function applyCatalog(data){
 catalog=data
 for(const key of Object.keys(variants))delete variants[key]
 for(const {name,value} of data.variants)variants[name]=value
}
export function dashboard({api,bind,read,list,refresh,tab}){
 const panel=document.getElementById('adminPanel')
 panel.replaceChildren()
 function node(parent,tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
 }
 function button(parent,title,fn){
  const btn=node(parent,'button',title)
  bind(btn,fn)
  return btn
 }
 function input(parent,labelText,value,type='text'){
  const label=node(parent,'label',labelText)
  const field=node(label,'input','')
  field.type=type
  if(type==='checkbox')field.checked=value
  else field.value=value
  return field
 }
 async function save(data){
  applyCatalog(await api('configure',data))
  refresh()
  await list()
  document.getElementById('feedback').textContent='Local settings updated'
 }
 function remove(parent,name){
  button(parent,'Remove',async()=>{
   if(confirm('Remove this local entry? Saved builds will remain unchanged.'))await save({kind:tab,name,removeEntry:true})
  })
 }
 if(tab==='rules'){
  node(panel,'p','Local screening thresholds in millimeters. These apply across builds and do not establish safety. Zero disables the extra margin.')
  const gap=input(panel,'Minimum mount gap (0–300 mm)',catalog.rules.gap,'number')
  const clearance=input(panel,'Minimum hole minus pin diameter (0–20 mm)',catalog.rules.clearance,'number')
  gap.step=clearance.step='any'
  button(panel,'Save thresholds',()=>save({kind:tab,value:{gap:gap.valueAsNumber,clearance:clearance.valueAsNumber}}))
 }
 if(tab==='presets'){
  node(panel,'p','Add the current rack, attachments and cable mode to every local builder. To update, load the preset in the editor, edit it and reuse its name.')
  const name=input(panel,'Preset name','')
  name.maxLength=60
  button(panel,'Publish current setup',async()=>{
   const title=name.value.trim()
   if(!title)throw Error('Enter a preset name')
   if(catalog.presets.some(p=>p.name===title)&&!confirm('Replace this local preset?'))return
   await save({kind:tab,name:title,build:read()})
  })
  for(const item of catalog.presets){
   const card=node(panel,'div','')
   card.className='version'
   node(card,'b',item.name)
   node(card,'p',item.value.name+' · '+item.value.posts+' posts · '+item.value.h+' mm')
   remove(card,item.name)
  }
 }
 if(tab==='variants'){
  node(panel,'h2','Bulletproof catalog')
  node(panel,'p','Local overrides apply after refreshing the builder. The public demo uses bundled prices. Model slots refer to CAD & 3D models.')
  for(const p of inventory(catalog.listings)){
   const card=node(panel,'details','')
   card.className='version'
   node(card,'summary',p.name+(p.hidden?' · hidden':''))
   const link=node(card,'a',p.variant?'Store variant '+p.variant:'Store product')
   link.href=source(p)
   link.target='_blank'
   link.rel='noopener'
   node(card,'p','Model slots · '+(p.group==='VTS'?'VTS pair':'Left and right isolator'))
   const sku=input(card,'Supplier SKU',p.sku)
   sku.maxLength=80
   const price=input(card,'Estimate in USD',p.cents/100,'number')
   price.step='.01'
   price.min='0'
   const hidden=input(card,'Hide listing',p.hidden,'checkbox')
   button(card,'Save product',()=>save({kind:'listings',name:p.id,value:{sku:sku.value,cents:Math.round(price.valueAsNumber*100),hidden:hidden.checked}}))
   if(catalog.listings?.some(e=>e.name===p.id))button(card,'Restore listing',()=>save({kind:'listings',name:p.id,removeEntry:true}))
  }
  node(panel,'h2','Local variant mappings')
  node(panel,'p','Map the current build or edit saved variants. Availability is manual. No changes are sent to Shopify.')
  const current=products(read()).map(p=>p.key)
  for(const key of new Set([...current,...Object.keys(variants)])){
   const card=node(panel,'div','')
   card.className='version'
   const [name,rack,h,w,f,r,n,s,p]=key.split('|')
   node(card,'b',name+(current.includes(key)?' · current':''))
   node(card,'p',rack+' · '+n+' posts · height '+h+', inside '+w+', bays '+f+' / '+r+', post '+s+', pitch '+p+' mm')
   const id=input(card,'Variant ID',variants[key]?.id??'')
   const active=input(card,'Available locally',variants[key]?.available??false,'checkbox')
   button(card,'Save mapping',()=>save({kind:tab,name:key,build:read(),value:{id:id.value.trim(),available:active.checked}}))
   if(variants[key])remove(card,key)
  }
 }
}

