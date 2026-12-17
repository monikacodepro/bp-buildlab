import {catalog} from './admin.js'
import {assess,lines} from './checks'
import {library} from './library'
let clearVersion
import {routes} from './routes'
import {inch,mm,presets,parts,defaults,snap,warnings} from './model'
import {draw,view,enableDrag,loadPublished} from './scene'
const el=id=>document.getElementById(id)
const custom='Custom rack',key='bp-foundation-v1'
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
}
const past=[],future=[]
let last,restoring=false,dragging=false
function record(){
 const current=JSON.stringify(b)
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
 b=JSON.parse(from.pop())
 restoring=true
 render()
 restoring=false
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
 for(const [k,label,max] of [['hole','Hole diameter',3],['pin','Pin diameter',3],['required','Target post',6],['gap','Min. gap',12],['travel','Lift distance',100]]){
 const row=document.createElement('label'),input=document.createElement('input')
 input.type='number'
 input.step='any'
 input.min=0
 input.max=fmt(mm(max))
 input.placeholder='Unknown'
 if(b[k]!=null)input.value=fmt(b[k])
 input.onchange=()=>{
 if(input.checkValidity())b[k]=input.value===''?null:Number((+input.value*unit).toFixed(3))
 render()
 }
 row.append(label+' ('+(unit===1?'mm':'in')+')',input)
 panel.append(row)
 }
 el('finding').textContent=assess(b,catalog.rules).join(' · ')
 el('lift').disabled=!b.travel
 el('lift').value=0
 el('liftLabel').textContent='At rest · No lever sweep, plates, cables, structural or safety checks.'
}
function previewLift(){
 const delta=(b.travel||0)*Number(el('lift').value)/100
 const mounts={...b.mounts}
 for(const i of [0,3,6])if(i in mounts)mounts[i]+=delta
 el('liftLabel').textContent='Lift +'+fmt(delta)+(unit===1?' mm':' in')+' · illustrative only'
 paintBuild(mounts,routes({...b,mounts}))
}
el('lift').oninput=previewLift
el('cart').onclick=()=>{
 const file=new Blob([JSON.stringify({build:b,items:products(b),fit:assess(b,catalog.rules),availability:'Local mappings only · Shopify offline'},null,2)],{type:'application/json'})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file)
 a.download='BP-BuildLab.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function paintBuild(m,preview){
 const inches=v=>v/inch
 draw([inches(b.h),inches(b.width+2*b.s),inches(b.front+(b.posts===6?b.rear+3*b.s:b.posts===4?2*b.s:0)),inches(b.s),inches(b.pitch),b.posts,inches(b.rear)],Object.fromEntries(Object.entries(m).map(([i,v])=>[i,inches(v)])),b.stacks,preview.paths)
}
function render(){
 const spec=presets[b.name],m=b.mounts,u=unit===1?'mm':'in'
 el('title').textContent=b.name
 el('size').textContent=fmt(b.h)+' '+u+' upright · '+fmt(b.width)+' '+u+' inside · '+b.posts+' posts'
 el('presets').replaceChildren(...[...Object.keys(presets),custom].map(n=>button(n,n===b.name,()=>choose(n))))
 el('localPresets').replaceChildren(...catalog.presets.map(item=>button('Local · '+item.name,false,()=>{
 clearVersion?.()
 b=structuredClone(item.value)
 render()
 view('home')
 })))
 el('units').replaceChildren(...[inch,1].map(v=>button(v===1?'Millimeters':'Inches',unit===v,()=>{unit=v;render()})))
 const fields=el('fields')
 fields.replaceChildren()
 function dim(k,label,min,max,choices){
 field(fields,label,b[k],choices?.map(mm)??{min:mm(min),max:mm(max)},v=>{
 b[k]=v
 if(!choices)b.name=custom
 })
 }
 dim('h','Upright height',60,120,spec?.height)
 dim('width','Inside width',30,80)
 dim('front',b.posts===2?'Foot depth':'Front bay',12,90,spec?.front)
 if(b.posts===6)dim('rear','Rear bay',10,48,spec&&[spec.rear])
 dim('s','Post size',2,4)
 dim('pitch','Hole spacing',1,4)
 el('posts').replaceChildren(...[2,4,6].map(n=>button(n,n===b.posts,()=>{if(n!==b.posts)b.name=custom;b.posts=n;render()})))
 el('source').textContent=(spec?'Rev C · p. 1 · Nominal dimensions. '+(spec.width===41?'REP post and pitch estimated. ':'Overall height '+fmt(b.h+mm(1.5))+' '+u+'. '):'Custom dimensions. ')+'Bay depths shown as clear spans. Editing fixed dimensions creates a custom rack.'
 const panel=el('parts')
 panel.replaceChildren()
 const selected=[]
 for(const i of [0,4,1,5,2,6,3]){
 const active=i in m
 panel.append(button(parts[i],active,()=>{if(active)delete m[i];else m[i]=mm([44,24,60,16,24,60,16][i]);render()}))
 if(!active)continue
 selected.push(parts[i])
 m[i]=snap(b,i,m[i])
 field(panel,'Height ('+u+')',m[i],{min:0,max:b.h},v=>m[i]=v)
 if(i===3||i===6){
 const stack=b.stacks[i===3?1:0]
 field(panel,'Load (lb)',stack.load,spec?.loads??{min:1,max:600},v=>stack.load=v,1)
 field(panel,'X · from center',stack.x,{min:-b.width,max:b.width},v=>stack.x=v)
 field(panel,'Z · from back',stack.z,{min:0,max:b.front+b.rear},v=>stack.z=v)
 field(panel,'Rotation (°)',stack.angle,[0,90],v=>stack.angle=v,1)
 }
 }
 el('count').textContent=selected.length
 el('items').textContent=lines(b).map(r=>r.quantity+' × '+r.name).join('\n')
 el('status').textContent=[...warnings(b),'Preliminary geometry only. Product fit and safety unverified.'].join(' ')
 const preview=routes(b)
 el('route').value=b.route??'front'
 el('routeNote').textContent=[...preview.notes,preview.paths.length?'Illustrative only · Blue left / orange right. No routing or clearance validation.':''].join(' ')
 fit();record();paintBuild(m,preview)
 el('notice').textContent=''
}
el('save').onclick=()=>{localStorage.setItem(key,JSON.stringify(b));el('restore').disabled=false;el('notice').textContent='Saved on this device'}
el('restore').disabled=!localStorage.getItem(key)
el('restore').onclick=()=>{clearVersion();b=JSON.parse(localStorage.getItem(key));render();view('home')}
el('reset').onclick=()=>choose(Object.keys(presets)[0])
for(const id of ['front','home','minus','plus'])el(id).onclick=()=>view(id)
el('route').onchange=e=>{b.route=e.target.value;render()}
el('reset').click()
enableDrag(i=>b.mounts[i]/inch,(i,v)=>{
 const y=snap(b,i,mm(v))
 if(i in b.mounts&&y!==b.mounts[i]){b.mounts[i]=y;render()}
})



if(import.meta.env.MODE==='demo'){
 clearVersion=()=>{}
}else clearVersion=library(()=>b,value=>{b=value;render();view('home')},()=>{
 past.length=future.length=0
 last=undefined
 dragging=false
 choose(Object.keys(presets)[0])
},render)


import {cartUI,products} from './shopify'
import {valid} from './validate'
cartUI(()=>b)
if(import.meta.env.MODE!=='demo')el('upload').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
 if(file.size>30000)throw Error()
 const {build}=JSON.parse(await file.text())
 if(!valid(build))throw Error()
 clearVersion()
 b=build
 render()
 view('home')
 el('library').close()
 }catch{el('feedback').textContent='Choose a valid BuildLab JSON export under 30 KB.'}
 e.target.value=''
}






if(import.meta.env.MODE!=='demo'){
 loadPublished().then(()=>paintBuild(b.mounts,routes(b))).catch(()=>{
  paintBuild(b.mounts,routes(b))
  el('notice').textContent='Some models could not load. Showing placeholders where needed.'
 })
}
