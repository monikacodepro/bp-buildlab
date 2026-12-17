import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {defaults,mm} from './src/model.js'
import {workouts,setupWorkout} from './src/workouts.js'
import {routes} from './src/routes.js'
import {exercisePlan,exerciseFrame} from './src/exercise.js'
import {boxGap,solveJoint,bodyPose,checkBody,sampleBody} from './src/mannequin.js'

function setup(id,name='Rogue FM-6 Twin'){
 const item=workouts.find(w=>w.id===id)
 const {build:b}=setupWorkout(defaults(name),item)
 const plan=exercisePlan(b,routes(b),item.block)
 return {item,b,plan,distance:mm(item.travel)}
}
test('joint solver preserves segment lengths for bent, fully extended and folded limbs',()=>{
 for(const z of [0,20,350,900]){
  const {joint,end,miss}=solveJoint(new V(),new V(0,0,z),new V(0,0,1),300,360)
  assert.ok(Math.abs(joint.length()-300)<.001)
  assert.ok(Math.abs(joint.distanceTo(end)-360)<.001)
  assert.equal(miss,Math.max(60-z,z-660,0))
 }
})
test('axis distance catches mid-link contacts, diagonal gaps and stationary joints',()=>{
 const box={center:[0,0,0],half:[1,1,1]}
 assert.equal(boxGap(new V(-4,0,0),new V(3,0,0),box),0)
 assert.equal(boxGap(new V(-4,4,5),new V(4,4,5),box),5)
 assert.equal(boxGap(new V(0,0,3),new V(0,0,3),box),2)
})
test('both hands follow the default Rogue grips throughout all four reps',()=>{
 for(const {id} of workouts){
  const {item,b,plan,distance}=setup(id)
  const report=sampleBody(b,plan,item,distance,1750,0,[],{})
  assert.ok(report.reach.miss<1,id)
  assert.ok(report.clearance.min>0,id)
  const first=bodyPose(id,exerciseFrame(b,plan,0),0,1750)
  const last=bodyPose(id,exerciseFrame(b,plan,distance),1,1750)
  for(const [i,hand] of last.hands.entries()){
   assert.ok(hand.end.distanceTo(hand.target)<.001)
   assert.ok(hand.end.distanceTo(first.hands[i].end)>mm(15))
  }
 }
})
test('shorter pulldown reach and cable contact can be inspected at the sampled position',()=>{
 const {item,b,plan,distance}=setup('lat')
 const report=sampleBody(b,plan,item,distance,mm(60),0,[],{})
 assert.equal(report.reach.t,0)
 assert.ok(report.reach.miss>mm(10))
 const {clearance}=sampleBody(b,plan,item,distance,mm(60),mm(-10),[],{})
 assert.ok(clearance.min<0)
 const frame=exerciseFrame(b,plan,distance*clearance.t)
 const pose=bodyPose(item.id,frame,clearance.t,mm(60),mm(-10))
 assert.equal(checkBody(b,frame,pose).pair,clearance.pair)
 assert.ok(pose.links.some(l=>l.alert))
})
test('REP, custom gaps and added model bounds participate in body checks',()=>{
 const {b,plan}=setup('press','REP Ares 2.0')
 const frame=exerciseFrame(b,plan,0,[],{gap:mm(2)})
 const pose=bodyPose('press',frame,0,1750)
 const result=checkBody(b,frame,pose)
 assert.ok(result.min<result.required)
 const offset=pose.head.clone().sub(new V((b.width+b.s)/2,b.mounts[2],0)).toArray()
 const hit=checkBody(b,frame,pose,[{id:2,offset,size:[70,70,70]}])
 assert.match(hit.pair,/GLB bounds/)
 assert.ok(pose.links.find(l=>l.name==='Head').alert)
})

