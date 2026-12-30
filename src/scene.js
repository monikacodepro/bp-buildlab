import {gripDimensions} from './mannequin.js'
import {figure} from './figure.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
const stage=document.querySelector('#stage'),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,1800)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
stage.append(renderer.domElement)
const controls=new OrbitControls(camera,renderer.domElement)
controls.maxPolarAngle=Math.PI*.495
controls.minZoom=.4
controls.maxZoom=5
const light=new T.DirectionalLight(0xffffff,3)
light.position.set(75,170,95)
light.castShadow=true
Object.assign(light.shadow.camera,{left:-120,right:120,top:120,bottom:-120,far:400})
light.shadow.mapSize.set(2048,2048)
light.shadow.normalBias=.08
const floor=new T.Mesh(new T.PlaneGeometry(900,900),new T.ShadowMaterial({opacity:.14}))
floor.rotation.x=-Math.PI/2
floor.receiveShadow=true
const grid=new T.GridHelper(700,70,0xbac2ca,0xbac2ca)
grid.material.transparent=true
grid.material.opacity=.19
const group=new T.Group()
scene.add(group,light,floor,grid,new T.HemisphereLight(0xffffff,0xb2bed1,1.9))
const paint=()=>renderer.render(scene,camera)
controls.addEventListener('change',paint)
let height=90,span=95
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight
 if(!w||!h)return
 renderer.setSize(w,h)
 const r=Math.max(span*.665,span*.59*h/w)
 Object.assign(camera,{left:-r*w/h,right:r*w/h,top:r,bottom:-r})
 camera.updateProjectionMatrix()
 paint()
}
new ResizeObserver(resize).observe(stage)
export function exerciseView(angle){
 controls.target.set(0,height*.46,0)
 camera.position.copy(controls.target).add(new T.Vector3(...angle))
 camera.zoom=1
 controls.update()
 resize()
}
export function view(mode){
 if(['home','front'].includes(mode)){
 controls.target.set(0,height*.46,0)
 camera.position.copy(controls.target).add(mode==='home'?new T.Vector3(200,109,360):new T.Vector3(0,0,400))
 camera.zoom=1
 }else camera.zoom=T.MathUtils.clamp(camera.zoom*(mode==='plus'?1.2:1/1.2),.4,5)
 controls.update()
 resize()
}
const steel=0x30363d,black=0x101317,lime=0xa4d822,silver=0x939da6
const cube=new T.BoxGeometry(),disc=new T.CylinderGeometry(.5,.5,1,18),materials=new Map()
const overrides=new Map()
export async function loadPublished(){
 const {api}=await import('./api.js')
 const rows=await api('liveModels')
 if(!rows.length)return
 const {place,loadModel}=await import('./webModel.js')
 const results=await Promise.allSettled(rows.map(async row=>{
  const frame=place(await loadModel(row.id),row.pose)
  frame.traverse(child=>child.userData.part=row.slot)
  overrides.set(row.slot,frame)
 }))
 if(results.some(r=>r.status==='rejected'))throw Error('Model unavailable')
}
let rackModelId,rackModel,rackModelRequest=0
export function setRackModel(id,onReady,onError){
 if(id===rackModelId)return
 rackModelId=id
 const request=++rackModelRequest
 const old=rackModel
 rackModel=undefined
 if(old){
  old.frame.removeFromParent()
  import('./webModel.js').then(({release})=>release(old.frame))
 }
 if(!id)return
 import('./webModel.js').then(async({loadModel,release})=>{
  const model=await loadModel(id,'presetModelFile')
  if(request!==rackModelRequest){release(model);return}
  const bounds=new T.Box3().setFromObject(model)
  const height=bounds.max.y-bounds.min.y
  if(!Number.isFinite(height)||height<=0){release(model);throw Error('Rack model needs visible height.')}
  const center=bounds.getCenter(new T.Vector3())
  const pivot=new T.Group(),orientation=new T.Group(),frame=new T.Group()
  pivot.position.set(-center.x,-bounds.min.y,-center.z)
  pivot.add(model)
  orientation.add(pivot)
  frame.add(orientation)
  rackModel={frame,orientation,height}
  onReady()
 }).catch(()=>{if(request===rackModelRequest)onError()})
}
let part
function mesh(geo,w,h,d,x,y,z,color){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,metalness:.32,roughness:.48}))
 const a=new T.Mesh(geo,materials.get(color))
 a.position.set(x,y,z)
 a.scale.set(w,h,d)
 a.userData.part=part
 a.castShadow=true
 group.add(a)
 return a
}
const box=(...args)=>mesh(cube,...args)
// Published meshes add a conservative box in the same coordinates as the model.
export function modelBounds(build){
 const result=[]
 for(const [id,frame] of overrides){
  if(!(id in build.mounts))continue
  const prior=frame.position.clone(),angle=frame.rotation.y
  frame.position.set(0,0,0)
  frame.rotation.y=(id===3?build.stacks[1].angle:id===6?build.stacks[0].angle:0)*Math.PI/180
  const box=new T.Box3().setFromObject(frame)
  result.push({id,offset:box.getCenter(new T.Vector3()).multiplyScalar(25.4).toArray(),size:box.getSize(new T.Vector3()).multiplyScalar(25.4).toArray()})
  frame.position.copy(prior)
  frame.rotation.y=angle
  frame.updateMatrixWorld(true)
 }
 return result
}
const alertGeometry=new T.EdgesGeometry(cube)
const alertMaterial=new T.LineBasicMaterial({color:0xf33c20,transparent:true,opacity:.86,depthTest:false,depthWrite:false})
const cableAlert=new T.MeshBasicMaterial({color:0xef163d,transparent:true,depthTest:false,depthWrite:false})
const markerGeo=new T.SphereGeometry(1,12,8)
const markerMats=[0x00dc69,0xff941e,0xffffff].map(color=>new T.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false}))
let movers=[]
export function moveExercise(frame){
 for(const update of movers)update(frame)
 paint()
}
export function draw([h,w,d,s,p,n,rear,sd=s],m,stacks,paths,options={}){
 movers=[]
 const {hits=[],swing=0,plate,thickness}=options
 for(const child of group.children)if(child.isInstancedMesh)child.dispose()
 part=undefined
 group.clear()
 camera.position.y+=(h-height)*.46
 controls.target.y+=(h-height)*.46
 height=h
 span=Math.max(h+.33*d,w+.65*d+10)
 const a=(w-s)/2,b=(d-sd)/2,f=n===2?0:b
 if(rackModel){
  const [referenceHeight,referenceWidth,referenceDepth]=options.rackReference??[h,w,d]
  const scale=referenceHeight/rackModel.height
  rackModel.frame.scale.set(scale*w/referenceWidth,h/rackModel.height,scale*d/referenceDepth)
  const {yaw=0,x=0,z=0}=options.rackAlignment??{}
  rackModel.orientation.rotation.y=T.MathUtils.degToRad(yaw)
  rackModel.frame.position.set(x,0,z)
  group.add(rackModel.frame)
 }
 const holes=[]
 for(const x of [-a,a]){
 part=undefined
 if(!rackModel){
 box(s,2,d,x,1,0,steel)
 for(const z of n===2?[0]:n===4?[-b,b]:[-b,-b+rear+sd,b]){
 box(s,h,sd,x,h/2,z,steel)
 box(s+.5,.7,sd+.5,x,h,z,black)
 box(s+2,.5,sd+2,x,.3,z,black)
 for(let y=p;y<h-s-.001;y+=p){
 holes.push(new T.Matrix4().makeRotationX(Math.PI/2).setPosition(x,y,z))
 holes.push(new T.Matrix4().makeRotationZ(Math.PI/2).setPosition(x,y,z))
 }
 for(const y of [4,h-4]){
 box(s+.3,5,sd+.3,x,y,z,black)
 for(const dy of [-1.45,1.45])mesh(disc,.8,sd+.6,.8,x,y+dy,z,silver).rotation.x=Math.PI/2
 }
 }
 if(n>2)box(s,3,d,x,h-3,0,steel)
 }
 part=0
 if(0 in m){
 box(s+2,12,sd+2,x,m[0],f,steel)
 for(const dy of [-4,4])mesh(disc,2,s+2.5,2,x,m[0]+dy,f+sd/2+1,black).rotation.z=Math.PI/2
 box(s+2.5,4,3,x,m[0],f+3,lime)
 for(const dy of [-4,4])mesh(disc,1, s+3,1,x,m[0]+dy,f+sd/2+1,silver).rotation.z=Math.PI/2
 mesh(disc,3,2,3,x+Math.sign(x)*4,m[0],f+3,black).rotation.z=Math.PI/2
 mesh(disc,2,13,2,x+Math.sign(x)*8,m[0],f+3,silver).rotation.z=Math.PI/2
 }
 }
 part=undefined
 if(!rackModel){
 const dots=new T.InstancedMesh(disc,materials.get(black),holes.length)
 holes.forEach((mat,i)=>dots.setMatrixAt(i,mat.scale(new T.Vector3(1,(i%2?s:sd)+.05,1))))
 group.add(dots)
 }
 const guide=options.guide
 if(guide){
  function mark(side,y,type){
   const point=new T.Mesh(markerGeo,markerMats[type])
   point.scale.setScalar(Math.min(p*.39,type===2?.8:.64))
   point.position.set(side*a,y/25.4,f+sd/2+.1)
   point.renderOrder=100+type
   if(type===0)point.userData.target=y
   else point.raycast=()=>{}
   group.add(point)
  }
  for(const sign of guide.sides)for(const y of guide.available){
   mark(sign,y,Math.abs(y/25.4-m[guide.id])<.001?2:0)
  }
  for(const hole of guide.holes)mark(hole.side,hole.height,1)
 }
 if(!rackModel){
 if(n>2)for(const y of [3,h-3])box(w-s,3,sd,0,y,-b,steel)
 box(w-s,4,2,0,h-3,f,black)
 box(12,1,.2,0,h-3,f+1,lime)
 mesh(disc,1.5,w,1.5,0,h-8,f,steel).rotation.z=Math.PI/2
 }
 part=0
 if(0 in m)mesh(disc,1.6,w,1.6,0,m[0],f+3,silver).rotation.z=Math.PI/2
 for(const [k,sign] of [-1,1].entries()){
 const x=sign*a,iso=k?1:4,pulley=k?2:5,id=k?3:6
 part=iso
 if(iso in m){
 box(s+2,8,sd+2,x,m[iso],f,lime)
 mesh(disc,9,2,9,x+sign*3,m[iso],f+3,steel).rotation.z=Math.PI/2
 for(let j=0;j<12;j++){
 const theta=j*Math.PI/6
 mesh(disc,.65,2.2,.65,x+sign*3,m[iso]+3.5*Math.cos(theta),f+3+3.5*Math.sin(theta),silver).rotation.z=Math.PI/2
 }
 mesh(disc,2,10,2,x,m[iso],f+3,black).rotation.z=Math.PI/2
 const rad=swing*Math.PI/180
 const arm=box(3,3,18,x,m[iso]+9*Math.sin(rad),f+3+9*Math.cos(rad),steel)
 arm.rotation.x=-rad
 mesh(disc,6,12,6,x-sign*4,m[iso]+18*Math.sin(rad),f+3+18*Math.cos(rad),black).rotation.z=Math.PI/2
 }
 part=pulley
 if(pulley in m){
 const y=m[pulley]
 box(s+1,8,sd+1,x,y,f,lime)
 for(const side of [-1,1])box(.5,6,6,x+side*1.4,y,f+4,steel)
 mesh(disc,5,2,5,x,y,f+5,black).rotation.z=Math.PI/2
 mesh(disc,1.5,4,1.5,x,y,f+5,silver).rotation.z=Math.PI/2
 }
 if(id in m){
 const stack=stacks[k],cx=stack.x/25.4,z=-b+(n===2?0:sd/2)+stack.z/25.4
 const rot=stack.angle*Math.PI/180
 part=undefined
 for(const offset of [-6,6])mesh(disc,.85,h-4,.85,cx+offset*Math.cos(rot),h/2,z-offset*Math.sin(rot),silver)
 part=id
 const plates=Math.max(8,Math.round(stack.load/15)),step=24/plates
 for(let j=0;j<plates;j++){
 const y=m[id]-12+(j+.5)*step
 box(18,step*.89,9,cx,y,z,j===plates-1?lime:steel).rotation.y=rot
 mesh(disc,.6,.35,.6,cx+4.5*Math.sin(rot),y,z+4.5*Math.cos(rot),black).rotation.set(Math.PI/2,rot,0,'YXZ')
 }
 }
 }
 part=undefined
 for(const [i,frame] of overrides){
  if(!(i in m))continue
  for(const child of [...group.children])if(child.userData.part===i)group.remove(child)
  frame.rotation.y=0
  if(i===3||i===6){
   const stack=stacks[i===3?1:0]
   frame.position.set(stack.x/25.4,m[i],-b+(n===2?0:sd/2)+stack.z/25.4)
   frame.rotation.y=stack.angle*Math.PI/180
  }else frame.position.set(i===0?0:i<3?a:-a,m[i],f)
  group.add(frame)
 }
 if(plate&&thickness&&0 in m){
  part=0
  for(const side of [-1,1])mesh(disc,plate,thickness,plate,side*(a+5+thickness/2),m[0],f+3,black).rotation.z=Math.PI/2
  part=undefined
 }
 const shown=new Set()
 for(const hit of hits)for(const box of hit.boxes){
  if(shown.has(box))continue
  shown.add(box)
  const edges=new T.LineSegments(alertGeometry,alertMaterial)
  edges.position.fromArray(box.center).multiplyScalar(1/25.4)
  edges.position.z+=f
  edges.scale.fromArray(box.half).multiplyScalar(2/25.4)
  edges.renderOrder=10
  edges.raycast=()=>{}
  group.add(edges)
 }
 if(options.exercise){
  for(const obj of group.children){
   if(!options.exercise.stacks.includes(obj.userData.part))continue
   const base=obj.position.y
   movers.push(frame=>{obj.position.y=base+frame.rise/25.4})
  }
 }
 // Colored centerlines illustrate connectivity, not sheave tangencies.
 function segment(from,to,color,run,j){
 const dir=new T.Vector3(...to).sub(new T.Vector3(...from))
 if(dir.length()<.001)return
 const mid=from.map((v,i)=>(v+to[i])/2)
 const thickness=Math.max(color===0xe11939?1:.45,options.cableDiameter/25.4)
 const line=mesh(disc,thickness,dir.length(),thickness,...mid,color)
 line.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
 if(color===0xe11939){
  line.material=cableAlert
  line.renderOrder=20
 }
 line.raycast=()=>{}
 if(!options.exercise)return
 const normal=materials.get(run.color)
 const tracer=mesh(disc,.78,1.5,.78,...mid,lime)
 tracer.quaternion.copy(line.quaternion)
 tracer.raycast=()=>{}
 movers.push(frame=>{
  const path=frame.route.paths[run.index],seg=path.segments[j]
  const start=new T.Vector3(...world(seg.a)),end=new T.Vector3(...world(seg.z))
  line.position.lerpVectors(start,end,.5)
  line.scale.y=start.distanceTo(end)
  line.material=seg.issues.length?cableAlert:normal
  line.renderOrder=seg.issues.length?20:0
  const feed=path.k===2?frame.pull:frame.rise*(path.block?2:1)
  const motion=j===(path.block?2:0)&&path.stack!=null?feed-frame.rise:feed
  tracer.visible=!(path.block&&j<2)
  if(line.scale.y>0)tracer.position.lerpVectors(start,end,((motion/25.4+line.scale.y*.33)%line.scale.y)/line.scale.y)
 })
 }
 function wheel(points,i,run){
 const center=new T.Vector3(...world(points[i]))
 const dir=j=>new T.Vector3(...world(points[j])).sub(center)
 const axis=i?dir(i-1).cross(dir(i+1)).normalize():new T.Vector3(1,0,0)
 if(!axis.lengthSq())axis.set(1,0,0)
 for(const obj of [mesh(disc,4,1.3,4,...center,black),mesh(disc,1,2,1,...center,silver)])obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
 if(options.exercise)spin(center,axis,2,run)
 }
 function spin(center,axis,radius,run,mobile=false){
  const dir=new T.Vector3(0,1,0)
  if(Math.abs(dir.dot(axis))>.95)dir.set(1,0,0)
  dir.addScaledVector(axis,-dir.dot(axis)).normalize()
  const ticks=[-1,1].map(side=>{
   const dot=mesh(disc,.85,1.6,.85,...center,lime)
   dot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
   return {dot,side}
  })
  movers.push(frame=>{
   const travel=mobile?frame.rise:run.k===2?frame.pull:frame.rise*(run.block?2:1)
   const offset=dir.clone().applyAxisAngle(axis,travel/(25.4*radius)).multiplyScalar(radius*.68)
   for(const {dot,side} of ticks){
    dot.position.copy(center).addScaledVector(offset,side)
    if(mobile)dot.position.y+=frame.rise/25.4
   }
  })
 }
 const world=point=>point.map((v,i)=>v/25.4+(i===2?f:0))
 for(const [index,path] of paths.entries()){
  const color=[0x008aff,0xff6700,0x536177][path.k]
  for(const idx of path.guides)wheel(path.points,idx,path)
  for(const [j,seg] of path.segments.entries()){
   segment(world(seg.a),world(seg.z),options.exercise?color:seg.issues.length?0xe11939:color,{index,color},j)
  }
  if(options.exercise&&path.block){
   const center=new T.Vector3(...world(path.block))
   const axis=stacks[path.k].angle===90?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
   for(const obj of [mesh(disc,4,1.3,4,...center,black),mesh(disc,1,2,1,...center,silver)]){
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis)
    movers.push(frame=>{obj.position.y=center.y+frame.rise/25.4})
   }
   spin(center,axis,2,path,true)
  }
  if(options.exercise&&path.trolley!=null){
   const axle=new T.Vector3(...world(path.points.at(-2)))
   axle.y-=2.5
   spin(axle,new T.Vector3(-1,0,0),2.5,path)
  }
  if(!paths.some(run=>run.k===2)||path.k===2){
   const tip=mesh(disc,1.8,2,1.8,...world(path.points.at(-1)),black)
   if(options.exercise){
    const {length,shift}=gripDimensions(options.trail?.mode??'front',path)
    const grip=mesh(disc,1.35,length,1.35,...tip.position,lime)
    grip.rotation.z=Math.PI/2
    if(options.trail){
     const axis=options.trail.vertical?new T.Vector3(0,-1,0):new T.Vector3(0,0,1)
     for(let step=1;step<=12;step++){
      const point=tip.position.clone().addScaledVector(axis,options.trail.distance*step/12)
      const dot=mesh(markerGeo,1,1,1,...point,step===12?lime:0x078376)
      dot.scale.setScalar(step===12?1.15:.42)
      dot.raycast=()=>{}
     }
    }
    movers.push(frame=>{
     tip.position.fromArray(world(frame.route.paths[index].points.at(-1)))
     grip.position.copy(tip.position)
     grip.position.x+=shift
    })
   }
  }
 }
 if(options.trail){
  const update=figure(group,f)
  movers.push(frame=>update(frame.pose))
 }
 controls.update()
 resize()
}

