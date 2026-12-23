import {mm,parts,snap,postDepth} from './model.js'

// Millimeters, origin at the floor midway between the front posts.
// A box covers an entire motion interval. Same-speed lifts retain their separation.
const eps=.001
export function geometry(b,from=0,to=from,models=[]){
 const {mounts:m,h,s,width}=b
 const sd=postDepth(b),a=(width+s)/2, rear=b.posts===6?-(b.front+b.rear+2*sd):-(b.front+sd)
 const boxes=[]
 function add(id,label,x,y,z,w,height,d,lift=false){
  boxes.push({id,label,center:[x,y,z],half:[w/2,height/2,d/2],lift})
 }
 const fixed=(label,...dims)=>add(null,label,...dims)
 fixed('pull-up bar',0,h-mm(8),0,width+2*s,mm(1.5),mm(1.5))
 fixed('front crossbar',0,h-mm(3),0,width+s,mm(4),mm(2))
 if(b.posts>2)for(const y of [mm(3),h-mm(3)])fixed('rear crossbar',0,y,rear,width+s,mm(3),sd)
 if(0 in m)add(0,'bar',0,m[0],mm(3),width+2*s,mm(1.6),mm(1.6),true)
 for(const [k,sign] of [-1,1].entries()){
  const x=a*sign,iso=k?1:4,pulley=k?2:5,stack=k?3:6
  if(0 in m){
   add(0,'carriage',x,m[0],mm(1),s+mm(3),mm(12),sd+mm(4),true)
   add(0,'horn',x+sign*mm(8),m[0],mm(3),mm(13),mm(3),mm(3),true)
   if(b.plate&&b.thickness)add(0,'loaded plate',x+sign*(mm(5)+b.thickness/2),m[0],mm(3),b.thickness,b.plate,b.plate,true)
  }
  if(pulley in m){
   add(pulley,'mount',x,m[pulley],0,s+mm(1),mm(8),sd+mm(1))
   add(pulley,'wheel',x,m[pulley],mm(5),mm(3.5),mm(6),mm(5))
  }
  if(iso in m){
   const y=m[iso]
   add(iso,'mount',x,y,0,s+mm(2),mm(8),sd+mm(2))
   add(iso,'cam',x+sign*mm(3),y,mm(3),mm(2),mm(9),mm(9))
   // Split the lever into short sections. Sine and cosine are monotone over 0–90 degrees.
   const r=(b.swing||0)*Math.PI/180,lo=from*r,hi=to*r
   function sweep(label,cx,w,start,end,pad){
    const bottom=start*Math.sin(lo),top=end*Math.sin(hi)
    const back=start*Math.cos(hi),front=end*Math.cos(lo)
    add(iso,label,cx,y+(bottom+top)/2,mm(3)+(back+front)/2,w,top-bottom+2*pad,front-back+2*pad)
   }
   for(let j=0;j<6;j++)sweep('lever',x,mm(3),mm(j*3),mm(j*3+3),mm(1.5))
   sweep('pad',x-sign*mm(4),mm(12),mm(18),mm(18),mm(3))
  }
  if(stack in m&&b.posts===6){
   const t=b.stacks[k],z=rear+sd/2+t.z
   add(stack,'plates',t.x,m[stack],z,mm(t.angle?9:18),mm(24),mm(t.angle?18:9),true)
   for(const dx of [-mm(6),mm(6)])add(stack,'guide rod',t.x+(t.angle?0:dx),h/2,z+(t.angle?-dx:0),mm(.85),h-mm(4),mm(.85))
  }
 }
 for(const item of models){
  const i=item.id
  if(!(i in m))continue
  const t=i===3?b.stacks[1]:i===6?b.stacks[0]:null
  const x=t?t.x:i===0?0:i<3?a:-a,z=t?rear+sd/2+t.z:0
  const [dx,dy,dz]=item.offset
  add(i,'GLB bounds',x+dx,m[i]+dy,z+dz,...item.size,i===0||!!t)
 }
 return boxes
}

