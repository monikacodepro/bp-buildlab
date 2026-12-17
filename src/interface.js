const el=id=>document.getElementById(id)
const icons={
 undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6m6-6H10q-7 0-7 8',
 reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
 browse:'M3 5h7l2 3h9v12H3z',save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',
 rackTab:'M4 21V4h16v17M2 21h5m10 0h5M4 8h16M8 11v5m8-5v5',
 partsTab:'M2 10v4m3-8v12m3-10v8m8-8v8m3-10v12m3-8v4M8 12h8',
 exerciseTab:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4z',
 reviewTab:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 14l3 3 5-6',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 shrink:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
 front:'M5 20V4h14v16M3 20h4m10 0h4M5 8h14',
 home:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
 nextStep:'M4 12h16m-6-6 6 6-6 6',backStep:'M20 12H4m6-6-6 6 6 6',
 restore:'M4 4v6h6M4 10a8 8 0 1 1 1 7M12 8v5l3 2',
 cart:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'
}
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d',icons[name])
 svg.append(path)
 return svg
}
for(const name in icons)el(name)?.prepend(icon(name))
if(el('browse'))el('browse').title='Library'
el('save').title='Save on this device'
const tabs=[...el('tabs').children],labels=['Add attachments','Explore exercises','Review build']
let index=0
function activate(next,focus=false){
 index=next
 tabs.forEach((tab,i)=>{
  tab.setAttribute('aria-selected',i===index)
  tab.tabIndex=i===index?0:-1
  el(tab.getAttribute('aria-controls')).hidden=i!==index
 })
 el('nextStep').hidden=index===3
 el('cart').hidden=index!==3
 el('nextStep').replaceChildren(labels[index]||'',icon('nextStep'))
 el('backStep').hidden=!index
 if(focus)tabs[index].focus()
}
tabs.forEach((tab,i)=>{
 tab.onclick=()=>activate(i)
 tab.onkeydown=e=>{
  const next={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key]
  if(next!=null){e.preventDefault();activate(next,true)}
 }
})
el('dock').append(el('cart'))
el('nextStep').onclick=()=>activate(index+1,true)
el('backStep').onclick=()=>activate(index-1,true)
el('warning').onclick=async()=>{
 if(viewer.classList.contains('expanded'))await el('expand').onclick()
 activate(3,true)
 el('reviewPanel').scrollTop=0
}
activate(0)

const viewer=document.querySelector('main>section')
function expanded(on){
 viewer.classList.toggle('expanded',on)
 const btn=el('expand')
 btn.title=on?'Exit full screen':'Full screen'
 btn.setAttribute('aria-label',btn.title)
 btn.replaceChildren(icon(on?'shrink':'expand'))
 document.querySelector('main>aside').inert=on
 document.querySelector('header').inert=on
}
el('expand').onclick=async()=>{
 if(viewer.classList.contains('expanded')){
  if(document.fullscreenElement===viewer)await document.exitFullscreen()
  expanded(false)
 }else{
  expanded(true)
  try{if(matchMedia("(min-width: 1024px) and (pointer: fine)").matches)await viewer.requestFullscreen?.()}catch{/* CSS fills the viewport on unsupported browsers. */}
 }
}
document.addEventListener('fullscreenchange',()=>expanded(document.fullscreenElement===viewer))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)expanded(false)})
const notice=el('notice')
let timer
new MutationObserver(()=>{
 clearTimeout(timer)
 if(notice.textContent)timer=setTimeout(()=>notice.textContent='',3500)
}).observe(notice,{childList:true})

// Original line illustrations use the same post and bay arrangement as the viewer.
function rackArt(type){
 const depth=type===0?23:17
 const line=(x,y,u,v,color='#242b30',w=3)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+color+'" stroke-width="'+w+'"/>'
 let art='<ellipse cx="40" cy="64" rx="32" ry="6" fill="#101b24" opacity=".08"/>'
 if(type!==2){
  for(const x of [32,47]){
   art+=line(x,10,x,51,'#7c8990',1)
   for(let i=0;i<8;i++)art+=line(x-6,32+i*2,x+6,34+i*2,i?'#414a52':'#83ad13',1.8)
  }
 }
 for(const d of type===2?[depth,0]:[depth,depth*.6,0]){
  const x=13+d,y=16-d*.4
  art+=line(x,y,x+31,y+6)
  for(const dx of [0,31]){
   const X=x+dx,Y=y+dx*.19
   art+=line(X,Y,X,Y+44)
   if(!d){
    art+=line(X-3,Y+45,X+depth+3,Y+44-depth*.4)
    art+=line(X,Y,X+depth,Y-depth*.4)
    art+=line(X,Y+4,X+31-dx,Y+4+(31-dx)*.19,'#51585e',1.5)
    art+=line(X,Y+14,X,Y+20,type===2?'#839098':'#91bd19',5)
    for(let i=0;i<6;i++)art+=line(X,Y+24+i*3,X,Y+25+i*3,'#cad1d5',1)
   }
  }
 }
 return art
}
function partArt(type){
 if(type===3)return '<path stroke="#808a93" stroke-width="3" d="M25 6v58M53 6v58"/>'+Array.from({length:8},(_,i)=>'<path d="M14 '+(23+i*5)+'l37 3 13-6v5l-13 6-37-3z" fill="'+(i?'#323c45':'#97c51b')+'" stroke="#aab3bb" stroke-width=".6"/>').join('')
 if(type===2)return '<path fill="#8cb91a" d="M15 14h32v43H15z"/><path fill="#28323a" d="M25 19h26v32H25z"/><circle cx="49" cy="35" r="18" fill="#14191c" stroke="#65747b" stroke-width="4"/><circle cx="49" cy="35" r="5" fill="#bfcbce"/>'
 if(type===1)return '<path d="M20 9v43m0-21 40 16" stroke="#303942" stroke-width="10"/><circle cx="23" cy="31" r="12" fill="#8cb91a"/><circle cx="23" cy="31" r="6" fill="#222"/><path d="M48 53l21-12" stroke="#15191b" stroke-width="13" stroke-linecap="round"/>'
 return '<path d="M18 13v40m44-35v40" stroke="#313942" stroke-width="11"/><path d="M18 25v14m44-9v14" stroke="#95c31a" stroke-width="13"/><path d="M4 31l72 6" stroke="#778592" stroke-width="5"/>'
}
const art=[0,1,2].map(rackArt).concat([0,1,2,3].map(partArt)).map(content=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 72">'+content+'</svg>')+'")')
export function illustrate(btn,index){
 btn.style.setProperty('--thumb',art[index])
 return btn
}
export function layoutState(count,conflicts){
 el('partsTab').dataset.count=count
 el('warning').hidden=!conflicts
 el('warning').textContent='Check fit'
 el('reviewTab').classList.toggle('attention',conflicts)
}

