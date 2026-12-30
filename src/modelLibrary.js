import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {fileBytes,loadModel,place,release} from './webModel'
import {parts} from './model'
import {api} from './api'

export async function modelLibrary(content){
 content.innerHTML=`<div class="sheet files">
 <h2>Upload a new version</h2>
 <p>Assign a file to one attachment. CAD sources stay private. Upload a separate, self-contained GLB 2.0 for preview and local publishing. Maximum 50 MB per file.</p>
 <label>Attachment<select id="assign"></select></label>
 <label>CAD or web model<input id="asset" type="file" accept=".glb,.step,.stp,.sldprt,.sldasm,.obj,.fbx,.blend,.stl,.igs,.iges"></label>
 <button class="primary" id="send">Upload version</button>
 <p id="fileStatus" role="status"></p></div>
 <div class="modelGrid"><div class="sheet"><h2>Version history</h2><div id="versions"></div></div>
 <div class="sheet"><h2 id="selected">Preview</h2><div id="preview"></div><div id="actions"></div></div></div>`
 const $=id=>document.getElementById(id)
 parts.forEach((name,i)=>$('assign').add(new Option(name,i)))
 let rows=[],destroy,sequence=0
 function message(text){$('fileStatus').textContent=text}
 function run(btn,fn){
  btn.onclick=async()=>{
   btn.disabled=true
   message('')
   try{await fn()}catch(e){message(e.message)}
   finally{btn.disabled=false}
  }
 }
 function button(parent,title,fn){
  const btn=document.createElement('button')
  btn.textContent=title
  run(btn,fn)
  parent.append(btn)
  return btn
 }
 async function display(item){
  const ticket=++sequence
  destroy?.()
  destroy=null
  const panel=$('actions'),host=$('preview')
  panel.replaceChildren()
  host.replaceChildren()
  $('selected').textContent=item?.filename||'No file selected'
  if(!item){host.textContent='Upload a model to get started.';return}
  button(panel,'Download original',async()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([await fileBytes(item.id)]))
   a.download=item.filename
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  })
  if(item.kind==='source'){
   host.textContent='Private source file. Upload the corresponding GLB under the same attachment to preview it.'
   return
  }
  if(item.live)button(panel,'Unpublish',async()=>{
   await api('modelUnpublish',{id:item.id})
   await refresh(item.id)
   message('Placeholder restored. Refresh the local builder.')
  })
  host.textContent='Loading GLB…'
  let model
  try{model=await loadModel(item.id)}catch(e){
   if(ticket===sequence)host.textContent='Preview unavailable. Check the GLB and embedded resources. '+e.message
   return
  }
  if(ticket!==sequence){release(model);return}
  const pose={...item.pose}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.01,10000)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  host.replaceChildren(renderer.domElement)
  const control=new OrbitControls(camera,renderer.domElement)
  const frame=place(model,pose)
  const size=new T.Box3().setFromObject(frame)
  const radius=size.getSize(new T.Vector3()).length()/2
  const axes=new T.AxesHelper(radius*.65)
  const light=new T.DirectionalLight(0xffffff,3)
  light.position.set(3,6,4)
  scene.add(frame,axes,light,new T.HemisphereLight(0xffffff,0x888899,2))
  control.target.copy(size.getCenter(new T.Vector3()))
  camera.position.copy(control.target).addScaledVector(new T.Vector3(.6,.45,1),radius*3.4)
  camera.near=radius/1000
  camera.far=radius*1000
  const draw=()=>renderer.render(scene,camera)
  control.addEventListener('change',draw)
  const resize=new ResizeObserver(()=>{
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   renderer.setSize(w,h)
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   draw()
  })
  resize.observe(host)
  control.update()
  destroy=()=>{resize.disconnect();control.dispose();release(scene);renderer.dispose()}
  const hint=document.createElement('p')
  hint.textContent='Drag to orbit and scroll to zoom. Origin is the attachment center. VTS uses the midpoint between front posts. Offsets in mm. Visual placement only.'
  panel.append(hint)
  for(const [key,text] of Object.entries({scale:'Scale',x:'X · right',y:'Y · up',z:'Z · forward',yaw:'Rotation Y (°)'})){
   const label=document.createElement('label'),input=document.createElement('input')
   input.type='number'
   input.step='any'
   input.required=true
   input.min=key==='scale'?0.000001:key==='yaw'?-360:-5000
   input.max=key==='yaw'?360:5000
   input.value=pose[key]
   input.oninput=()=>{
    if(!input.validity.valid)return
    pose[key]=input.valueAsNumber
    frame.remove(frame.children[0])
    frame.add(place(model,pose).children[0])
    draw()
   }
   label.append(text,input)
   panel.append(label)
  }
  button(panel,item.live?'Update placement':'Publish to local builder',async()=>{
   for(const field of panel.querySelectorAll('input'))if(!field.reportValidity())return
   await api('modelPublish',{id:item.id,pose})
   await refresh(item.id)
   message('Published locally. Refresh the builder and select '+parts[item.slot]+'.')
  }).className='primary'
 }
 async function refresh(id){
  rows=await api('modelList')
  const matches=rows.filter(r=>r.slot===Number($('assign').value))
  $('versions').replaceChildren()
  if(!matches.length)$('versions').textContent='No uploads for this attachment.'
  for(const r of matches){
   const state=r.live?'Published':r.kind==='glb'?'Draft':'Private source'
   const btn=button($('versions'),r.filename+' · v'+r.version+' · '+state+'\n'+new Date(r.created).toLocaleString()+' · '+Math.ceil(r.size/1024)+' KB',()=>display(r))
   if(r.live)btn.className='live'
  }
  await display(matches.find(r=>r.id===id)||matches[0])
 }
 $('assign').onchange=()=>{message('');refresh().catch(e=>message(e.message))}
 run($('send'),async()=>{
  const file=$('asset').files[0]
  if(!file||!file.size||file.size>50*1024*1024)throw Error('Select a nonempty file up to 50 MB.')
  message('Uploading…')
  const result=await fetch(import.meta.env.BASE_URL+'api/upload',{method:'POST',headers:{Authorization:sessionStorage.bpToken||'','X-Name':encodeURIComponent(file.name),'X-Slot':$('assign').value},body:file})
  const response=await result.json()
  if(!result.ok)throw Error(response.error)
  $('asset').value=''
  await refresh(response.id)
  message('Version saved.')
 })
 await refresh()
}
