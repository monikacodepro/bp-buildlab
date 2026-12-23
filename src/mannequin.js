import {Vector3 as V} from 'three'
import {mm,parts} from './model.js'
import {obstacles,segmentDistance} from './routes.js'
import {exerciseFrame} from './exercise.js'

// All points use the rack's front-center origin in mm. Proportions are
// illustrative. A pole vector selects the bend plane of each two-link chain.
export function solveJoint(base,goal,pole,upper,lower){
 const axis=goal.clone().sub(base),distance=axis.length()
 if(distance<1e-6)axis.set(0,0,1)
 else axis.divideScalar(distance)
 const d=Math.min(upper+lower,Math.max(Math.abs(upper-lower),distance,1e-6))
 const along=(upper*upper-lower*lower+d*d)/(2*d)
 const bend=pole.clone().addScaledVector(axis,-pole.dot(axis))
 if(bend.lengthSq()<1e-8)bend.crossVectors(axis,Math.abs(axis.y)<.9?new V(0,1,0):new V(1,0,0))
 const joint=base.clone().addScaledVector(axis,along).addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,upper*upper-along*along)))
 return {joint,end:base.clone().addScaledVector(axis,d),miss:Math.abs(distance-d)}
}

// Grip geometry is shared by the renderer and the clearance test.
export function gripDimensions(mode,path){
 if(mode==='front')return {length:10,shift:0}
 const span=mode==='lat'?26:12
 return path.k===2?{length:span,shift:0}:{length:span/2,shift:(path.k?1:-1)*(span/4-3)}
}
export function bodyPose(id,frame,t,H,offset=0){
 const low=id==='low',lat=id==='lat',press=id==='press',facing=press?1:-1
 const paths=frame.route.paths,tip=paths.at(-1).points.at(-1)
 const outlet=tip[2]-(lat?0:frame.pull)
 const z=offset+(lat?outlet+mm(10):low?outlet+mm(34):press?mm(10):mm(37))
 const pelvis=new V(0,H*(low?.068:.519),z)
 const lean=low?-.55+.84*t:press?.05+.21*t:lat?-.04+.14*t:-.23+.53*t
 const up=new V(0,Math.cos(lean),Math.sin(lean))
 const spine=f=>pelvis.clone().addScaledVector(up,H*f)
 const chest=spine(.297),head=spine(.414)
 const links=[],hands=[]
 function add(name,a,b,r,color,width=1){
  links.push({name,a,b,r:r*H,color,width})
 }
 add('Hips',spine(-.007),spine(.045),.061,'pants',1.5)
 add('Waist',spine(.041),spine(.17),.065,'shirt',1.28)
 add('Chest',spine(.157),spine(.285),.077,'shirt',1.47)
 add('Neck',spine(.29),spine(.38),.033,'skin')
 add('Head',spine(.398),spine(.426),.057,'skin',.86)
 for(const sign of [-1,1]){
  const side=sign<0?'Left ':'Right '
  const shift=(p,x,y=0,dz=0)=>p.clone().add(new V(sign*x*H,y*H,dz*H))
  const shoulder=shift(chest,.106)
  const handle=new V(...(frame.route.shared?tip:paths[sign<0?0:1].points.at(-1)))
  if(lat)handle.x=sign*mm(11)
  else if(low)handle.x=sign*mm(4)
  else handle.x-=sign*mm(3.5)
  const arm=solveJoint(shoulder,handle,new V(sign*(press?.4:.8),-1,-facing*.85),H*.186,H*.222)
  hands.push({...arm,target:handle,side:side.trim()})
  add(side+'shoulder',shift(chest,.047),shoulder,.044,'shirt')
  add(side+'upper arm',shoulder,arm.joint,.034,'shirt')
  add(side+'forearm',arm.joint,arm.end,.026,'skin')
  add(side+'hand',arm.end,arm.end,.031,arm.miss>1?'miss':'glove')
  const hip=shift(pelvis,.053)
  const ankle=new V(sign*H*(low?.127:.092),H*.044,z+(low?-.47*H:sign*.076*H))
  const knee=solveJoint(hip,ankle,new V(sign*(low?1:.1),low?1:0,facing),H*.247,H*.246).joint
  add(side+'thigh',hip,knee,.053,'pants')
  add(side+'shin',knee,ankle,.035,'shin')
  const heel=ankle.clone().setY(.024*H)
  add(side+'foot',heel,shift(heel,0,low?.069:0,facing*(low?.052:.096)),.024,'shoe')
 }
 return {links,hands,head,facing,H}
}

