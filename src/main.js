import {downloadFile} from './download.js'
import {vtsHardware,vtsHardwareLines,vtsPostSize,vtsHardwareNotice,vtsPerchNotice,vtsHandlesNotice,excludedVtsBars,vtsBarIssue,needsVtsThroughHole,needsVtsFrontHole,vtsTopAccessIssue,hitchPinSizes,hitchPinSizeLabel,vtsHornLoadingNotice,vtsHornSideClearanceNotice,vtsHornPortCheck,vtsLiteAccessoryNotice,vtsPerchExclusion,vtsAresOptions,vtsAresCheck,needsVtsLowerAccess,vtsFeatherBarCheck,vtsAllBarOptions,vtsAllBarCheck,launchPadHooks,vtsLaunchPadCheck,highLowUprightOptions,vtsHighLowCheck,liftAssistOptions,vtsLiftAssistCheck,hexportMountOptions,vtsHexportCheck,vtsBearingHandlesCheck,vtsSwivelHandleCheck,vtsDualPortHandleOptions,vtsDualPortHandleCheck,vtsRearAttachmentOptions,vtsRearAttachmentNotice} from './vtsHardware.js'
import {productPanel} from './productPanel.js'
import {estimate} from './listings.js'
import {illustrate,layoutState} from './interface.js'
import {bodyPose,checkBody,sampleBody} from './mannequin.js'
import {collisions,nearestPosition,positions,closest,sides} from './collision.js'
import {exercisePlan,exerciseFrame,stroke} from './exercise.js'
import {workouts,setupWorkout} from './workouts.js'
import {modelBounds,moveExercise,exerciseView} from './scene.js'
let conflicts=[],bounds=[],motion=[]
import {catalog,applyCatalog} from './admin.js'
import {assess,lines,needsSeparatePinCheck,targetPost} from './checks'
import {library} from './library'
let clearVersion
import {routes,cableReport,motionCheck} from './routes'
import {inch,mm,presets,parts,defaults,snap,postDepth} from './model'
import {draw,view,enableDrag,loadPublished,setRackModel} from './scene'
const el=id=>document.getElementById(id)
const custom='Custom rack',key='bp-foundation-v1'
let selectedPreset,catalogReady=false
let b,unit=localStorage.bpUnit==='Millimeters'?1:inch
const fmt=v=>Number((v/unit).toFixed(3))
function button(label,active,click){
 const node=document.createElement('button')
 node.textContent=label
 node.className=active?'active':''
 node.setAttribute('aria-pressed',active)
 node.onclick=click
 return node
}
function choose(name){
 selectedPreset=undefined
 focusId=undefined
 clearVersion?.()
 b=defaults(name)
 render()
 view('home')
}
function field(parent,label,value,options,change,scale=unit){
 const row=document.createElement('label'),list=Array.isArray(options)
 const input=document.createElement(list?'select':'input')
 const display=v=>Number((v/scale).toFixed(3))
 if(list){
 for(const v of options)input.add(new Option(display(v),v,false,value===v))
 }else{
 input.type='number'
 input.step='any'
 input.min=display(options.min)
 input.max=display(options.max)
 input.value=display(value)
 }
 input.onchange=()=>{
 if(!input.value||!input.checkValidity()){input.value=display(value);return}
 change(Number((+input.value*(list?1:scale)).toFixed(3)))
 render()
 }
 row.append(label,input)
 parent.append(row)
 return input
}
let workout,exerciseBuild,once=false,reps=0
const past=[],future=[]
let last,restoring=false,dragging=false
function record(){
 const current=JSON.stringify({build:b,selectedPreset,id:workout?.id,requested,drive:el('drive').value,tempo:el('tempo').value})
 if(last&&last!==current&&!restoring&&!dragging){
 past.push(last)
 if(past.length>80)past.shift()
 future.length=0
 }
 if(!dragging)last=current
 el('undo').disabled=!past.length
 el('redo').disabled=!future.length
}
function step(from,to){
 if(!from.length)return
 to.push(last)
 const state=JSON.parse(from.pop())
 b=state.build
 selectedPreset=state.selectedPreset
 requested=state.requested
 el('drive').value=state.drive
 el('tempo').value=state.tempo
 workout=workouts.find(item=>item.id===state.id)
 exerciseBuild=JSON.stringify(b)
 focusId=undefined
 restoring=true
 render()
 restoring=false
 if(workout)exerciseView(workout.angle)
 else view('home')
}
el('undo').onclick=()=>step(past,future)
el('redo').onclick=()=>step(future,past)
el('stage').addEventListener('pointerdown',()=>dragging=true,true)
window.addEventListener('pointerup',finish)
window.addEventListener('pointercancel',finish)
function finish(){if(dragging){dragging=false;record()}}
function fit(){
 const panel=el('measure')
 panel.replaceChildren()
 for(const [k,label,max] of [['hole','Hole diameter',3],['pin','Pin diameter',3],['required','Target post',6],['gap','Min. gap',12],['pinPitch','Pin spacing',24],['travel','Lift distance',100],['plate','Plate diameter',30],['thickness','Loaded width',15],['swing','Lever swing',90]]){
 if(k==='pin'&&!needsSeparatePinCheck(b))continue
 const row=document.createElement('label'),input=document.createElement('input')
 const fieldLabel=k==='pin'&&vtsPostSize(b)&&b.vtsHardware?.latch?.startsWith('30010')?
  'Measured hitch pin diameter':label
 input.type='number'
 input.step='any'
 input.min=0
 input.max=k==='swing'?90:fmt(mm(max))
 input.placeholder='Unknown'
 const value=k==='required'?targetPost(b):b[k]
 if(value!=null)input.value=k==='swing'?value:fmt(value)
 input.onchange=()=>{
 if(!input.reportValidity())return
 b[k]=input.value===''?null:Number((+input.value*(k==='swing'?1:unit)).toFixed(3))
 render()
 }
 row.append(fieldLabel+' ('+(k==='swing'?'°':unit===1?'mm':'in')+')',input)
 panel.append(row)
 }
 bounds=modelBounds(b)
 conflicts=collisions(b,catalog.rules,bounds)
 const [result,...notes]=assess(b,catalog.rules,conflicts,unit)
 const panelResult=el('finding')
 panelResult.replaceChildren()
 panelResult.dataset.alert=String(conflicts.length>0||result==='Interference')
 const head=document.createElement('b')
 head.textContent=result
 panelResult.append(head)
 for(const note of notes){
  const row=document.createElement('div')
  row.textContent=note
  panelResult.append(row)
 }
 const impacted=new Set(conflicts.flatMap(hit=>hit.ids))
 for(const i of impacted){
  if([3,6].includes(i))continue
  const suggest=button('Find height · '+parts[i],false,()=>{
   const y=nearestPosition(b,i,catalog.rules,bounds)
   if(y===undefined){
    suggest.textContent='No clear height for '+parts[i]
    suggest.disabled=true
    return
   }
   suggest.textContent='Move '+parts[i]+' to '+fmt(y)+(unit===1?' mm':' in')
   suggest.onclick=()=>{b.mounts[i]=y;render()}
  })
  panelResult.append(suggest)
 }
 for(const btn of el('parts').querySelectorAll('button'))btn.classList.toggle('conflict',impacted.has(parts.indexOf(btn.textContent)))
 const checks=['Static boxes']
 if(b.travel&&[0,3,6].some(i=>i in b.mounts))checks.push('vertical lift')
 if(b.swing&&[1,4].some(i=>i in b.mounts))checks.push('lever sweep')
 if(b.plate&&b.thickness&&0 in b.mounts)checks.push('loaded plates')
 if(bounds.length)checks.push('GLB bounds')
 el('lift').disabled=!(b.travel||b.swing)
 el('lift').value=0
 el('liftLabel').textContent='At rest'
 el('status').textContent='Checked: '+checks.join(', ')+'. Approximate envelopes only. Cable checks appear separately. Fastener access, structure and safety unverified.'
 el('highlight').parentElement.hidden=!conflicts.length
}
function previewLift(){
 stopRep()
 const progress=Number(el('lift').value)/100
 const delta=(b.travel||0)*progress
 const mounts={...b.mounts}
 for(const i of [0,3,6])if(i in mounts)mounts[i]+=delta
 el('liftLabel').textContent='Lift +'+fmt(delta)+(unit===1?' mm':' in')+' · Swing '+Number(((b.swing||0)*progress).toFixed(1))+'° · Red boxes show full-path conflicts.'
 if(progress){note.classList.remove('guiding');note.textContent=normalNote}
 else showNote()
 paintBuild(mounts,routes({...b,mounts},bounds,progress,catalog.rules),progress)
}
el('highlight').onchange=previewLift
el('lift').oninput=previewLift
el('cart').onclick=()=>{
 const pricing=estimate(b,catalog.listings)
 const hardwareNames=new Set(vtsHardwareLines(b))
 const rows=lines(b).map(({name,quantity})=>{
  const priced=pricing.rows.filter(row=>row.name===name&&row.cents!==null)
  const amount=priced.reduce((sum,row)=>sum+row.cents,0)
  const sku=hardwareNames.has(name)?name.split(' · ').at(-1):pricing.rows.find(row=>row.name===name)?.sku??''
  const part=hardwareNames.has(name)?name.slice(0,-sku.length-3):name
  return [part,quantity,quantity-priced.length,priced.length?(amount/100).toFixed(2):'',sku]
 })
 const quote=value=>'"'+String(value).replaceAll('"','""')+'"'
 const csvRows=[
  ['Part','Quantity','Unpriced quantity','Estimated amount (USD)','SKU'],
  ...rows,
  ['Estimated subtotal before tax and shipping','',pricing.unpriced,pricing.rows.some(row=>row.cents!==null)?(pricing.subtotalCents/100).toFixed(2):'','']
 ]
 const hardwareNotice=vtsHardwareNotice(b)
 const perchNotice=vtsPerchNotice(b)||vtsPerchExclusion(b)
 const handlesNotice=vtsHandlesNotice(b)
 if(handlesNotice)csvRows.push(['VTS handles note: '+handlesNotice,'','','',''])
 if(perchNotice)csvRows.push(['VTS trolley support note: '+perchNotice,'','','',''])
 const hornLoadingNotice=vtsHornLoadingNotice(b)
 const hornPorts=vtsHornPortCheck(b)
 if(hornPorts.issue||hornPorts.note)csvRows.push(['VTS weight horn mounting note: '+(hornPorts.issue||hornPorts.note),'','','',''])
 const hornSideNotice=vtsHornSideClearanceNotice(b)
 if(hornSideNotice)csvRows.push(['VTS side clearance note: '+hornSideNotice,'','','',''])
 if(hornLoadingNotice)csvRows.push(['VTS weight horn note: '+hornLoadingNotice,'','','',''])
 const liteNotice=vtsLiteAccessoryNotice(b)
 if(liteNotice)csvRows.push(['VTS Lite compatibility note: '+liteNotice,'','','',''])
 const aresCheck=vtsAresCheck(b)
 const aresNote=[aresCheck.issue,aresCheck.note].filter(Boolean).join(' ')
 if(aresNote)csvRows.push(['Ares placement note: '+aresNote,'','','',''])
 const featherBar=vtsFeatherBarCheck(b)
 if(featherBar.note)csvRows.push(['Feather Barbell planning note: '+[featherBar.issue,featherBar.note].filter(Boolean).join(' '),'','','',''])
 const allBar=vtsAllBarCheck(b)
 if(allBar.note)csvRows.push(['ALL BAR planning note: '+[allBar.issue,allBar.note].filter(Boolean).join(' '),'','','',''])
 const launchPad=vtsLaunchPadCheck(b)
 if(launchPad.note)csvRows.push(['Launch Pad planning note: '+[launchPad.issue,launchPad.note].filter(Boolean).join(' '),'','','',''])
 const highLow=vtsHighLowCheck(b)
 if(highLow.note)csvRows.push(['High/Low Pulley planning note: '+[highLow.issue,highLow.note].filter(Boolean).join(' '),'','','',''])
 const liftAssist=vtsLiftAssistCheck(b)
 if(liftAssist.note)csvRows.push(['Lift Assist planning note: '+[liftAssist.issue,liftAssist.note].filter(Boolean).join(' '),'','','',''])
 const hexport=vtsHexportCheck(b)
 if(hexport.note)csvRows.push(['Hexport ISO Handles planning note: '+[hexport.issue,hexport.note].filter(Boolean).join(' '),'','','',''])
 const bearingHandles=vtsBearingHandlesCheck(b)
 if(bearingHandles.note)csvRows.push(['360 Bearing Handles planning note: '+[bearingHandles.issue,bearingHandles.note].filter(Boolean).join(' '),'','','',''])
 const swivel=vtsSwivelHandleCheck(b)
 if(swivel.note)csvRows.push(['VTS Swivel Handles planning note: '+[swivel.issue,swivel.note].filter(Boolean).join(' '),'','','',''])
 const dualPortHandle=vtsDualPortHandleCheck(b)
 if(dualPortHandle.note)csvRows.push(['Dual hex-port handle planning note: '+[dualPortHandle.issue,dualPortHandle.note].filter(Boolean).join(' '),'','','',''])
 const rearAttachment=vtsRearAttachmentNotice(b)
 if(rearAttachment)csvRows.push(['VTS rear attachment clearance note: '+rearAttachment,'','','',''])
 if(hardwareNotice)csvRows.push(['VTS hardware note: '+hardwareNotice,'','','',''])
 const csv=csvRows.map(row=>row.map(quote).join(',')).join('\r\n')
 downloadFile(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}),'BP-BuildLab-parts.csv')
}
el('exportBuild').onclick=()=>{
 const {items,issue}=vtsPackageCheckout(b,catalog.listings,catalog.checkout)
 const report={
  build:b,
  estimate:estimate(b,catalog.listings),
  cables:cableReport(routes(b,bounds,0,catalog.rules),motion),
  items:products(b),
  fit:assess(b,catalog.rules,conflicts),
  conflicts,
  availability:'Local mappings only · Shopify offline',
  vtsCheckout:{
   status:items.length?'mapped':issue?'blocked':'not-selected',
   items,
   blocker:issue||null
  }
 }
 downloadFile(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'BP-BuildLab.json')
}
let focusId,guide,signature,feedback=''
const note=el('guideNote'),normalNote=note.textContent
function guidesFor(i){
 const mounts={...b.mounts}
 delete mounts[i]
 const key=JSON.stringify([i,{...b,mounts},catalog.rules,bounds])
 if(key!==signature){
  guide={...positions(b,i,catalog.rules,bounds),sides:sides[i]}
  signature=key
 }
 return guide
}
function showNote(){
 const active=focusId!=null
 note.classList.toggle('guiding',active||!!feedback)
 if(!active){note.textContent=feedback||normalNote;return}
 const count=guide.available.length
 note.textContent=parts[focusId]+' · '+fmt(b.mounts[focusId])+(unit===1?' mm':' in')+' · '+
  (feedback||(count?count+' mount heights · Click green to move':'No clear height · Check FitCheck'))
}
function placeAt(i,target){
 feedback=''
 if(!sides[i].length){focusId=undefined;b.mounts[i]=snap(b,i,target);return}
 const options=guidesFor(i)
 const row=Math.round(snap(b,i,target)/b.pitch)
 const reason=options.blocked.get(row)
 const y=closest(options.available,target)
 if(y===undefined){
  feedback='No clear height. '+(reason||'Check FitCheck.')
  focusId=i in b.mounts?i:undefined
  return
 }
 focusId=i
 b.mounts[i]=y
 if(reason)feedback=reason.replace(/\.$/,'')+' · Snapped to nearest clear height'
}
function cablePanel(route,progress,exercise=false){
 const box=el('routeNote'),input=el('diameter')
 box.setAttribute('aria-live',exercise?'off':'polite')
 if(!exercise&&!progress&&focusId!=null&&route.warnings.length){
  note.textContent+=' · Cable interference'
 }
 const suffix=unit===1?' mm':' in'
 const length=v=>Number((v/unit).toFixed(unit===1?0:2))+suffix
 const off=route.mode==='off'
 box.replaceChildren()
 box.hidden=el('diameterRow').hidden=off
 if(off)return
 el('diameterLabel').textContent='Cable diameter ('+suffix.trim()+')'
 if(!exercise)input.value=fmt(route.diameter)
 input.min=unit===1?1:0.039
 input.max=unit===1?25.4:1
 function row(text,kind=''){
  const line=document.createElement('div')
  line.className=kind
  line.textContent=text
  box.append(line)
  return line
 }
 for(const msg of route.notes)row(msg,'problem')
 for(const p of route.paths){
  const line=row(p.name,'run channel'+p.k)
  const value=document.createElement('strong')
  value.textContent=length(p.length)
  line.append(value)
 }
 if(!route.paths.length)return
 row('Total path · '+length(route.total)+(exercise?' · Simulation':progress?' at preview':' at rest'),'routeTotal')
 if(route.warnings.length){
  row('Red segments · Possible interference','problem')
  for(const msg of route.warnings)row(msg,'problem')
 }else row('No interference detected at this position.','clear')
 if(!exercise&&(b.travel||b.swing)){
  row('Motion samples every 5%','routeTotal')
  for(const hit of motion)row(hit.percent+'% · '+hit.issue,'problem')
  if(!motion.length)row('No sampled conflicts on connected runs.','clear')
 }
 row('Estimated via guides '+length(inch)+' above rack. Excludes pulley wrap, fittings and slack.','basis')
}
el('diameter').onchange=e=>{
 const input=e.target
 if(input.value&&input.checkValidity())b.cableDiameter=Math.max(1,Number((+input.value*unit).toFixed(3)))
 render()
}
function rackDimensions(build){
 const {h,width,front,posts,rear,s}=build
 const depth=postDepth(build)
 const length=front+(posts===6?rear+3*depth:posts===4?2*depth:0)
 return [h/inch,(width+2*s)/inch,length/inch,s/inch,build.pitch/inch,posts,rear/inch,depth/inch]
}
function paintBuild(m,preview,progress=0,exercise=null){
 cablePanel(preview,progress,!!exercise)
 const inches=v=>v/inch
 const preset=selectedPreset&&catalog.presets.find(item=>item.name===selectedPreset)
 draw(rackDimensions(b),Object.fromEntries(Object.entries(m).map(([i,v])=>[i,inches(v)])),b.stacks,preview.paths,{rackReference:preset?.rackModel&&rackDimensions(preset.value),rackAlignment:preset?.rackModel?.alignment,exercise,trail:exercise&&workout?{mode:b.route,vertical:b.route==='lat',distance:inches(Math.min(requested,plan.max))}:null,cableDiameter:preview.diameter,guide:!exercise&&!progress&&focusId!=null?guide:null,hits:!exercise&&el('highlight').checked?conflicts:[],swing:(b.swing||0)*progress,plate:inches(b.plate||0),thickness:inches(b.thickness||0)})
}
const widthWarning=el('vtsWidthWarning')
function updateWidthWarning(width){
 widthWarning.hidden=!(width>mm(43)+.05)
 const message=widthWarning.hidden?'':'VTS cannot fit this rack width. Maximum inside width is 43 in.'
 if(widthWarning.textContent!==message)widthWarning.textContent=message
}
function render(){
 stopRep()
 if(!(focusId in b.mounts))focusId=undefined
 const spec=presets[b.name],m=b.mounts,u=unit===1?'mm':'in'
 const publishedTravel=spec?.publishedCableTravel?.[b.h]
 for(const id of ['rackCableTravel','exerciseCableTravel']){
  const reference=el(id)
  reference.hidden=publishedTravel==null
  if(publishedTravel==null){
   reference.textContent=''
  }else if(typeof publishedTravel==='number'){
   reference.textContent='Published Ares cable travel · '+fmt(publishedTravel)+' '+u+' (reference only)'
  }else{
   const travelByStack=Object.entries(publishedTravel).map(([load,travel])=>fmt(travel)+' '+u+' with '+load+' lb stack')
   reference.textContent='Published Rogue cable travel · '+travelByStack.join(' / ')+' (reference only)'
  }
 }
 const savedPreset=selectedPreset&&catalog.presets.find(item=>item.name===selectedPreset)
 if(catalogReady&&!savedPreset)selectedPreset=undefined
 if(import.meta.env.MODE!=='demo')setRackModel(savedPreset?.rackModel?.id,render,()=>{
  el('notice').textContent='Rack model could not load. Showing the dimension-based rack.'
 })
 el('title').textContent=selectedPreset&&b.name!==custom?selectedPreset+' · '+b.name:selectedPreset??b.name
 el('size').textContent=fmt(b.h)+' '+u+' upright · '+fmt(b.width)+' '+u+' inside · '+b.posts+' posts'
 el('presets').replaceChildren(...[...Object.keys(presets),custom].map((n,i)=>illustrate(button(n,!selectedPreset&&n===b.name,()=>choose(n)),i)))
 const localPresets=el('localPresets')
 localPresets.replaceChildren(...catalog.presets.map(item=>{
  const presetButton=button('Local · '+item.name,item.name===selectedPreset,()=>{
   focusId=undefined
   clearVersion?.()
   b=structuredClone(item.value)
   selectedPreset=item.name
   render()
   view('home')
   localPresets.querySelector('[aria-pressed="true"]')?.focus()
  })
  if(import.meta.env.MODE!=='demo'&&item.thumbnail){
   const image=document.createElement('img')
   image.className='rackPresetThumbnail'
   image.src=import.meta.env.BASE_URL+'api/preset-thumbnail/'+item.thumbnail
   image.alt=''
   image.loading='lazy'
   presetButton.prepend(image)
  }
  return presetButton
 }))
 el('units').replaceChildren(...[inch,1].map(v=>button(v===1?'Millimeters':'Inches',unit===v,()=>{unit=v;render()})))
 const fields=el('fields')
 fields.replaceChildren()
 function dim(k,label,min,max,choices){
 return field(fields,label,b[k],choices?.map(mm)??{min:mm(min),max:mm(max)},v=>{
 b[k]=v
 if(!choices&&!(spec?.referenceOnly&&k==='width'))b.name=custom
 })
 }
 dim('h','Upright height',60,120,spec?.height)
 const widthInput=dim('width','Inside width',30,80)
 widthInput.parentElement.after(widthWarning)
 widthInput.setAttribute('aria-describedby',widthWarning.id)
 widthInput.oninput=()=>updateWidthWarning(widthInput.valueAsNumber*unit)
 updateWidthWarning(b.width)
 dim('front',b.posts===2?'Foot depth':'Front bay',12,90,spec?.front)
 if(b.posts===6)dim('rear','Rear bay',10,48,spec&&[spec.rear])
 dim('s','Post size',2,4)
 const depthInput=field(fields,'Post depth',postDepth(b),{min:mm(2),max:mm(4)},value=>{
  if(value===b.s)delete b.postDepth
  else b.postDepth=value
  b.name=custom
 })
 depthInput.title='Front-to-back upright dimension. Defaults to post size for square uprights.'
 dim('pitch','Hole spacing',1,4)
 el('posts').replaceChildren(...(spec?.referenceOnly?[4,6]:[2,4,6]).map(n=>button(n,n===b.posts,()=>{if(n!==b.posts&&!spec?.referenceOnly)b.name=custom;b.posts=n;render()})))
 el('source').textContent=spec?.referenceOnly?'Reference rack · Equipment matrix REF-RACK-001. Dimensions are nominal. The 6-post preview uses a 16 in rear bay pending confirmation. Rack excluded from cart.' +(b.width!==mm(spec.width)?' Inside width edited. The reference width is 41 in.':'')+'':(spec?'Rev C · p. 1 · Nominal dimensions. '+(spec.width===41?'REP post and pitch estimated. ':'Overall height '+fmt(b.h+mm(1.5))+' '+u+'. '):'Custom dimensions. ')+'Bay depths shown as clear spans. Editing fixed dimensions creates a custom rack.'
 const panel=el('parts')
 panel.replaceChildren()
 const selected=[]
 for(const i of [0,4,1,5,2,6,3]){
 const active=i in m
 panel.append(illustrate(button(parts[i],active,()=>{
  if(active){delete m[i];delete b.picks?.[i];focusId=undefined}
  else{
   const target=mm([44,24,60,16,24,60,16][i])
   const candidate={...b,mounts:{...m,[i]:target}}
   bounds=modelBounds(candidate)
   placeAt(i,target)
  }
  render()
 }),3+(i>3?i-3:i)))
 panel.lastElementChild.dataset.slot=i
 if(!active)continue
 selected.push(parts[i])
 m[i]=snap(b,i,m[i])
 field(panel,'Height ('+u+')',m[i],{min:0,max:b.h},v=>placeAt(i,v))
 if(sides[i].length){
  const showing=i===focusId
  const toggle=button(showing?'Hide holes':'Show holes',showing,()=>{
   focusId=showing?undefined:i
   render()
  })
  toggle.classList.add('holes')
  toggle.setAttribute('aria-label',toggle.textContent+' · '+parts[i])
  panel.append(toggle)
 }
 if(i===3||i===6){
 const stack=b.stacks[i===3?1:0]
 field(panel,'Load (lb)',stack.load,spec?.loads??{min:1,max:600},v=>stack.load=v,1)
 field(panel,'X · from center',stack.x,{min:-b.width,max:b.width},v=>stack.x=v)
 field(panel,'Z · from back',stack.z,{min:0,max:b.front+b.rear},v=>stack.z=v)
 field(panel,'Rotation (°)',stack.angle,[0,90],v=>stack.angle=v,1)
 }
 }
 const hardware=el('vtsHardware')
 hardware.replaceChildren()
 if(b.name==='REP PR-5000'&&b.picks?.[0]==='vts'){
  const label=document.createElement('label')
  label.textContent='Rear attachment planning'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [value,name] of Object.entries(vtsRearAttachmentOptions))select.add(new Option(name,value))
  select.value=b.vtsRearAttachment??''
  select.onchange=()=>{
   if(select.value)b.vtsRearAttachment=select.value
   else delete b.vtsRearAttachment
   render()
  }
  label.append(select)
  hardware.append(label)
  const notice=vtsRearAttachmentNotice(b)
  if(notice){
   const message=document.createElement('p')
   message.textContent=notice
   hardware.append(message)
  }
 }
 if(b.picks?.[0]==='vts'){
  const label=document.createElement('label')
  label.textContent='Dual hex-port handle planning'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [sku,name] of Object.entries(vtsDualPortHandleOptions))select.add(new Option(name+' · '+sku,sku))
  select.value=b.vtsDualPortHandle??''
  select.onchange=()=>{
   if(select.value)b.vtsDualPortHandle=select.value
   else delete b.vtsDualPortHandle
   render()
  }
  label.append(select)
  hardware.append(label)
  const check=vtsDualPortHandleCheck(b)
  if(check.note){
   const message=document.createElement('p')
   message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(['vts','lite'].includes(b.picks?.[0])){
  const label=document.createElement('label')
  const planned=document.createElement('input')
  planned.type='checkbox'
  planned.checked=b.vtsSwivelPlanned===true
  planned.onchange=()=>{
   if(planned.checked)b.vtsSwivelPlanned=true
   else delete b.vtsSwivelPlanned
   render()
  }
  label.append(planned,' Plan to use VTS Swivel Handles')
  hardware.append(label)
  const swivel=vtsSwivelHandleCheck(b)
  if(swivel.note){
   const message=document.createElement('p')
   message.textContent=[swivel.issue,swivel.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(['vts','lite'].includes(b.picks?.[0])){
  const label=document.createElement('label')
  const planned=document.createElement('input')
  planned.type='checkbox'
  planned.checked=b.vtsBearingHandlesPlanned===true
  planned.onchange=()=>{
   if(planned.checked)b.vtsBearingHandlesPlanned=true
   else delete b.vtsBearingHandlesPlanned
   render()
  }
  label.append(planned,' Plan to use 360 Bearing Handles')
  hardware.append(label)
  const check=vtsBearingHandlesCheck(b)
  if(check.note){
   const message=document.createElement('p')
   message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(['vts','lite'].includes(b.picks?.[0])){
  const label=document.createElement('label')
  label.textContent='Hexport ISO Handles mounting'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [value,name] of Object.entries(hexportMountOptions))select.add(new Option(name,value))
  select.value=b.vtsHexportMount??''
  select.onchange=()=>{
   if(select.value)b.vtsHexportMount=select.value
   else delete b.vtsHexportMount
   render()
  }
  label.append(select)
  hardware.append(label)
  const check=vtsHexportCheck(b)
  if(check.note){
   const message=document.createElement('p')
   message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(b.name==='REP PR-5000'&&b.picks?.[0]==='vts'){
  const label=document.createElement('label')
  label.textContent='Lift Assist Direct Hang planning'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [sku,range] of Object.entries(liftAssistOptions))select.add(new Option(range+' · '+sku,sku))
  select.value=b.vtsLiftAssist??''
  select.onchange=()=>{
   if(select.value)b.vtsLiftAssist=select.value
   else delete b.vtsLiftAssist
   render()
  }
  label.append(select)
  hardware.append(label)
  const check=vtsLiftAssistCheck(b)
  if(check.note){
   const message=document.createElement('p')
   message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(b.name==='REP PR-5000'&&b.picks?.[0]==='vts'){
  const label=document.createElement('label')
  label.textContent='High/Low Pulley upright planning'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [value,name] of Object.entries(highLowUprightOptions))select.add(new Option(name,value))
  select.value=b.vtsHighLowUpright??''
  select.onchange=()=>{
   if(select.value)b.vtsHighLowUpright=select.value
   else delete b.vtsHighLowUpright
   render()
  }
  label.append(select)
  hardware.append(label)
  const check=vtsHighLowCheck(b)
  if(check.note){
   const message=document.createElement('p')
   message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(b.picks?.[0]==='vts'){
  const label=document.createElement('label')
  label.textContent='ALL BAR planning'
  const select=document.createElement('select')
  select.add(new Option('None',''))
  for(const [sku,bar] of Object.entries(vtsAllBarOptions))select.add(new Option(bar.label,sku))
  select.value=b.vtsAllBar??''
  select.onchange=()=>{
   if(select.value)b.vtsAllBar=select.value
   else delete b.vtsAllBar
   render()
  }
  label.append(select)
  hardware.append(label)
  if(b.vtsAllBar==='BPAB36'&&b.name==='REP PR-5000'){
   const setupLabel=document.createElement('label')
   const upperSetup=document.createElement('input')
   upperSetup.type='checkbox'
   upperSetup.checked=b.vtsAllBarUpperSetup===true
   upperSetup.onchange=()=>{
    if(upperSetup.checked)b.vtsAllBarUpperSetup=true
    else delete b.vtsAllBarUpperSetup
    render()
   }
   setupLabel.append(upperSetup,' Plan upper-mounted horns and top counterweights')
   hardware.append(setupLabel)
  }
  const allBar=vtsAllBarCheck(b)
  if(allBar.note){
   const message=document.createElement('p')
   message.textContent=[allBar.issue,allBar.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(['vts','lite'].includes(b.picks?.[0])){
  const label=document.createElement('label')
  const planned=document.createElement('input')
  planned.type='checkbox'
  planned.checked=b.vtsFeatherBarPlanned===true
  planned.onchange=()=>{
   if(planned.checked)b.vtsFeatherBarPlanned=true
   else delete b.vtsFeatherBarPlanned
   render()
  }
  label.append(planned,' Plan to use a Feather Barbell')
  hardware.append(label)
  const featherBar=vtsFeatherBarCheck(b)
  if(featherBar.note){
   const message=document.createElement('p')
   message.textContent=[featherBar.issue,featherBar.note].filter(Boolean).join(' ')
   hardware.append(message)
  }
 }
 if(vtsPostSize(b)){
  const title=document.createElement('h3')
  title.textContent='Standard VTS hardware'
  hardware.append(title)
  if(vtsPostSize(b)===3){
   const label=document.createElement('label')
   label.textContent='Specialty bar check'
   const select=document.createElement('select')
   select.add(new Option('No listed specialty bar selected',''))
   for(const bar of excludedVtsBars)select.add(new Option(bar,bar))
   select.value=b.vtsBar??''
   select.onchange=()=>{
    if(select.value)b.vtsBar=select.value
    else delete b.vtsBar
    render()
   }
   label.append(select)
   hardware.append(label)
   const barIssue=vtsBarIssue(b)
   if(barIssue){
    const warning=document.createElement('p')
    warning.className='problem'
    warning.textContent=barIssue
    hardware.append(warning)
   }
  }
  for(const [group,options] of Object.entries(vtsHardware)){
   if(vtsPostSize(b)===2&&group!=='latch')continue
   const label=document.createElement('label')
   label.textContent={latch:'Required latch pair',horns:'Optional weight horns',handles:'Optional handles',perch:'Optional trolley supports'}[group]
   const select=document.createElement('select')
   select.add(new Option(group==='latch'?'Choose latch pair':'None',''))
   for(const [sku,name] of Object.entries(options))select.add(new Option(name+' · '+sku,sku))
   select.value=b.vtsHardware?.[group]??''
   select.onchange=()=>{
    b.vtsHardware??={}
    if(select.value)b.vtsHardware[group]=select.value
    else delete b.vtsHardware[group]
    render()
   }
   label.append(select)
   hardware.append(label)
  }
  if(b.picks?.[0]==='vts'&&b.name==='REP PR-5000'){
   const label=document.createElement('label')
   label.textContent='VTS placement with Ares'
   const select=document.createElement('select')
   select.add(new Option('No Ares in this setup',''))
   for(const [value,text] of Object.entries(vtsAresOptions))select.add(new Option(text,value))
   select.value=b.vtsAresPlacement??''
   select.onchange=()=>{
    if(select.value)b.vtsAresPlacement=select.value
    else delete b.vtsAresPlacement
    render()
   }
   label.append(select)
   hardware.append(label)
   const placement=vtsAresCheck(b)
   if(placement.issue||placement.note){
    const status=document.createElement('p')
    status.className=placement.issue?'problem':''
    status.textContent=[placement.issue,placement.note].filter(Boolean).join(' ')
    hardware.append(status)
   }
  }
  const note=document.createElement('p')
  const holeField=needsVtsThroughHole(b)?'vtsThroughHole':needsVtsFrontHole(b)?'vtsFrontHole':null
  const confirmations=[]
  if(b.name==='REP PR-5000'&&b.picks?.[0]==='vts'&&b.vtsLiftAssist)
   confirmations.push(['vtsLiftAssistNeedsTop','Lift Assist full-height travel','Full upright height required','Full upright height not required'])
  if(b.name==='REP PR-5000'&&b.picks?.[0]==='vts'&&b.vtsHighLowUpright)
   confirmations.push(['vtsHighLowFrontBlocked','High/Low Pulley front path','Obstruction present','Marked clear'])
  if(b.picks?.[0]==='vts'&&b.vtsDualPortHandle)
   confirmations.push(['vtsDualSmallPorts','Dual small hex ports','Available','Missing or wrong interface'])
  if(vtsPostSize(b)===3&&b.vtsBearingHandlesPlanned===true){
   confirmations.push(['vtsBearingTube','VTS Telescopic Tubes','Available','Missing'])
   confirmations.push(['vtsBearingThreeSetting','VTS front plates','3-setting','Legacy 2-setting'])
  }
  if(b.picks?.[0]==='vts'){
   const label=document.createElement('label')
   const planned=document.createElement('input')
   planned.type='checkbox'
   planned.checked=b.vtsLaunchPadPlanned===true
   planned.onchange=()=>{
    if(planned.checked)b.vtsLaunchPadPlanned=true
    else delete b.vtsLaunchPadPlanned
    render()
   }
   label.append(planned,' Plan to use a Launch Pad')
   hardware.append(label)
   if(planned.checked){
    const hookLabel=document.createElement('label')
    hookLabel.textContent='Launch Pad hooks'
    const select=document.createElement('select')
    select.add(new Option('Unverified',''))
    for(const [sku,name] of Object.entries(launchPadHooks))select.add(new Option(name,sku))
    select.value=b.vtsLaunchHooks??''
    select.onchange=()=>{
     if(select.value)b.vtsLaunchHooks=select.value
     else delete b.vtsLaunchHooks
     render()
    }
    hookLabel.append(select)
    hardware.append(hookLabel)
    confirmations.push(['vtsLaunchSafetyPins','Launch Pad safety pins','Available','Missing'])
    confirmations.push(['vtsLaunchSwingBlocked','Launch Pad swing path','Obstruction present','No obstruction reported'])
    const check=vtsLaunchPadCheck(b)
    const message=document.createElement('p')
    message.textContent=[check.issue,check.note].filter(Boolean).join(' ')
    hardware.append(message)
   }
  }
  if(b.picks?.[0]==='vts'&&b.name==='REP PR-5000'&&b.vtsAresPlacement)
   confirmations.push(['vtsAresTravelCrosses','Planned VTS travel with Ares','Crosses parked trolley','Stays above parked trolley'])
  if(holeField)confirmations.push([holeField,holeField==='vtsThroughHole'?'Lateral through-holes':'Front-facing holes','Present','Absent'])
  if(needsVtsFrontHole(b)){
   confirmations.push(['vtsHookTips','Compatible hook tips','Fitted','Missing'])
   const label=document.createElement('label')
   const tilt=document.createElement('input')
   tilt.type='checkbox'
   tilt.checked=b.vtsAsymmetricTilt===true
   tilt.onchange=()=>{
    if(tilt.checked)b.vtsAsymmetricTilt=true
    else delete b.vtsAsymmetricTilt
    render()
   }
   label.append(tilt,' Planned use includes pronounced uneven bar tilt')
   hardware.append(label)
  }
  if(vtsPostSize(b)===3&&b.vtsHardware?.handles==='30007'){
   confirmations.push(['vtsHandlesOnePerTrolley','ISO Handles placement','One per trolley','Other placement'])
   confirmations.push(['vtsHandlesLatched','ISO Handles latch engagement','Both engage','One or both do not engage'])
  }
  if(vtsPostSize(b)===3&&b.vtsHardware?.horns){
   confirmations.push(['vtsHornPortsAvailable','Weight horn side hex ports','Available on both trolleys','Missing or unavailable'])
   confirmations.push(['vtsHornLoadBalanced','Planned plate loading','Even','Uneven'])
  }
  if(vtsPostSize(b)===3&&b.vtsHardware?.perch){
   confirmations.push(['vtsPerchBelow','Trolley Perch placement','Below trolleys','At or above trolleys'])
   confirmations.push(['vtsPerchLocked','Trolley Perch rear thumb nuts','Secured','Unsecured'])
   if(b.vtsHardware.perch==='3000VTSSA'){
    confirmations.push(['vtsAbsorbersSeated','Shock Absorber seating','Seated on perches','Not seated on perches'])
    confirmations.push(['vtsAbsorberSpringUp','Shock Absorber orientation','Four-spring side up','Firm side up'])
    if(needsVtsLowerAccess(b)){
     confirmations.push(['vtsLowerAccess','Lower upright access for trolley supports','Clear','Blocked by crossmember or gusset'])
     confirmations.push(['vtsPerchRearAccess','Rear thumb-nut access','Accessible','Blocked'])
     confirmations.push(['vtsPerchPinClearance','Clearance above mounting pin hole','At least 4¼ in','Less than 4¼ in'])
    }
   }
  }
  if(vtsPostSize(b)===3)confirmations.push(['vtsTopAccess','Top-of-upright access','Available','Blocked'])
  for(const [key,name,yes,no] of confirmations){
   const label=document.createElement('label')
   label.textContent=name
   const select=document.createElement('select')
   select.add(new Option('Unverified',''))
   select.add(new Option(yes,'yes'))
   select.add(new Option(no,'no'))
   select.value=b[key]==null?'':b[key]?'yes':'no'
   select.onchange=()=>{
    if(select.value)b[key]=select.value==='yes'
    else delete b[key]
    render()
   }
   label.append(select)
   hardware.append(label)
   if(key==='vtsHornLoadBalanced'){
    const message=vtsHornLoadingNotice(b)
    if(message){
     const loadingNote=document.createElement('p')
     loadingNote.id='hornLoadingNotice'
     loadingNote.dataset.warning=String(b.vtsHornLoadBalanced===false)
     loadingNote.setAttribute('role','status')
     loadingNote.textContent=message
     select.setAttribute('aria-describedby',loadingNote.id)
     hardware.append(loadingNote)
    }
   }
  }
  const topAccessIssue=vtsTopAccessIssue(b)
  if(topAccessIssue){
   const warning=document.createElement('p')
   warning.className='problem'
   warning.textContent=topAccessIssue
   hardware.append(warning)
  }
  note.textContent=vtsHardwareNotice(b)
  if(needsVtsThroughHole(b)){
   const label=document.createElement('label')
   label.textContent='Nominal hitch-pin size'
   const select=document.createElement('select')
   select.add(new Option('Unverified',''))
   for(const size of hitchPinSizes)select.add(new Option(hitchPinSizeLabel(size),size))
   select.value=b.vtsHitchPinSize??''
   select.onchange=()=>{
    if(select.value)b.vtsHitchPinSize=Number(select.value)
    else delete b.vtsHitchPinSize
    render()
   }
   label.append(select)
   hardware.append(label)
  }
  hardware.append(note)
  const handlesNotice=vtsHandlesNotice(b)
  if(handlesNotice){
   const handlesNote=document.createElement('p')
   handlesNote.textContent=handlesNotice
   hardware.append(handlesNote)
  }
  const perchNotice=vtsPerchNotice(b)
  if(perchNotice){
   const perchNote=document.createElement('p')
   perchNote.textContent=perchNotice
   hardware.append(perchNote)
  }
 }
 updateVtsCheckout(b,catalog.listings,catalog.checkout)
 productPanel(b,catalog.listings,(slot,id)=>{
  if(!(slot in m)){
   const target=mm(slot===0?44:24)
   bounds=modelBounds({...b,mounts:{...m,[slot]:target}})
   placeAt(slot,target)
  }
  if(slot in m){
   if(id){b.picks??={};b.picks[slot]=id}
   else delete b.picks?.[slot]
  }
  render()
 })
 el('count').textContent=selected.length
 const rows=lines(b).map(({name,quantity},index)=>{
  const row=document.createElement('div'),qty=document.createElement('span')
  qty.textContent=quantity+' ×'
  row.append(qty,index===0?b.name+' · '+b.posts+' posts · '+fmt(b.h)+' '+u:name)
  return row
 })
 el('items').replaceChildren(...rows)

 el('route').value=b.route??'front'
 if(exerciseBuild!==JSON.stringify(b))workout=undefined
 workoutPanel()
 fit();record()
 layoutState(selected.length,el('finding').dataset.alert==='true'||el('finding').firstChild.textContent==='Unsupported configuration')
 if(focusId!=null)guidesFor(focusId)
 showNote()
 feedback=''
 motion=motionCheck(b,bounds,catalog.rules)
 const baseRoute=routes(b,bounds,0,catalog.rules)
 configureRep(baseRoute)
 paintBuild(m,baseRoute)
 bodyPanel()
 if(workout&&focusId==null)poseRep(0)
 el('notice').textContent=''
}
el('save').onclick=()=>{
 try{
  localStorage.setItem(key,JSON.stringify({version:1,build:b,preset:selectedPreset}))
  el('restore').disabled=false
  el('notice').textContent='Saved on this device'
 }catch{el('notice').textContent='Could not save this build on this device.'}
}
el('restore').disabled=!localStorage.getItem(key)
el('restore').onclick=()=>{
 let saved
 try{saved=JSON.parse(localStorage.getItem(key))}
 catch{el('notice').textContent='The saved build could not be read.';return}
 const build=saved?.version===1?saved.build:saved
 if(!valid(build)){el('notice').textContent='The saved build could not be read.';return}
 clearVersion()
 focusId=undefined
 selectedPreset=saved?.version===1&&typeof saved.preset==='string'?saved.preset:undefined
 b=build
 render()
 view('home')
}
el('reset').onclick=()=>choose(Object.keys(presets)[0])
for(const id of ['front','home','minus','plus'])el(id).onclick=()=>view(id)
el('route').onchange=e=>{b.route=e.target.value;render()}
let plan,requested=mm(24),phase=0,playing=false,repActive=false,lastTick,raf,panelKey
const play=el('playRep'),scrub=el('scrub'),travel=el('stroke')
let stature=1750,stance=0
const heightField=el('humanHeight'),offsetField=el('humanOffset'),showBody=el('showBody')
function bodyPanel(){
 el('bodyPanel').hidden=!workout
 if(!workout)return
 el('bodyOptions').hidden=!showBody.checked
 const suffix=unit===1?'mm':'in'
 el('heightTitle').textContent='User height ('+suffix+')'
 el('offsetTitle').textContent='Forward offset ('+suffix+')'
 for(const [field,value,min,max] of [[heightField,stature,1300,2200],[offsetField,stance,-mm(18),mm(18)]]){
  field.min=fmt(min)
  field.max=fmt(max)
  field.value=fmt(value)
 }
 if(!showBody.checked)return
 const panel=el('bodyFindings')
 panel.replaceChildren()
 const range=Math.min(requested,plan.max)
 const {reach,clearance}=sampleBody(b,plan,workout,range,stature,stance,bounds,catalog.rules)
 const dist=n=>Number((n/unit).toFixed(unit===1?0:2))+' '+suffix
 function row(text,problem,t){
  const line=document.createElement('div')
  line.textContent=text
  panel.append(line)
  if(!problem)return
  line.className='problem'
  const inspect=document.createElement('button')
  inspect.textContent='Inspect at '+Math.round(100*t)+'% travel'
  inspect.onclick=()=>{
   scrub.value=Math.round(t*1000)
   scrub.oninput()
  }
  panel.append(inspect)
 }
 row(reach.miss>1?'Grip out of reach by '+dist(reach.miss):'Both grips within modeled reach',reach.miss>1,reach.t)
 const warning=clearance.min<=clearance.required
 const detail=clearance.min<=0?'Possible contact':(warning?'Low clearance · ':'Minimum gap · ')+dist(clearance.min)
 row(detail+' · '+clearance.pair,warning,clearance.t)
}
function updateBody(){
 if(!workout)return
 const clamp=(field,old)=>field.value===''?old:Math.max(+field.min,Math.min(+field.max,+field.value))*unit
 if(this===heightField)stature=clamp(heightField,stature)
 if(this===offsetField)stance=clamp(offsetField,stance)
 bodyPanel()
 poseRep(stroke(phase))
}
heightField.onchange=offsetField.onchange=showBody.onchange=updateBody
function workoutPanel(){
 el('workouts').replaceChildren(...workouts.map(item=>button(item.name,item===workout,()=>applyWorkout(item))))
 el('workoutTools').hidden=!workout
 el('workoutNote').className=''
 const mount=workout?.height?' Trolleys at '+fmt(b.mounts[2])+(unit===1?' mm.':' in.'):''
 el('workoutNote').textContent=workout?workout.cue+mount+' Dots show handle travel.':'Select an exercise to set up the rack and preview one rep. Undo restores the previous setup.'
}
function applyWorkout(item){
 const result=setupWorkout(b,item,catalog.rules,modelBounds)
 if(result.error){
  el('workoutNote').className='problem'
  el('workoutNote').textContent=result.error
  return
 }
 b=result.build
 focusId=undefined
 workout=item
 exerciseBuild=JSON.stringify(b)
 requested=mm(item.travel)
 el('drive').value=item.block?'block':'direct'
 el('tempo').value=item.seconds
 render()
 exerciseView(item.angle)
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)previewRep()
}
function previewRep(){
 pauseRep()
 phase=0
 reps=0
 once=true
 poseRep(0)
 play.click()
}
el('replay').onclick=()=>playing?pauseRep():once?play.click():previewRep()
el('angle').onclick=()=>exerciseView(workout.angle)
el('tempo').onchange=record
function pauseRep(){
 cancelAnimationFrame(raf)
 playing=false
 lastTick=undefined
 play.textContent='Play'
 el('replay').textContent=once?'Resume rep':'Preview rep'
}
function stopRep(){
 once=false
 pauseRep()
 reps=0
 el('workoutHUD').hidden=true
 phase=0
 scrub.value=0
 repActive=false
 panelKey=undefined
 el('repWarning').textContent=''
 if(plan)readout(0,0)
}
function readout(pull,rise){
 const suffix=unit===1?' mm':' in'
 const dist=v=>Number((v/unit).toFixed(1))+suffix
 el('repInfo').textContent='Pull '+dist(pull)+' · Stack +'+dist(rise)+' · '+plan.ratio+' to 1'
}
function configureRep(route){
 plan=exercisePlan(b,route,el('drive').value==='block')
 const disabled=plan.max<1
 el('travelUnit').textContent='Handle travel ('+(unit===1?'mm':'in')+')'
 travel.min=unit===1?1:.04
 travel.max=fmt(plan.max)
 travel.value=fmt(Math.min(requested,plan.max))
 for(const control of [travel,play,scrub,el('resetRep')])control.disabled=disabled
 readout(0,0)
 if(disabled)el('repWarning').textContent=plan.stacks.length?'Lower the stack for more travel.':'Connect a stack and choose a cable route.'
 else if(requested>plan.max)el('repWarning').textContent='Travel limited by available clearance.'
}
function poseRep(amount){
 if(!repActive){
  el('lift').value=0
  el('liftLabel').textContent='At rest'
  note.classList.remove('guiding')
  note.textContent=normalNote
  const start=exerciseFrame(b,plan,0,bounds,catalog.rules)
  paintBuild(b.mounts,start.route,0,plan)
  repActive=true
 }
 const frame=exerciseFrame(b,plan,amount*Math.min(requested,plan.max),bounds,catalog.rules)
 if(workout&&showBody.checked){
  frame.pose=bodyPose(workout.id,frame,amount,stature,stance)
  checkBody(b,frame,frame.pose,bounds)
 }
 moveExercise(frame)
 if(workout){
  el('workoutHUD').hidden=false
  el('exerciseName').textContent=workout.name+(reps&&!once?' · '+reps+' done':'')
  const action=amount===0?'Rest':phase<=.5?workout.action:'Return'
  el('repPhase').textContent=action+' · '+Math.round(amount*100)+'%'
  el('extension').value=amount
 }
 const key=frame.route.warnings.join('|')+'/'+(frame.route.shared?Math.round(frame.pull/unit*100):0)
 if(key!==panelKey){
  cablePanel(frame.route,0,true)
  panelKey=key
 }
 scrub.value=Math.round(amount*1000)
 readout(frame.pull,frame.rise)
 const warning=frame.issues.length?'Possible interference · '+frame.issues.join(' · '):''
 if(el('repWarning').textContent!==warning)el('repWarning').textContent=warning
}
function tick(now){
 if(!playing)return
 if(lastTick!=null)phase+=Math.min(now-lastTick,150)/(1000*Number(el('tempo').value))
 if(phase>=1){
  reps++
  if(once){
   phase=0
   once=false
   pauseRep()
   poseRep(0)
   el('repPhase').textContent='Rep complete'
   return
  }
  phase%=1
 }
 lastTick=now
 poseRep(stroke(phase))
 raf=requestAnimationFrame(tick)
}
play.onclick=()=>{
 if(playing)return pauseRep()
 playing=true
 play.textContent='Pause'
 el('replay').textContent='Pause'
 raf=requestAnimationFrame(tick)
}
scrub.oninput=()=>{
 once=false
 pauseRep()
 const amount=Number(scrub.value)/1000
 phase=Math.acos(1-2*amount)/(2*Math.PI)
 poseRep(amount)
}
el('resetRep').onclick=()=>render()
el('drive').onchange=()=>render()
travel.onchange=()=>{
 if(travel.value&&Number(travel.value)>0)requested=Math.max(1,Number(travel.value)*unit)
 render()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseRep()})
el('reset').click()
enableDrag(i=>b.mounts[i]/inch,(i,v)=>{
 if(!(i in b.mounts))return
 const before=b.mounts[i]
 placeAt(i,mm(v))
 if(before!==b.mounts[i])render()
 else {showNote();feedback=''}
},i=>{
 focusId=sides[i].length?i:undefined
 render()
},target=>{
 if(focusId==null)return
 placeAt(focusId,target)
 render()
})



if(import.meta.env.MODE==='demo'){
 clearVersion=()=>{}
}else clearVersion=library(
 ()=>selectedPreset?{...b,rackPreset:selectedPreset}:b,
 ({rackPreset,...build})=>{
  selectedPreset=rackPreset
  b=build
  render()
  view('home')
 },()=>{
 past.length=future.length=0
 last=undefined
 dragging=false
 choose(Object.keys(presets)[0])
},render)


import {cartUI,products,updateVtsCheckout,vtsPackageCheckout} from './shopify'
import {valid} from './validate'
cartUI(()=>b,()=>catalog.listings)
const sharePrefix='#config-v1='
const shareDialog=el('shareDialog')
const shareUrl=el('shareUrl')
const shareStatus=el('shareStatus')
el('shareBuild').onclick=()=>{
 if(!valid(b)){
  el('notice').textContent='Check your rack dimensions before sharing.'
  return
 }
 const url=new URL(location.href)
 url.hash=sharePrefix+encodeURIComponent(JSON.stringify(b))
 shareUrl.value=url.href
 shareStatus.textContent=''
 shareDialog.showModal()
}
el('copyBuildLink').onclick=async()=>{
 try{
  await navigator.clipboard.writeText(shareUrl.value)
  shareStatus.textContent='Link copied.'
 }catch{
  shareUrl.select()
  shareStatus.textContent='Copy the selected link.'
 }
}
function openSharedConfig(){
 if(!location.hash.startsWith(sharePrefix))return
 try{
  const encoded=location.hash.slice(sharePrefix.length)
  if(encoded.length>12000)throw Error()
  const build=JSON.parse(decodeURIComponent(encoded))
  if(!valid(build))throw Error()
  clearVersion()
  focusId=undefined
  selectedPreset=undefined
  b=build
  render()
  view('home')
  el('notice').textContent='Shared build opened. Save to keep an editable copy.'
 }catch{
  el('notice').textContent='This build link is invalid. Ask for a new link.'
 }
}
window.addEventListener('hashchange',openSharedConfig)
openSharedConfig()
if(import.meta.env.MODE!=='demo')el('upload').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
 if(file.size>30000)throw Error()
 const {build}=JSON.parse(await file.text())
 if(!valid(build))throw Error()
 clearVersion()
 selectedPreset=undefined
 b=build
 render()
 view('home')
 el('library').close()
 }catch{el('feedback').textContent='Choose a valid BuildLab JSON export under 30 KB.'}
 e.target.value=''
}






if(import.meta.env.MODE!=='demo'){
 function refreshModels(){
  const resume=playing,active=repActive,position=phase,single=once,count=reps
  render()
  if(!active&&!resume||play.disabled)return
  phase=position
  once=single
  reps=count
  poseRep(stroke(phase))
  if(resume)play.click()
 }
 let pendingCatalog
 function refreshCatalog(){
  if(!pendingCatalog){
   pendingCatalog=import('./api.js').then(({api})=>api('catalog')).then(data=>{
    applyCatalog(data)
    catalogReady=true
    refreshModels()
   }).finally(()=>{pendingCatalog=null})
  }
  return pendingCatalog
 }
 refreshCatalog().catch(()=>{el('notice').textContent='Local settings unavailable. Using the bundled catalog.'})
 const checkoutRefresh=el('refreshVtsCheckout')
 const checkoutRefreshStatus=el('vtsCheckoutRefreshStatus')
 checkoutRefresh.hidden=checkoutRefreshStatus.hidden=false
 checkoutRefresh.onclick=async()=>{
  checkoutRefresh.disabled=true
  checkoutRefreshStatus.textContent='Refreshing checkout preview...'
  try{
   const previous=el('vtsCheckoutLink').getAttribute('href')
   await refreshCatalog()
   const current=el('vtsCheckoutLink').getAttribute('href')
   checkoutRefreshStatus.textContent=current===previous
    ?'Checkout preview checked against the latest saved mappings.'
    :'Checkout preview updated. Review the current items before opening Shopify.'
  }catch{
   checkoutRefreshStatus.textContent='Could not refresh checkout. The preview may be out of date.'
  }finally{checkoutRefresh.disabled=false}
 }
 const checkoutLink=el('vtsCheckoutLink')
 let checkingCheckout=false
 checkoutLink.onclick=async event=>{
  event.preventDefault()
  if(checkingCheckout)return
  const reviewedUrl=checkoutLink.getAttribute('href')
  if(!reviewedUrl)return
  checkingCheckout=true
  checkoutRefreshStatus.textContent='Checking the latest checkout mappings...'
  let checkoutTab
  try{
   // Reserve the tab during the click so navigation can follow the async check.
   checkoutTab=window.open('about:blank','_blank')
   if(checkoutTab)checkoutTab.opener=null
   await refreshCatalog()
   if(checkoutLink.getAttribute('href')!==reviewedUrl){
    checkoutTab?.close()
    checkoutRefreshStatus.textContent='Checkout items changed. Review the updated preview before opening Shopify.'
    return
   }
   if(!checkoutTab||checkoutTab.closed){
    checkoutRefreshStatus.textContent='The checkout tab was blocked or closed. Allow pop-ups and try again.'
    return
   }
   checkoutTab.location.replace(reviewedUrl)
   checkoutRefreshStatus.textContent='Checkout mappings checked.'
  }catch{
   checkoutTab?.close()
   checkoutRefreshStatus.textContent='Could not verify the latest checkout mappings. Try again before opening Shopify.'
  }finally{checkingCheckout=false}
 }
 loadPublished().then(refreshModels).catch(()=>{
  refreshModels()
  el('notice').textContent='Some models could not load. Showing placeholders where needed.'
 })
}
