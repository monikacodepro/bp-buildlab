import test from 'node:test'
import assert from 'node:assert/strict'
import {workouts,setupWorkout} from './src/workouts.js'
import {defaults,mm,presets} from './src/model.js'
import {routes} from './src/routes.js'
import {exercisePlan,exerciseFrame} from './src/exercise.js'

test('each exercise fits both standard racks and preserves the source',()=>{
 for(const name of Object.keys(presets).filter(name=>!presets[name].referenceOnly))for(const item of workouts){
  const original=defaults(name),before=structuredClone(original)
  const {build,error}=setupWorkout(original,item)
  assert.ok(build,error)
  assert.deepEqual(original,before)
  assert.equal(build.route,item.route)
  if(item.height){
   assert.equal(build.mounts[2],build.mounts[5])
   assert.ok(Math.abs(build.mounts[2]-mm(item.height))<=build.pitch/2+.001)
  }
  const plan=exercisePlan(build,routes(build),item.block)
  assert.equal(plan.stacks.length,2)
  const full=exerciseFrame(build,plan,mm(item.travel))
  assert.equal(full.pull,mm(item.travel))
  assert.deepEqual(full.issues,[])
 }
})
test('replaces missing cable equipment without removing other attachments',()=>{
 const b=defaults('Rogue FM-6 Twin')
 b.mounts={4:mm(20)}
 const {build}=setupWorkout(b,workouts[0])
 assert.deepEqual(Object.keys(build.mounts),['2','3','4','5','6'])
 assert.equal(build.mounts[4],mm(20))
})
test('occupied height uses matching alternative holes',()=>{
 const b=defaults('Rogue FM-6 Twin')
 b.mounts[0]=mm(44)
 const {build}=setupWorkout(b,workouts[0])
 assert.equal(build.mounts[0],mm(44))
 assert.equal(build.mounts[2],build.mounts[5])
 assert.ok(Math.abs(build.mounts[2]-mm(54))<.001)
})
test('rejects unsupported layouts, pin mismatch and insufficient travel without edits',()=>{
 const b=defaults('Rogue FM-6 Twin')
 for(const source of [{...b,posts:4},{...b,pinPitch:mm(3)},{...b,mounts:{3:mm(74)}}]){
  const before=structuredClone(source)
  assert.ok(setupWorkout(source,workouts[0]).error)
  assert.deepEqual(before,source)
 }
})

