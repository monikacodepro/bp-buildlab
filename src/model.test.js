import assert from 'node:assert/strict'
import {defaults,presets,snap,warnings,mm} from './model.js'
for(const name of Object.keys(presets).filter(name=>!presets[name].referenceOnly)){
 const b=defaults(name)
 assert.deepEqual(warnings(b),[])
 assert.equal(b.posts,6)
 for(const i of Object.keys(b.mounts)){
 const y=snap(b,i,b.mounts[i])
 assert.equal(snap(b,i,y),y)
 }
 b.stacks[0].x=b.stacks[1].x
 assert.match(warnings(b).join(),/overlap/)
 b.mounts[4]=b.mounts[5]
 assert.ok(warnings(b).includes('Left mounts overlap.'))
 assert.equal(snap(b,0,-1)>=mm(8),true)
}

import {routes} from './routes.js'
for(const name of Object.keys(presets).filter(name=>!presets[name].referenceOnly)){
 const b=defaults(name)
 assert.equal(routes(b).paths.length,2)
 delete b.mounts[5]
 assert.equal(routes(b).paths.length,1)
 b.route='row'
 const row=routes(b)
 assert.equal(row.paths.filter(p=>p.stack!=null).length,2)
 assert.equal(row.paths.filter(p=>p.k===2).length,name.startsWith('Rogue')?1:0)
 delete b.mounts[6]
 assert.equal(routes(b).paths.length,name.startsWith('Rogue')?0:1)
 b.route='off'
 assert.equal(routes(b).paths.length,0)
}
