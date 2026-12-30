import './office.css'
import {api} from './api'
import {applyCatalog,catalog,dashboard} from './admin'
import {defaults} from './model'
import {valid} from './validate'

const pages={home:'Overview',racks:'Rack presets',products:'Products',models:'CAD & 3D models',compatibility:'Fit rules',submissions:'Submissions',support:'Support',settings:'Settings'}
const hosted=import.meta.env.MODE==='hosted'
const base=import.meta.env.BASE_URL
const path=location.pathname.slice(base.length).split('/')[1]||'home'
const url=k=>base+(k==='home'?'admin':'admin/'+k)
const $=id=>document.getElementById(id)
document.title='BP BuildLab · Admin'
document.body.className='office'
document.body.innerHTML=`<header><strong>BP</strong> BuildLab <small>ADMIN</small><a href="${base}">Open builder ↗</a></header>
<div id="layout"><div id="rail"></div><div id="workspace"><div id="identity"></div><h1 id="heading">Admin access</h1><div id="feedback" role="status"></div><div id="content">Loading…</div></div></div>`
const content=$('content')
function add(parent,tag,text,cls=''){
 const el=document.createElement(tag)
 el.className=cls
 el.textContent=text
 parent.append(el)
 return el
}
function bind(btn,fn){
 btn.onclick=async()=>{
 btn.disabled=true
 $('feedback').textContent=''
 try{await fn()}catch(e){$('feedback').textContent=e.message}
 finally{btn.disabled=false}
 }
}
function button(parent,text,fn,cls){
 const btn=add(parent,'button',text,cls)
 bind(btn,fn)
}
function link(parent,text,k,cls=''){
 const a=add(parent,'a',text,cls)
 a.href=url(k)
 return a
}
function read(){
 const value=JSON.parse(sessionStorage.bpDraft||'null')
 return valid(value)?value:defaults('Rogue FM-6 Twin')
}
function clear(){
 for(const k of ['bpToken','bpDraft','bpTicket'])delete sessionStorage[k]
}
function auth(){
 const instructions=hosted
  ?'<p>Sign in with your BuildLab reviewer account.</p>'
  :'<p>Use the first local BuildLab account. On a new installation, register it below.</p>'
 const localSetup=hosted?'':'<button value="register">Register local account</button><p>Forgot the reviewer password? Run <b>Reset BuildLab Reviewer Password.cmd</b> from the local project folder.</p>'
 content.innerHTML=`<form class="sheet"><h2>Reviewer sign-in</h2>${instructions}
 <label>Username<input required autocomplete="username" name="user"></label>
 <label>Password<input type="password" required minlength="8" autocomplete="current-password" name="password"></label>
 <button class="primary" value="login">Sign in</button>${localSetup}</form>`
 const form=content.querySelector('form')
 form.onsubmit=async e=>{
 e.preventDefault()
 try{
 const result=await api(e.submitter?.value||'login',Object.fromEntries(new FormData(form)))
 sessionStorage.bpToken=result.token
 await show()
 }catch(error){$('feedback').textContent=error.message}
 }
}
function shopifySettings(){
 const panel=add(content,'div','','sheet')
 add(panel,'h2','Shopify connection')
 const status=add(panel,'p','Check access to the Bulletproof product catalog.')
 status.setAttribute('role','status')
 button(panel,'Test Shopify connection',async()=>{
  status.textContent='Checking Shopify...'
  try{
   const {connected}=await api('shopifyConnection')
   status.textContent=connected
    ?'Connected. BuildLab can read variants from the Bulletproof store.'
    :'Shopify is not configured. Set the store domain and Admin API token in the server environment, then restart BuildLab.'
  }catch(error){status.textContent=error.message}
 })
}
function passwordSettings(){
 const form=add(content,'form','','sheet')
 form.innerHTML=`<h2>Change reviewer password</h2>
 <p>Changing your password signs out all reviewer sessions.</p>
 <label>Current password<input type="password" name="currentPassword" autocomplete="current-password" required maxlength="128"></label>
 <label>New password<input type="password" name="newPassword" autocomplete="new-password" required minlength="8" maxlength="128"></label>
 <label>Confirm new password<input type="password" name="confirmation" autocomplete="new-password" required minlength="8" maxlength="128"></label>
 <button type="submit" class="primary">Change password</button>`
 const submit=form.querySelector('button')
 form.onsubmit=async event=>{
  event.preventDefault()
  $('feedback').textContent=''
  const {currentPassword,newPassword,confirmation}=Object.fromEntries(new FormData(form))
  if(newPassword!==confirmation){$('feedback').textContent='The new passwords do not match.';return}
  submit.disabled=true
  try{
   await api('changeReviewerPassword',{currentPassword,newPassword})
   clear()
   await show()
   $('feedback').textContent='Password changed. Sign in with your new password.'
  }catch(error){$('feedback').textContent=error.message}
  finally{submit.disabled=false}
 }
}
function card(row){
 const box=add(content,'div','','sheet')
 add(box,'h2',row.title)
 add(box,'p',row.owner+' · '+new Date(row.created).toLocaleString()+' · '+row.id.slice(0,8))
 add(box,'p',row.note)
 const note=add(box,'textarea','')
 note.placeholder='Review response'
 note.setAttribute('aria-label','Response for '+row.title)
 note.maxLength=2000
 const support=row.state==='support'
 const editing=sessionStorage.bpTicket===row.id&&sessionStorage.bpDraft
 button(box,'Open in builder',async()=>{
 const {build}=await api('open',{id:row.id})
 sessionStorage.bpDraft=JSON.stringify(build)
 if(support)sessionStorage.bpTicket=row.id
 else delete sessionStorage.bpTicket
 location.assign(base)
 })
 async function respond(action){
 await api(action,{id:row.id,note:note.value,build:action==='revise'?read():undefined})
 if(editing){delete sessionStorage.bpTicket;delete sessionStorage.bpDraft}
 await show()
 $('feedback').textContent='Review saved'
 }
 button(box,'Return with note',()=>respond('return'))
 if(!support)button(box,hosted?'Publish':'Publish locally',()=>respond('approve'),'primary')
 if(editing)button(box,'Return edited build',()=>respond('revise'),'primary')
}
async function show(){
 const {who,review,rows}=await api('list')
 for(const id of ['content','rail','identity','feedback'])$(id).replaceChildren()
 $('layout').classList.toggle('locked',!review)
 if(!who)return auth()
 add($('identity'),'span',who+' · '+(review?(hosted?'Reviewer':'Local reviewer'):'Customer'))
 button($('identity'),'Sign out',async()=>{await api('logout');clear();location.replace(url('home'))})
 if(!review){add(content,'p','This account does not have reviewer access. Open the builder to manage your builds.');return}
 applyCatalog(await api('catalog'))
 $('heading').textContent=pages[path]||'Page unavailable'
 const pending=rows.filter(r=>r.state==='pending'),support=rows.filter(r=>r.state==='support')
 const counts={submissions:pending.length,support:support.length,racks:catalog.presets.length,products:catalog.variants.length}
 for(const [k,title] of Object.entries(pages)){
 if(k==='home'||k==='racks'||k==='submissions')add($('rail'),'h3',k==='home'?'Workspace':k==='racks'?'Catalog':'Review')
 const a=link($('rail'),title,k,k===path?'current':'')
 if(k in counts)add(a,'span',counts[k])
 }
 if(path==='models'){
  const {modelLibrary}=await import('./modelLibrary.js')
  return modelLibrary(content)
 }
 if(path==='home'){
 const grid=add(content,'div','','metrics')
 for(const k of ['submissions','support','racks','products']){
 const a=link(grid,k==='products'?'Variant mappings':pages[k],k,'sheet')
 add(a,'b',counts[k])
 }
 const queue=add(content,'div','','sheet')
 add(queue,'h2','Review queue')
 const tasks=rows.filter(r=>['pending','support'].includes(r.state))
 if(!tasks.length)add(queue,'p','No open submissions or support requests.')
 for(const r of tasks.slice(0,6))link(queue,r.title+' · '+r.owner+' →',r.state==='pending'?'submissions':'support','task')
 const setup=add(content,'div','','sheet')
 add(setup,'h2','Current setup')
 add(setup,'p',read().name+' · '+read().posts+' posts · '+read().h+' mm upright')
 link(setup,'Manage presets →','racks')
 }else if(['submissions','support'].includes(path)){
 const queue=path==='support'?support:pending
 if(!queue.length)add(content,'div','No requests waiting for review.','sheet')
 queue.forEach(card)
 }else if(path==='settings'){
 const box=add(content,'div','','sheet')
 add(box,'h2','Local settings')
 add(box,'p','Choose the default display unit for this browser. Stored measurements stay in millimeters.')
 for(const unit of ['Inches','Millimeters'])button(box,unit,async()=>{localStorage.bpUnit=unit;await show()},(localStorage.bpUnit||'Inches')===unit?'primary':'')
 shopifySettings()
 passwordSettings()
 }else if(['racks','products','compatibility'].includes(path)){
 if(path!=='compatibility')add(content,'p','Current setup · '+read().name+' · '+read().h+' mm. Edit in the builder, then use Library → Open admin dashboard.')
 const panel=add(content,'div','','sheet')
 panel.id='adminPanel'
 dashboard({api,bind,read,list:show,refresh:()=>{},tab:{racks:'presets',products:'variants',compatibility:'rules'}[path]})
 }
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
show().catch(e=>{content.textContent=e.message})