// Minimum squared distance along a capsule axis to a box. The objective is
// quadratic between the six face crossings, so test each interval minimum.
export function boxGap(a,b,box){
 const origin=a.toArray().map((v,i)=>v-box.center[i]),delta=b.clone().sub(a).toArray()
 const cuts=[0,1]
 for(let i=0;i<3;i++)if(delta[i])for(const wall of [-box.half[i],box.half[i]]){
  const t=(wall-origin[i])/delta[i]
  if(t>0&&t<1)cuts.push(t)
 }
 cuts.sort((x,y)=>x-y)
 let best=Infinity
 for(let j=1;j<cuts.length;j++){
  const lo=cuts[j-1],hi=cuts[j],mid=(lo+hi)/2
  let aa=0,ab=0,cc=0
  for(let i=0;i<3;i++){
   const v=origin[i]+delta[i]*mid,r=box.half[i]
   if(Math.abs(v)<=r)continue
   const c=origin[i]-Math.sign(v)*r
   aa+=delta[i]**2
   ab+=delta[i]*c
   cc+=c*c
  }
  const t=aa?Math.max(lo,Math.min(hi,-ab/aa)):lo
  best=Math.min(best,(aa*t+2*ab)*t+cc)
 }
 return Math.sqrt(Math.max(0,best))
}

export function checkBody(build,frame,pose,models=[]){
 const mounts={...build.mounts}
 for(const id of frame.plan.stacks)mounts[id]+=frame.rise
 const boxes=obstacles({...build,mounts},models,0)
 const {width,s,front,rear}=build,sd=build.postDepth??s
 const depth=build.posts===6?front+rear+3*sd:build.posts===4?front+2*sd:front
 for(const sign of [-1,1])boxes.push({id:null,label:'base rail',center:[sign*(width+s)/2,mm(1),build.posts===2?0:-(depth-sd)/2],half:[s/2,mm(1),depth/2]})
 const cables=[]
 for(const path of frame.route.paths){
  for(const i of path.guides)boxes.push({id:null,label:'guide pulley',center:path.points[i],half:Array(3).fill(mm(2))})
  if(path.block)boxes.push({id:null,label:'moving pulley',center:path.block,half:Array(3).fill(mm(2))})
  if(!frame.route.shared||path.k===2){
   const {length,shift}=gripDimensions(frame.route.mode,path)
   const [x,y,z]=path.points.at(-1)
   boxes.push({id:null,label:'handle',center:[x+mm(shift),y,z],half:[mm(length/2),mm(.675),mm(.675)]})
  }
  cables.push(...path.segments)
 }
 let min=Infinity,pair=''
 const required=frame.route.gap
 for(const link of pose.links){
  const {name,a,b,r,width}=link
  let nearest=Infinity,part=''
  for(const box of boxes){
   if(box.label==='handle'&&(/hand|forearm/.test(name)))continue
   const gap=boxGap(a,b,box)-r*Math.max(width,1)
   if(gap<nearest){
    nearest=gap
    part=(box.id==null?'':parts[box.id]+' ')+box.label
   }
  }
  for(const cable of cables){
   const gap=segmentDistance(a.toArray(),b.toArray(),cable.a,cable.z)-r*Math.max(width,1)-frame.route.diameter/2
   if(gap<nearest){nearest=gap;part='cable'}
  }
  link.alert=nearest<=required
  if(nearest<min){min=nearest;pair=name+' / '+part}
 }
 return {min,pair,required,miss:Math.max(...pose.hands.map(h=>h.miss))}
}

export function sampleBody(b,plan,item,distance,height,offset,models,rules){
 let reach,clearance
 for(let i=0;i<=20;i++){
  const t=i/20,frame=exerciseFrame(b,plan,t*distance,models,rules)
  const result={...checkBody(b,frame,bodyPose(item.id,frame,t,height,offset),models),t}
  if(!reach||result.miss>reach.miss)reach=result
  if(!clearance||result.min<clearance.min)clearance=result
 }
 return {reach,clearance}
}