export function enableDrag(getHeight,move,select,place){
 const canvas=renderer.domElement,ray=new T.Raycaster()
 let drag
 function pick(e){
  const r=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
  const hits=ray.intersectObjects(group.children,true)
  return hits.find(hit=>hit.object.userData.target!=null)?.object.userData??hits[0]?.object.userData??{}
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return
  const {part:i,target}=pick(e)
  if(target!=null){
   e.stopImmediatePropagation()
   place(target)
   return
  }
  if(i===undefined)return
  const scale=canvas.clientHeight*camera.zoom*Math.max(.25,Math.sin(controls.getPolarAngle()))/(camera.top-camera.bottom)
  drag={i,id:e.pointerId,y:e.clientY,start:getHeight(i),scale}
  select(i)
  controls.enabled=false
  canvas.setPointerCapture(e.pointerId)
  canvas.style.cursor='grabbing'
  e.stopImmediatePropagation()
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(!drag){
   if(!e.buttons){
    const hit=pick(e)
    canvas.style.cursor=hit.target!=null?'pointer':hit.part===undefined?'grab':'ns-resize'
   }
   return
  }
  if(e.pointerId===drag.id)move(drag.i,drag.start+(drag.y-e.clientY)/drag.scale)
 })
 function end(e){
  if(drag?.id!==e.pointerId)return
  drag=null
  controls.enabled=true
  canvas.style.cursor='grab'
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end)
}



