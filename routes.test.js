import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,mm} from './src/model.js'
import {routes,cableReport,motionCheck} from './src/routes.js'
import {valid} from './src/validate.js'
const rack=()=>defaults('Rogue FM-6 Twin')
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001)

test('front runs follow each stack and its corresponding trolley',()=>{
 const b=rack(),initial=routes(b)
 assert.deepEqual(initial.warnings,[])
 assert.deepEqual(initial.paths.map(p=>[p.stack,p.trolley]),[[6,5],[3,2]])
 const expected=mm(63)+Math.hypot(mm(12),mm(51.5))+mm(28.5+6)
 near(initial.total,2*expected)
 b.mounts[5]-=mm(8)
 b.mounts[3]+=mm(4)
 const next=routes(b)
 near(next.paths[0].length,initial.paths[0].length+mm(8))
 near(next.paths[1].length,initial.paths[1].length-mm(4))
})
test('shared center section counted once, independent outputs on REP',()=>{
 for(const route of ['lat','row']){
  const r=routes({...rack(),route})
  assert.equal(r.paths.length,3)
  assert.deepEqual(r.warnings,[])
  near(r.total-r.paths[0].length-r.paths[1].length,mm(route==='lat'?9:86))
  const other=routes({...defaults('REP Ares 2.0'),route})
  assert.equal(other.paths.length,2)
  assert.deepEqual(other.warnings,[])
 }
})
test('disconnected and disabled modes do not invent runs',()=>{
 const b=rack()
 delete b.mounts[5]
 assert.equal(routes(b).paths.length,1)
 assert.match(routes(b).notes.join(),/Left pulley/)
 b.route='lat'
 delete b.mounts[3]
 assert.equal(routes(b).total,0)
 assert.equal(routes({...b,route:'off'}).notes.length,0)
 assert.equal(routes({...b,posts:4}).paths.length,0)
})
test('isolator and cable crossings identify affected segments',()=>{
 const b=rack()
 b.mounts[4]=mm(72)
 const r=routes(b)
 assert.match(r.warnings.join(),/Left isolator lever/)
 assert.ok(r.paths[0].segments.some(s=>s.issues.length))
 assert.ok(r.paths[1].segments.every(s=>!s.issues.length))
 b.stacks.reverse()
 assert.match(routes(b).warnings.join(),/Right trolley cable/)
})
test('motion samples detect a lift crossing the trolley line',()=>{
 const b=rack()
 b.mounts[0]=mm(44)
 b.travel=mm(30)
 b.gap=mm(.5)
 assert.deepEqual(routes(b).warnings,[])
 const motion=motionCheck(b)
 assert.ok(motion.some(hit=>hit.issue.includes('VTS')&&hit.percent>0))
 assert.equal(cableReport(routes(b),motion).motion.length,motion.length)
 near(b.mounts[0],mm(44))
})
test('cable diameter and minimum gap affect obstacle checks',()=>{
 const b=rack()
 b.mounts[0]=mm(72)
 assert.deepEqual(routes(b).warnings,[])
 b.cableDiameter=25.4
 assert.ok(routes(b).warnings.length)
 assert.ok(valid(b))
 b.cableDiameter=26
 assert.ok(!valid(b))
 b.cableDiameter=6
 assert.ok(routes(b,[],0,{gap:12}).warnings.length)
})

