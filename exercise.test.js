import test from 'node:test'
import assert from 'node:assert/strict'
import {exerciseFrame,exercisePlan,stroke} from './src/exercise.js'
import {defaults,mm} from './src/model.js'
import {routes} from './src/routes.js'

test('rep starts and ends at rest with full extension halfway',()=>{
 assert.equal(stroke(0),0)
 assert.equal(stroke(.5),1)
 assert.equal(stroke(1),0)
 assert.ok(Math.abs(stroke(.25)-stroke(.75))<1e-10)
})
test('all drives preserve cable length through a rep without changing the build',()=>{
 for(const name of ['Rogue FM-6 Twin','REP Ares 2.0'])for(const route of ['front','lat','row'])for(const block of [true,false]){
  const b={...defaults(name),route},before=structuredClone(b)
  const plan=exercisePlan(b,routes(b),block)
  const rest=exerciseFrame(b,plan,0)
  for(const distance of [mm(12),mm(24),plan.max]){
   const frame=exerciseFrame(b,plan,distance)
   assert.ok(Math.abs(frame.route.total-rest.route.total)<.001)
   assert.deepEqual(frame.issues,[])
   assert.equal(frame.rise,distance/(block?2:1)/(rest.route.shared?2:1))
   const end=frame.route.paths.at(-1).points.at(-1)
   const start=rest.route.paths.at(-1).points.at(-1)
   assert.ok(Math.abs(end[route==='lat'?1:2]-start[route==='lat'?1:2]-(route==='lat'?-distance:distance))<.001)
  }
  assert.deepEqual(before,b)
 }
})
test('only connected stacks move and the overhead limit clamps travel',()=>{
 const b=defaults('Rogue FM-6 Twin')
 delete b.mounts[5]
 b.mounts[3]=mm(64)
 const plan=exercisePlan(b,routes(b),true)
 assert.deepEqual(plan.stacks,[3])
 const frame=exerciseFrame(b,plan,mm(70))
 assert.equal(frame.pull,plan.max)
 assert.ok(frame.rise<mm(10))
 assert.equal(frame.route.paths.length,1)
 b.route='off'
 assert.equal(exercisePlan(b,routes(b),false).max,0)
})

