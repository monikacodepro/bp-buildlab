import {downloadFile} from './download.js'
import {defaults,inch,mm,postDepth,presets} from './model.js'
import {inventory,source} from './listings.js'
import {checkoutBackupEntries,checkoutMappings,checkoutVariantId,products,variants} from './shopify.js'
let checkoutHistoryOpen=false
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
  const displayInches=millimeters=>Number((millimeters/inch).toFixed(3))
  function rackDimensions(build){
   return [
    ['h','Upright height',build.h],
    ['width','Inside width',build.width],
    ['front',build.posts===2?'Foot depth':'Front bay depth',build.front],
    ...(build.posts===6?[['rear','Rear bay depth',build.rear]]:[]),
    ['s','Post width',build.s],
    ['postDepth','Post depth',postDepth(build)],
    ['pitch','Hole spacing',build.pitch]
   ]
  }
  function showRackDimensions(card,build){
   const list=node(card,'dl','')
   list.className='rackDimensions'
   node(list,'dt','Uprights')
   node(list,'dd',String(build.posts))
   for(const [,label,millimeters] of rackDimensions(build)){
    node(list,'dt',label)
    node(list,'dd',displayInches(millimeters)+' in')
   }
  }
  node(panel,'h2','Built-in racks')
  node(panel,'p','These racks already appear in the builder. Create an editable preset to set your own dimensions, thumbnail, or 3D model.')
  for(const rack of Object.keys(presets)){
   const card=node(panel,'div','')
   card.className='version'
   node(card,'h3',rack)
   const build=defaults(rack)
   showRackDimensions(card,build)
   const customize=node(card,'details','')
   node(customize,'summary','Customize this rack')
   const name=input(customize,'Editable preset name',rack+' preset')
   name.maxLength=60
   button(customize,'Create editable preset',()=>{
    const title=name.value.trim()
    if(!title)throw Error('Enter a preset name')
    return save({kind:tab,name:title,build,createOnly:true})
   })
  }
  node(panel,'h2','Saved rack presets')
  node(panel,'p','Publish the current builder setup as a rack preset. You can edit dimensions on a saved preset below.')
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
   node(card,'h3',item.name)
   node(card,'p',item.value.name)
   showRackDimensions(card,item.value)
   if(item.thumbnail){
    const image=node(card,'img','')
    image.className='rackPresetThumbnail'
    image.src=import.meta.env.BASE_URL+'api/preset-thumbnail/'+item.thumbnail
    image.alt='Thumbnail for '+item.name
   }
   const thumbnailFile=input(card,'Rack thumbnail','', 'file')
   thumbnailFile.accept='image/jpeg,image/png,image/webp'
   button(card,'Upload rack thumbnail',async()=>{
    const file=thumbnailFile.files[0]
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)
     throw Error('Choose a JPEG, PNG or WebP image up to 10 MB.')
    const canvas=document.createElement('canvas')
    let image
    try{image=await createImageBitmap(file)}
    catch{throw Error('BuildLab could not read that image.')}
    try{
     const scale=Math.min(1,360/Math.max(image.width,image.height))
     canvas.width=Math.max(1,Math.round(image.width*scale))
     canvas.height=Math.max(1,Math.round(image.height*scale))
     const context=canvas.getContext('2d')
     context.fillStyle='#fff'
     context.fillRect(0,0,canvas.width,canvas.height)
     context.drawImage(image,0,0,canvas.width,canvas.height)
    }finally{image.close()}
    for(const quality of [0.85,0.65,0.45,0.25]){
     const thumbnail=canvas.toDataURL('image/jpeg',quality).split(',')[1]
     if(thumbnail&&thumbnail.length<=30000)return save({kind:tab,name:item.name,thumbnail})
    }
    throw Error('This image is too detailed for a thumbnail. Choose a smaller image.')
   })
   if(item.thumbnail)button(card,'Remove rack thumbnail',()=>save({kind:tab,name:item.name,thumbnail:null}))
   const model=node(card,'details','')
   node(model,'summary','Rack 3D model')
   node(model,'p','Use a self-contained GLB. The builder centers it, aligns it to the floor, and scales it to the preset height.')
   if(item.rackModel)node(model,'p',item.rackModel.filename)
   const modelFile=input(model,'Rack model (.glb)','','file')
   modelFile.accept='.glb,model/gltf-binary'
   button(model,'Upload rack model',async()=>{
    const file=modelFile.files[0]
    if(!file||!file.name.toLowerCase().endsWith('.glb')||file.size===0||file.size>50*1024*1024)
     throw Error('Choose a .glb rack model up to 50 MB.')
    const response=await fetch(import.meta.env.BASE_URL+'api/upload',{
     method:'POST',
     headers:{Authorization:sessionStorage.bpToken||'','X-Name':encodeURIComponent(file.name),'X-Rack-Preset':encodeURIComponent(item.name)},
     body:file
    })
    const result=await response.json()
    if(!response.ok)throw Error(result.error||'Rack model upload failed.')
    await list()
    document.getElementById('feedback').textContent='Rack model uploaded'
   })
   if(item.rackModel){
    const alignment=item.rackModel.alignment??{yaw:0,x:0,z:0}
    const yaw=input(model,'Rotation (degrees)',alignment.yaw,'number')
    const x=input(model,'Left/right offset (in)',alignment.x,'number')
    const z=input(model,'Front/back offset (in)',alignment.z,'number')
    yaw.title='Rotate around the vertical axis.'
    x.title='Positive values shift the model right in the front view.'
    z.title='Positive values shift the model toward the front.'
    for(const field of [yaw,x,z])field.step='0.1'
    button(model,'Save model alignment',()=>{
     if(![yaw,x,z].every(field=>Number.isFinite(field.valueAsNumber)))
      throw Error('Enter a number in each alignment field. Use 0 to reset a field.')
     return save({kind:tab,name:item.name,rackAlignment:{
      id:item.rackModel.id,yaw:yaw.valueAsNumber,x:x.valueAsNumber,z:z.valueAsNumber
     }})
    })
    button(model,'Remove rack model',()=>save({kind:tab,name:item.name,removeRackModel:true}))
   }
   const dimensions=node(card,'details','')
   node(dimensions,'summary','Edit dimensions')
   const current=item.value
   const fields=rackDimensions(current).map(([key,label,millimeters])=>{
    const displayed=displayInches(millimeters)
    const field=input(dimensions,label+' (in)',displayed,'number')
    field.step='0.001'
    return {key,field,displayed}
   })
   button(dimensions,'Save dimensions',()=>{
    const changes=fields.filter(({field,displayed})=>field.valueAsNumber!==displayed)
    if(!changes.length)return
    if(changes.some(({field})=>!Number.isFinite(field.valueAsNumber)))throw Error('Enter a number for each rack dimension.')
    const build={...current}
    for(const {key,field} of changes)build[key]=mm(field.valueAsNumber)
    if(changes.some(({key})=>key==='s'||key==='postDepth')){
     if(!changes.some(({key})=>key==='postDepth'))build.postDepth=postDepth(current)
     if(build.postDepth===build.s)delete build.postDepth
    }
    const spec=presets[current.name]
    if(spec&&changes.some(({key})=>{
     if(key==='h')return !spec.height.some(height=>mm(height)===build.h)
     if(key==='front')return !spec.front.some(depth=>mm(depth)===build.front)
     if(key==='rear')return mm(spec.rear)!==build.rear
     return key!=='width'||!spec.referenceOnly
    }))build.name='Custom rack'
    if(Object.values(build.mounts).some(height=>height>build.h))
     throw Error('Lower the mounted attachments in the builder before saving this upright height.')
    return save({kind:tab,name:item.name,build,expectedPreset:current})
   })
   const rename=node(card,'details','')
   node(rename,'summary','Rename preset')
   const title=input(rename,'New preset name',item.name)
   title.maxLength=60
   button(rename,'Save preset name',()=>{
    const renameTo=title.value.trim()
    if(!renameTo)throw Error('Enter a preset name')
    if(renameTo===item.name)return
    return save({kind:tab,name:item.name,renameTo})
   })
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
  node(panel,'h2','VTS Shopify checkout mappings')
  node(panel,'p','These IDs control the Shopify cart link in the server-backed builder. The GitHub Pages demo uses the bundled defaults.')
  const history=node(panel,'details','')
  history.className='version'
  node(history,'summary','Checkout mapping history')
  node(history,'p','Shows the 20 most recent checkout mapping changes. You can undo the latest change for each mapping.')
  const historyRows=node(history,'div','')
  historyRows.setAttribute('aria-live','polite')
  async function loadHistory(){
   if(historyRows.getAttribute('aria-busy')==='true')return
   historyRows.setAttribute('aria-busy','true')
   historyRows.textContent='Loading recent changes...'
   try{
    const changes=await api('checkoutHistory')
    historyRows.replaceChildren()
    if(!changes.length){historyRows.textContent='No checkout mapping changes recorded yet.';return}
    const list=node(historyRows,'ul','')
    const seen=new Set()
    for(const entry of changes){
     const label=checkoutMappings.find(item=>item.name===entry.name)?.label??entry.name
     const row=node(list,'li',label)
     const action={restore:'Restored tested ID',save:'Saved override',undo:'Undid change',import:'Imported backup'}[entry.action]
     node(row,'p',action+': '+entry.previous+' to '+entry.current)
     node(row,'p',entry.reviewer+' | '+new Date(entry.created).toLocaleString())
     if(!seen.has(entry.name)&&entry.action!=='undo'){
      button(row,'Undo change',async()=>{
       if(confirm('Restore '+label+' to variant ID '+entry.previous+'?'))
        await save({kind:'checkout',name:entry.name,undoId:entry.id})
      })
     }
     seen.add(entry.name)
    }
   }catch(error){historyRows.textContent=error.message}
   finally{historyRows.removeAttribute('aria-busy')}
  }
  button(history,'Load recent changes',loadHistory)
  history.addEventListener('toggle',()=>{
   if(!history.isConnected)return
   checkoutHistoryOpen=history.open
   if(history.open)void loadHistory()
  })
  history.open=checkoutHistoryOpen
  const picker=node(panel,'section','')
  picker.className='version'
  node(picker,'h3','Shopify variant picker')
  const search=input(picker,'Product or SKU','')
  search.maxLength=150
  const targetLabel=node(picker,'label','Checkout mapping')
  const target=node(targetLabel,'select','')
  const pickerCheckoutIds=new Map()
  for(const item of checkoutMappings){
   const activeId=checkoutVariantId(item.name,catalog.checkout)
   pickerCheckoutIds.set(item.name,activeId)
   target.add(new Option(item.label+' · '+activeId,item.name))
  }
  const results=node(picker,'div','')
  results.setAttribute('aria-live','polite')
  let selected
  let searched=''
  async function lookup(after=null){
   selected=undefined
   results.textContent='Loading Shopify variants…'
   const reply=await api('shopifyVariants',{query:searched,after})
   results.replaceChildren()
   if(!reply.connected){
    results.textContent='Shopify is not connected. Configure the server connection to search live variants.'
    return
   }
   if(!reply.variants.length)node(results,'p','No variants found.')
   const choiceLabel=node(results,'label','Shopify variant')
   const choices=node(choiceLabel,'select','')
   choices.add(new Option('Choose a variant',''))
   for(const variant of reply.variants){
    const options=variant.options.map(option=>option.value).join(' / ')
    const label=[variant.title,options,variant.sku,variant.price,variant.id,variant.active?'':'Inactive'].filter(Boolean).join(' · ')
    const option=new Option(label,variant.id)
    option.disabled=!variant.active
    choices.add(option)
   }
   choices.onchange=()=>{selected=choices.value}
   button(results,'Save selected variant',async()=>{
    if(!selected)throw Error('Choose an active Shopify variant first.')
    await save({kind:'checkout',name:target.value,value:{id:selected},expectedCheckoutId:pickerCheckoutIds.get(target.value)})
   })
   if(reply.next)button(results,'Next variants',()=>lookup(reply.next))
  }
  button(picker,'Search Shopify',()=>{searched=search.value.trim();return lookup()})
  button(panel,'Download all checkout mappings (CSV)',()=>{
   const rows=[['Mapping','Product and options','Active variant GID','Tested variant GID','Source']]
   for(const item of checkoutMappings){
    const override=catalog.checkout?.find(entry=>entry.name===item.name)
    const gid='gid://shopify/ProductVariant/'
    rows.push([item.name,item.label,gid+checkoutVariantId(item.name,catalog.checkout),gid+item.id,override?'Saved override':'Tested default'])
   }
   const csv=rows.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n')
   downloadFile(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}),'BP-BuildLab-checkout-mappings.csv')
  })
  const backupPanel=node(panel,'details','')
  backupPanel.className='version'
  node(backupPanel,'summary','Checkout mapping backup')
  node(backupPanel,'p','Export saved overrides or preview a backup before applying it. Mappings absent from the backup keep their current IDs.')
  button(backupPanel,'Download override backup (JSON)',()=>{
   const overrides=(catalog.checkout??[]).map(({name,value})=>({name,id:value.id}))
   downloadFile(new Blob([JSON.stringify({version:1,overrides},null,2)],{type:'application/json'}),'BP-BuildLab-checkout-overrides.json')
  })
  const file=input(backupPanel,'Checkout backup file','', 'file')
  file.accept='.json,application/json'
  const preview=node(backupPanel,'div','')
  preview.setAttribute('aria-live','polite')
  file.addEventListener('change',()=>preview.replaceChildren())
  button(backupPanel,'Preview backup',async()=>{
   preview.replaceChildren()
   const selectedFile=file.files[0]
   if(!selectedFile||selectedFile.size>8192)throw Error('Choose a BuildLab checkout backup under 8 KB.')
   let backup
   try{backup=JSON.parse(await selectedFile.text())}
   catch{throw Error('The checkout backup is not valid JSON.')}
   if(file.files[0]!==selectedFile)return
   const entries=checkoutBackupEntries(backup)
   const expected=Object.fromEntries(entries.map(({name})=>[name,checkoutVariantId(name,catalog.checkout)]))
   const changes=entries.filter(({name,id})=>id!==expected[name])
   if(!changes.length){preview.textContent='This backup has no changes to apply.';return}
   const changeList=node(preview,'ul','')
   for(const {name,id} of changes){
    const mapping=checkoutMappings.find(item=>item.name===name)
    node(changeList,'li',mapping.label+': '+expected[name]+' to '+id)
   }
   button(preview,'Apply checkout backup',async()=>{
    if(!confirm('Apply these checkout mapping changes?'))return
    applyCatalog(await api('importCheckout',{backup:{version:1,overrides:entries},expected}))
    refresh()
    await list()
    document.getElementById('feedback').textContent='Checkout backup applied'
   })
  })
  const filter=input(panel,'Filter checkout mappings','')
  filter.type='search'
  const overridesOnly=input(panel,'Show saved overrides only',false,'checkbox')
  const mappingStatus=node(panel,'p','')
  mappingStatus.setAttribute('role','status')
  const cards=[]
  for(const item of checkoutMappings){
   const override=catalog.checkout?.find(entry=>entry.name===item.name)
   const activeId=checkoutVariantId(item.name,catalog.checkout)
   const card=node(panel,'div','')
   card.className='version'
   node(card,'b',item.label)
   node(card,'p',override?'Active override: '+activeId+' | Tested ID: '+item.id:'Active tested ID: '+item.id)
   const variantId=input(card,'Shopify variant ID',activeId)
   variantId.inputMode='numeric'
   variantId.maxLength=20
   button(card,'Save checkout ID',()=>{
    const id=variantId.value.trim()
    if(!/^[1-9][0-9]{0,19}$/.test(id))throw Error('Enter the numeric Shopify variant ID.')
    if(id===activeId){document.getElementById('feedback').textContent='This ID is already active. No change to record.';return}
    return save({kind:'checkout',name:item.name,value:{id},expectedCheckoutId:activeId})
   })
   if(override)button(card,'Restore tested ID',()=>save({kind:'checkout',name:item.name,removeEntry:true,expectedCheckoutId:activeId}))
   cards.push({card,searchText:[item.label,item.id,activeId].join(' ').toLowerCase(),override})
  }
  function filterMappings(){
   const query=filter.value.trim().toLowerCase().replace(/(?<=\d)x(?=\d)/g,'\u00d7')
   let visible=0
   for(const {card,searchText,override} of cards){
    card.hidden=(overridesOnly.checked&&!override)||!searchText.includes(query)
    if(!card.hidden)visible++
   }
   mappingStatus.textContent=visible===0?'No checkout mappings match your filters.':visible+' of '+cards.length+' checkout mappings shown.'
  }
  filter.addEventListener('input',filterMappings)
  overridesOnly.addEventListener('change',filterMappings)
  filterMappings()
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

