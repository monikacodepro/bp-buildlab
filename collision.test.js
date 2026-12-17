import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,mm} from './src/model.js'
import {assess} from './src/checks.js'
import {collisions,nearestPosition,positions,closest} from './src/collision.js'

function rack(mounts){
 const b=defaults('Rogue FM-6 Twin')
 b.mounts=Object.fromEntries(Object.entries(mounts).map(([id,y])=>[id,mm(y)]))
 return b
}
test('opposite sides clear, same side collision and snapped correction',()=>{
 const b=rack({1:30,5:30})
 assert.equal(collisions(b).length,0)
 b.mounts[2]=mm(30)
 assert.ok(collisions(b).some(c=>c.ids.includes(2)))
 const y=nearestPosition(b,2,{},[])
 assert.ok(Number.isFinite(y))
 b.mounts[2]=y
 assert.equal(collisions(b).length,0)
})
test('mid-lift interference even with both endpoints clear',()=>{
 const b=rack({0:20,2:40})
 assert.equal(collisions(b).length,0)
 b.travel=mm(40)
 const hits=collisions(b)
 assert.equal(hits[0].state,'VTS lift')
 assert.equal(collisions(rack({0:60,2:40})).length,0)
 const y=nearestPosition(b,0,{},[])
 assert.equal(y,undefined)
})
test('Isolator sweep reaches a higher trolley',()=>{
 const b=rack({4:24,5:42})
 assert.equal(collisions(b).length,0)
 b.swing=90
 assert.match(collisions(b)[0].pair,/Left pulley/)
})
test('plates below floor, partial plate data and pin alignment',()=>{
 const b=rack({0:10})
 Object.assign(b,{hole:25,pin:24,required:b.s,plate:mm(24)})
 assert.equal(assess(b)[0],'Insufficient information')
 b.thickness=mm(2)
 assert.match(assess(b).join(),/floor/)
 b.mounts[0]=mm(30)
 b.pinPitch=mm(3)
 assert.match(assess(b).join(),/Pin spacing/)
 b.pinPitch=mm(4)
 assert.equal(collisions(b).length,0)
})
test('same-speed lift, rotated footprints and rear edge',()=>{
 const b=rack({3:16,6:16})
 assert.deepEqual(collisions(b),[])
 b.stacks[1].x=mm(3)
 assert.ok(collisions(b).length)
 b.stacks[1].angle=90
 assert.deepEqual(collisions(b),[])
 b.stacks[1].z=mm(6)
 assert.match(assess(b).join(),/rear bay/)
})
test('mesh bounds and exact minimum gap',()=>{
 const b=rack({0:44,2:60})
 assert.equal(collisions(b,{gap:mm(6)}).length,0)
 assert.ok(collisions(b,{gap:mm(6)+1}).length)
 const model={id:2,offset:[0,-mm(16),0],size:[50,50,50]}
 assert.match(collisions(b,{},[model])[0].pair,/GLB bounds/)
})


test('one-sided mounts reserve their own upright and VTS reserves both',()=>{
 const b=rack({0:44,2:60,5:60,3:16})
 const pair=positions(b,0)
 assert.equal(pair.holes.length,2)
 assert.match(pair.blocked.get(30),/occupied/)
 assert.equal(closest(pair.available,mm(60)),mm(50))
 assert.equal(closest(pair.available,mm(43.8)),mm(44))
 for(const i of [2,5]){
  const options=positions(b,i)
  assert.equal(options.holes.length,1)
  assert.equal(options.holes[0].id,0)
  assert.equal(closest(options.available,mm(60)),mm(60))
 }
})
test('second pin cannot reuse another mount or extend past the last hole',()=>{
 const b=rack({1:24,2:40})
 b.pinPitch=mm(16)
 assert.match(assess(b).join(),/occupied/)
 const options=positions(b,1)
 assert.match(options.blocked.get(12),/occupied/)
 assert.match(options.blocked.get(28),/occupied/)
 assert.match(options.blocked.get(38),/Upper pin/)
 b.pinPitch=mm(3)
 assert.deepEqual(positions(b,1).available,[])
})
test('movement, pin mismatch and clearance constraints filter guides without changing mounts',()=>{
 const b=rack({0:44,2:60})
 b.travel=mm(12)
 const initial=structuredClone(b)
 assert.ok(Math.abs(closest(positions(b,0).available,mm(44))-mm(38))<.001)
 assert.ok(closest(positions(b,0,{gap:mm(2)}).available,mm(44))<mm(38)-.001)
 assert.deepEqual(b,initial)
 b.pin=26
 b.hole=25
 assert.equal(closest(positions(b,0).available,mm(44)),undefined)
})
test('metric hole pattern uses exact pitch and releases holes after removal',()=>{
 const b=defaults('REP Ares 2.0')
 b.mounts={1:500,2:1000}
 assert.match(positions(b,1).blocked.get(20),/occupied/)
 delete b.mounts[2]
 assert.equal(closest(positions(b,1).available,1012),1000)
})
