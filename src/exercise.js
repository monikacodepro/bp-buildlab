import {mm} from './model.js'
import {routes} from './routes.js'
import {collisions} from './collision.js'

// A shared outlet divides displacement equally between the two feeds.
// Preview travel is independent of the FitCheck lift and saved mounting heights.
export function exercisePlan(b,route,block){
 const stacks=route.paths.map(p=>p.stack).filter(id=>id!=null)
 const ratio=(block?2:1)*(route.shared?2:1)
 const limits=stacks.map(id=>ratio*(b.h-Math.max(b.s+mm(block?16:12),mm(16))-b.mounts[id]))
 const max=stacks.length?Math.max(0,Math.min(mm(72),...limits,route.mode==='lat'?b.h-mm(11):Infinity)):0
 return {stacks,ratio,block,max}
}
export function exerciseFrame(b,plan,distance,models=[],rules={}){
 const pull=Math.min(plan.max,Math.max(0,distance)),rise=pull/plan.ratio
 const mounts={...b.mounts}
 for(const id of plan.stacks)mounts[id]+=rise
 const pose={...b,mounts,travel:0,swing:0}
 const route=routes(pose,models,0,rules,{block:plan.block,pull})
 const hits=collisions(pose,rules,models).filter(hit=>hit.ids.some(id=>plan.stacks.includes(id)))
 return {route,pull,rise,plan,issues:[...route.warnings,...hits.map(hit=>hit.pair)]}
}
export const stroke=phase=>(1-Math.cos(phase*2*Math.PI))/2

