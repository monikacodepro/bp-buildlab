import {mm,snap} from './model.js'
import {positions,collisions} from './collision.js'
import {routes} from './routes.js'
import {exercisePlan,exerciseFrame} from './exercise.js'

// Nominal demonstration values. Heights refer to trolley centers.
export const workouts=[
 {id:'press',name:'Chest press',route:'front',height:46,travel:22,seconds:4,block:true,angle:[-300,85,280],action:'Press',cue:'Both handles travel forward at chest height.'},
 {id:'high',name:'High row',route:'front',height:64,travel:26,seconds:4,block:false,angle:[340,120,200],action:'Row',cue:'Both upper handles move out together.'},
 {id:'lat',name:'Lat pulldown',route:'lat',travel:30,seconds:6,block:false,angle:[115,45,400],action:'Pull down',cue:'The overhead grip travels down the center of the rack.'},
 {id:'low',name:'Seated low row',route:'row',travel:28,seconds:6,block:true,angle:[-360,105,165],action:'Row',cue:'The low outlet feeds the handle forward along the floor.'}
]

export function setupWorkout(source,item,rules={},getBounds=()=>[]){
 if(source.posts!==6)return {error:'Select a six-post rack to use cable exercises.'}
 const build=structuredClone(source),m=build.mounts
 for(const id of Object.keys(m))m[id]=snap(build,Number(id),m[id])
 build.route=item.route
 for(const id of [3,6])m[id]=snap(build,id,m[id]??mm(16))
 if(item.height)for(const id of [2,5])m[id]=snap(build,id,mm(item.height))
 const bounds=getBounds(build)
 let candidates=[null]
 if(item.height){
  const left=positions(build,5,rules,bounds).available
  const right=new Set(positions(build,2,rules,bounds).available)
  candidates=left.filter(y=>right.has(y)&&Math.abs(y-mm(item.height))<=mm(8))
   .sort((a,b)=>Math.abs(a-mm(item.height))-Math.abs(b-mm(item.height)))
  if(!candidates.length)return {error:'No matching clear holes near the target. Check attachments, pin spacing and clearance.'}
 }
 let error
 for(const y of candidates){
  if(y!=null)m[2]=m[5]=y
  const hit=collisions(build,rules,bounds).find(h=>h.ids.some(id=>[3,6].includes(id)||item.height&&[2,5].includes(id)))
  if(hit){error=hit.pair;continue}
  const route=routes(build,bounds,0,rules)
  const plan=exercisePlan(build,route,item.block)
  if(plan.stacks.length!==2||plan.max<mm(item.travel)){
   error=route.notes[0]||'Lower the stacks for full travel.'
   continue
  }
  let problem=route.warnings[0]
  for(let i=0;i<=20&&!problem;i++){
   const frame=exerciseFrame(build,plan,mm(item.travel)*i/20,bounds,rules)
   problem=frame.issues[0]
  }
  if(!problem)return {build}
  error=problem
 }
 return {error:'Setup blocked · '+error}
}