function interval(box,from,to,lift){
 if(!box.lift||!lift)return box
 const [x,y,z]=box.center,[w,h,d]=box.half
 return {...box,center:[x,y+lift*(from+to)/2,z],half:[w,h+lift*(to-from)/2,d]}
}
function separation(a,b){
 const gaps=a.center.map((v,i)=>Math.abs(v-b.center[i])-a.half[i]-b.half[i])
 return Math.max(...gaps)<0?Math.max(...gaps):Math.hypot(...gaps.map(v=>Math.max(0,v)))
}
export function collisions(b,rules={},models=[]){
 const hits=new Map(),gap=Math.max(b.gap||0,rules.gap||0),lift=b.travel||0
 const moving=lift||b.swing
 function scan(from,to){
  const boxes=geometry(b,from,to,models)
  const swept=boxes.map(box=>interval(box,from,to,lift))
  function report(a,c,dist,key){
   if(dist>=gap-eps)return
   const existing=hits.get(key)
   if(existing&&existing.distance<=dist)return
   const ids=[a.id,c?.id].filter(i=>i!=null)
   const name=box=>box.id===null?box.label:parts[box.id]+' '+box.label
   const state=to===0?'At rest':ids.includes(0)&&lift?'VTS lift':'During movement'
   hits.set(key,{ids,state,pair:name(a)+' / '+(c?name(c):'rear bay boundary'),distance:dist,boxes:c?[a,c]:[a]})
  }
  for(let i=0;i<boxes.length;i++){
   const a=swept[i]
   if(a.id===null)continue
   const [x,y,z]=a.center,[w,h,d]=a.half
   if(a.id===3||a.id===6){
    const back=-(b.front+b.rear+1.5*postDepth(b))
    report(a,null,Math.min(b.width/2-Math.abs(x)-w,z-d-back,back+b.rear-z-d),'bay'+a.id)
   }
   if(a.label!=='guide rod'){
    for(const [label,dist] of [['floor',y-h],['top limit',b.h-b.s-y-h]]){
     if(dist<gap-eps)report(a,{id:null,label,center:[x,label==='floor'?0:b.h-b.s,z],half:[w,1,d]},dist,label+a.id)
    }
   }
   for(let j=0;j<boxes.length;j++){
    const c=swept[j]
    if(c.id===a.id||(c.id!==null&&j<i))continue
    const dist=a.lift&&c.lift?separation(boxes[i],boxes[j]):separation(a,c)
    if(dist>=gap-eps)continue
    const key=c.id===null?a.id+':'+c.label:[a.id,c.id].sort().join(':')
    report(a,c,dist,key)
   }
  }
 }
 scan(0,0)
 if(moving){
  const steps=b.swing?Math.ceil(b.swing/5):1
  for(let i=0;i<steps;i++)scan(i/steps,(i+1)/steps)
 }
 return [...hits.values()]
}


 // Front uprights only. Stacks ride guide rods in the rear bay.
export const sides=[[-1,1],[1],[1],[],[-1],[-1],[]]
function pins(b,y){
 return b.pinPitch?[y,y+b.pinPitch]:[y]
}
export function occupied(b,i){
 const holes=[]
 for(const [key,y] of Object.entries(b.mounts)){
  const id=Number(key)
  if(id===i)continue
  for(const side of sides[id])if(sides[i].includes(side)){
   for(const height of pins(b,y))holes.push({side,height,id})
  }
 }
 return holes
}
export function pinIssue(b,i,y,holes=occupied(b,i)){
 if(!sides[i].length)return ''
 if(b.pinPitch&&Math.abs(b.pinPitch-Math.round(b.pinPitch/b.pitch)*b.pitch)>eps)return 'Pin spacing does not align with rack holes.'
 for(const height of pins(b,y)){
  if(height>=b.h-b.s-eps)return 'Upper pin exceeds the hole pattern.'
  const owner=holes.find(h=>Math.abs(h.height-height)<eps)
  if(owner)return 'Hole occupied by '+parts[owner.id]+'.'
 }
 return ''
}
export function positions(b,i,rules={},models=[]){
 const holes=occupied(b,i),available=[],blocked=new Map()
 const incompatible=sides[i].length&&(
  (b.required&&Math.abs(b.required-b.s)>eps)||
  (b.pin&&b.hole&&b.hole-b.pin+eps<Math.max(0,rules.clearance||0)))
 const first=Math.round(snap(b,i,0)/b.pitch),last=Math.round(snap(b,i,b.h)/b.pitch)
 for(let row=first;row<=last;row++){
  const y=row*b.pitch
  let reason=pinIssue(b,i,y,holes)
  if(!reason&&incompatible)reason='Check pin and post dimensions.'
  if(!reason){
   const hit=collisions({...b,mounts:{...b.mounts,[i]:y}},rules,models).find(h=>h.ids.includes(i))
   if(hit)reason=hit.pair
  }
  if(reason)blocked.set(row,reason)
  else available.push(y)
 }
 return {id:i,holes,available,blocked}
}
export function closest(available,target){
 return available.reduce((best,y)=>best===undefined||Math.abs(y-target)<Math.abs(best-target)-eps?y:best,undefined)
}
export function nearestPosition(b,i,rules,models){
 return closest(positions(b,i,rules,models).available,b.mounts[i])
}
