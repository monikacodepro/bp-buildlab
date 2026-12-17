import {api} from './api.js'
import {applyCatalog} from './admin.js'
import {valid} from './validate'
export function library(read,load,resetEditor,refresh){
 const $=id=>document.getElementById(id)
 const dialog=$('library')
 let parent
 function bind(node,fn){
 node.onclick=async()=>{
 $('feedback').textContent=''
 try{await fn()}catch(e){$('feedback').textContent=e.message}
 }
 }
 async function open(id){
 const result=await api('open',{id})
 if(!valid(result.build))throw Error('Invalid version')
 parent=result.id
 $('buildName').value=result.title
 load(result.build)
 dialog.close()
 }
 async function list(){
 const {who,review,rows}=await api('list')
 $('manage').hidden=!review
 const visible=rows.filter(r=>r.owner===who||r.state==='public')
 $('loginBox').hidden=!!who
 $('signed').hidden=!who
 $('account').textContent=who+(review?' · Local reviewer':'')
 $('versions').replaceChildren()
 if(!visible.length)$('versions').textContent='No saved or public builds yet.'
 for(const r of visible){
 const card=document.createElement('div')
 card.className='version'
 function line(tag,text){
 const node=document.createElement(tag)
 node.textContent=text
 card.append(node)
 return node
 }
 line('b',r.title)
 line('p',r.owner+' · '+r.state+' · '+new Date(r.created).toLocaleString()+' · '+r.id.slice(0,6)+(r.parent?' from '+r.parent.slice(0,6):''))
 if(r.note)line('p',r.note)
 if(r.reply)line('p','Review · '+r.reply)
 const action=(text,fn)=>bind(line('button',text),fn)
 action('Open copy',()=>open(r.id))
 const change=async state=>{
 await api(state,{id:r.id,build:state==='revise'?read():undefined,note:$('evidence').value})
 $('evidence').value=''
 await list()
 }
 if(who===r.owner){
 if(r.state==='private'){
 action('Enable link',()=>change('link'))
 action('Submit preset',()=>change('pending'))
 action('Request support',()=>change('support'))
 }else action('Make private',()=>change('private'))
 }
 if(['link','public'].includes(r.state))action('Copy link',async()=>{
 await navigator.clipboard.writeText(location.origin+'/#build='+r.id)
 $('feedback').textContent='Version link copied'
 })
 $('versions').append(card)
 }
 }
 for(const action of ['login','register'])bind($(action),async()=>{
 const {token}=await api(action,{user:$('username').value,password:$('password').value})
 sessionStorage.bpToken=token
 $('password').value=''
 await list()
 })
 bind($('logout'),async()=>{await api('logout');delete sessionStorage.bpToken;delete sessionStorage.bpTicket;document.getElementById('returnSupport')?.remove();resetEditor();parent=null;$('evidence').value='';$('buildName').value='';await list()})
 bind($('newVersion'),async()=>{
 const result=await api('save',{title:$('buildName').value.trim()||read().name,build:read(),parent})
 parent=result.id
 await list()
 $('feedback').textContent='New private version saved'
 })
 bind($('browse'),async()=>{dialog.showModal();await list()})
 $('closeLibrary').onclick=()=>dialog.close()
 function toAdmin(){
 sessionStorage.bpDraft=JSON.stringify(read())
 location.assign(sessionStorage.bpTicket?'/admin/support':'/admin')
 }
 $('manage').onclick=toAdmin
 if(sessionStorage.bpDraft){
 const draft=JSON.parse(sessionStorage.bpDraft)
 if(valid(draft))load(draft)
 delete sessionStorage.bpDraft
 }
 if(sessionStorage.bpTicket){
 const back=document.createElement('button')
 back.id='returnSupport'
 back.textContent='Return to support'
 back.onclick=toAdmin
 $('stage').parentElement.querySelector('article').append(back)
 back.style.pointerEvents='auto'
 }
 async function shared(){
 if(!location.hash.startsWith('#build='))return
 const id=location.hash.slice(7)
 history.replaceState(null,'',location.pathname)
 try{await open(id)}catch{$('browse').click();$('feedback').textContent='Version unavailable or private.'}
 }
 window.addEventListener('hashchange',shared)
 shared()
 return ()=>{parent=null;$('buildName').value=''}
}




