import {mm,parts,postDepth} from './model.js'
import {geometry} from './collision.js'

// Millimeters relative to the front uprights. Paths model centerlines through
// nominal guide points, without sheave wrap, slack, fittings or reeving ratios.
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
const clamp=t=>Math.min(1,Math.max(0,t))
export function segmentDistance(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c)
 const uu=dot(u,u),vv=dot(v,v),uv=dot(u,v),uw=dot(u,w),vw=dot(v,w)
 const det=uu*vv-uv*uv
 let s=det>1e-6?clamp((uv*vw-vv*uw)/det):0
 const t=vv?clamp((uv*s+vw)/vv):0
 s=uu?clamp((uv*t-uw)/uu):0
 return Math.hypot(...w.map((x,i)=>x+s*u[i]-t*v[i]))
}
// Slab intersection with cable radius and requested clearance on every face.
function intersects(a,b,box,pad){
 let lo=0,hi=1
 for(let i=0;i<3;i++){
  const x=a[i]-box.center[i],d=b[i]-a[i],r=box.half[i]+pad
  if(Math.abs(d)<1e-8){
   if(Math.abs(x)>r)return false
   continue
  }
  const t=(-r-x)/d,q=(r-x)/d
  lo=Math.max(lo,Math.min(t,q))
  hi=Math.min(hi,Math.max(t,q))
  if(lo>hi)return false
 }
 return true
}
export function obstacles(b,models,progress){
 const {s,h,width,front,rear}=b,sd=postDepth(b)
 const boxes=geometry(b,progress,progress,models)
 for(const side of [-1,1]){
  for(const z of (b.posts===2?[0]:b.posts===4?[0,-front-sd]:[0,-front-sd,-front-rear-2*sd])){
   boxes.push({id:null,label:'upright',center:[side*(width+s)/2,h/2,z],half:[s/2,h/2,sd/2]})
  }
 }
 return boxes
}
export function routes(b,models=[],progress=0,rules={},exercise=null){
 const mode=b.route??'front',paths=[],notes=[],warnings=[]
 const diameter=b.cableDiameter??6
 const gap=Math.max(b.gap||0,rules.gap||0)
 const result={shared:false,mode,paths,notes,warnings,diameter,gap,total:0}
 if(mode==='off')return result
 if(b.posts!==6){
  notes.push('Cable routing requires six posts.')
  return result
 }
 const shared=mode!=='front'&&b.name==='Rogue FM-6 Twin'
 result.shared=shared
 const top=b.h+mm(1),outlet=-b.front-postDepth(b)+mm(4)
 function add(k,name,points,guides,stack,trolley){
  paths.push({k,name,points,guides,stack,trolley,segments:[],length:0})
 }
 function tail(x){
  return mode==='row'?[[x,mm(13),outlet],[x,mm(13),outlet+mm(8)]]:[[x,top-mm(9),outlet]]
 }
 for(const [k,side] of ['Left','Right'].entries()){
  const stack=k?3:6,trolley=k?2:5,sign=k?1:-1
  const y=b.mounts[stack],ty=b.mounts[trolley]
  if(y==null){notes.push(side+' stack missing.');continue}
  if(mode==='front'&&ty==null){notes.push(side+' pulley missing.');continue}
  if(y+mm(12)>=top-mm(4)||mode==='front'&&ty+mm(2.5)>=top-mm(4)){
   notes.push(side+' mount too high for overhead guides.')
   continue
  }
  const {x,z}=b.stacks[k],sz=z-b.front-b.rear-1.5*postDepth(b)
  const points=[[x,y+mm(12),sz],[x,top,sz]]
  if(mode==='front'){
   const tx=sign*(b.width+b.s)/2
   points.push([tx,top,mm(5)],[tx,ty+mm(2.5),mm(5)],[tx,ty+mm(2.5),mm(11)])
   add(k,side+' trolley',points,[1,2],stack,trolley)
  }else{
   const ox=shared?0:sign*mm(3)
   points.push([ox,top,outlet])
   if(!shared)points.push(...tail(ox))
   add(k,side+(shared?' feed':mode==='row'?' low row':' lat'),points,shared?[1]:mode==='row'?[1,2,3]:[1,2],stack)
  }
 }
 if(shared){
  if(paths.length!==2){
   paths.length=0
   result.total=0
   notes.push('Center outlet needs both stacks.')
   return result
  }
  add(2,mode==='row'?'Shared low row':'Shared lat',[[0,top,outlet],...tail(0)],mode==='row'?[0,1]:[0])
 }
 if(exercise)for(const path of paths){
  const {points,stack}=path
  if(stack!=null&&exercise.block){
   // Two vertical strands straddle a moving sheave. The return end is fixed.
   const sign=path.k?1:-1,turn=b.stacks[path.k].angle===90
   const [x,y,z]=points[0],offset=mm(2)*sign
   const leg=d=>[x+(turn?0:d*offset),y+mm(2),z+(turn?d*offset:0)]
   const anchor=leg(-1),exit=leg(1)
   points[1]=[exit[0],top,exit[2]]
   points.splice(0,1,[anchor[0],top,anchor[2]],anchor,exit)
   path.guides=path.guides.map(i=>i+2)
   path.block=leg(0)
  }
  if(!shared||path.k===2){
   const end=points.at(-1)
   if(mode==='lat')end[1]-=exercise.pull
   else end[2]+=exercise.pull
  }
 }
 for(const path of paths){
  const {points,segments}=path
  for(let j=1;j<points.length;j++){
   const a=points[j-1],z=points[j]
   path.length+=Math.hypot(...sub(z,a))
   segments.push({a,z,issues:[]})
  }
  result.total+=path.length
 }
 const boxes=obstacles(b,models,progress)
 const seen=new Set()
 function flag(path,segment,label){
  segment.issues.push(label)
  const message=path.name+' · '+label
  if(!seen.has(message)){warnings.push(message);seen.add(message)}
 }
 for(const path of paths){
  for(const [j,seg] of path.segments.entries()){
   for(const box of boxes){
    // Only the terminal connection is allowed to touch its own equipment.
    if(j<=(path.block?2:0)&&box.id===path.stack&&box.label!=='guide rod')continue
    if(path.trolley!=null&&box.id===path.trolley&&j>=path.segments.length-2&&box.label!=='mount')continue
    if(intersects(seg.a,seg.z,box,diameter/2+gap)){
     flag(path,seg,(box.id==null?'':parts[box.id]+' ')+box.label)
    }
   }
  }
 }
 const runs=paths.flatMap(path=>path.segments.map((seg,j)=>({path,seg,j})))
 for(const [i,left] of runs.entries())for(const right of runs.slice(i+1)){
  const {path:p,seg:a,j}=left,{path:q,seg:c}=right
  if(p===q&&Math.abs(j-right.j)<=1)continue
  if(shared&&p!==q){
   const junction=run=>run.path.k===2?run.j===0:run.j===run.path.segments.length-1
   if(junction(left)&&junction(right))continue
  }
  if(segmentDistance(a.a,a.z,c.a,c.z)<=diameter+gap){
   flag(p,a,q.name+' cable')
   flag(q,c,p.name+' cable')
  }
 }
 return result
}

// Check synchronized lift and swing at 5% intervals. This is a sampled
// preview, not continuous collision detection or a tension simulation.
export function motionCheck(b,models=[],rules={}){
 const findings=new Map()
 if(!(b.travel||b.swing)||b.route==='off'||b.posts!==6)return []
 for(let step=1;step<=20;step++){
  const t=step/20,mounts={...b.mounts}
  for(const id of [0,3,6])if(id in mounts)mounts[id]+=(b.travel||0)*t
  const sample=routes({...b,mounts},models,t,rules)
  for(const issue of [...sample.warnings,...sample.notes.filter(n=>n.includes('too high'))]){
   if(!findings.has(issue))findings.set(issue,step*5)
  }
 }
 return Array.from(findings,([issue,percent])=>({issue,percent}))
}

export function cableReport(route,motion=[]){
 const {mode,total,diameter,gap,paths,notes,warnings}=route
 return {mode,motion,totalMm:total,diameterMm:diameter,clearanceMm:gap,
  basis:'At rest, nominal centerlines only. Excludes wrap, fittings and slack.',
  runs:paths.map(p=>({name:p.name,lengthMm:p.length,pointsMm:p.points})),notes,warnings}
}

