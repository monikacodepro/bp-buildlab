export const inch=25.4
export const mm=x=>Math.round(x*inch*1000)/1000
// Rev C p.1, nominal interfaces. REP section and pitch remain estimates.
export const postDepth=b=>b.postDepth??b.s
export const repReference='REP PR-5000'
export const presets={
 'Rogue FM-6 Twin':{height:[80,90,100],front:[24,30,43],rear:24,width:43,section:mm(3),pitch:mm(2),loads:[250,300],
  // Rev C dimensional reference, page 4. Published extension by upright and stack.
  publishedCableTravel:{
   [mm(80)]:{250:mm(74.7),300:mm(65)},
   [mm(90)]:{250:mm(94.7),300:mm(85)},
   [mm(100)]:{250:mm(114.7),300:mm(105)}
  }
 },
 'REP Ares 2.0':{height:[80,93],front:[16,30,41],rear:16,width:41,section:75,pitch:50,loads:[260,310],publishedCableTravel:{[mm(80)]:mm(71.3),[mm(93)]:mm(94.9)}},
 [repReference]:{height:[80,93],front:[16,24,30,41],rear:16,width:41,section:mm(3),pitch:mm(2),referenceOnly:true}
}
export const parts=['VTS pair','Right isolator','Right pulley','Right stack','Left isolator','Left pulley','Left stack']
export const radii=[6,4,4,12,4,4,12].map(mm)
export function defaults(name){
 const spec=presets[name]
 return {name,h:mm(spec?.height.includes(90)?90:spec?80:84),width:mm(spec?.width??42),front:mm(spec?30:36),rear:mm(spec?.rear??16),s:spec?.section??mm(3),pitch:spec?.pitch??mm(2),posts:spec&&!spec.referenceOnly?6:4,
 ...(spec?.referenceOnly?{hole:mm(1)}:{}),
 mounts:spec&&!spec.referenceOnly?{2:mm(60),5:mm(60),3:mm(16),6:mm(16)}:{},
 stacks:[-1,1].map(sign=>({x:mm(sign*11),z:mm((spec?.rear??16)/2),angle:0,load:spec?.loads?.[0]??250}))}
}
export function snap(b,i,y){
 const p=b.pitch,margin=radii[i]+b.s
 return Math.max(Math.ceil(margin/p-1e-8),Math.min(Math.floor((b.h-margin)/p+1e-8),Math.round(y/p)))*p
}
export function warnings(b){
 const m=b.mounts,out=[]
 for(const [side,ids] of [['Left',[0,4,5]],['Right',[0,1,2]]]){
 const active=ids.filter(i=>i in m)
 if(active.some(i=>active.some(j=>j>i&&Math.abs(m[i]-m[j])<radii[i]+radii[j]-1e-6)))out.push(side+' mounts overlap.')
 }
 const boxes=[6,3].map((i,k)=>{
 if(!(i in m))return
 const {x,z,angle}=b.stacks[k],w=mm(angle?4.5:9),d=mm(angle?9:4.5)
 if(b.posts!==6||z<d||z+d>b.rear||Math.abs(x)+w>b.width/2)out.push((k?'Right':'Left')+' stack outside rear bay.')
 return {x,z,w,d}
 })
 const [a,c]=boxes
 if(a&&c&&Math.abs(a.x-c.x)<a.w+c.w&&Math.abs(a.z-c.z)<a.d+c.d)out.push('Stack footprints overlap.')
 return out
}

