import {warnings,parts,radii,mm} from './model.js'
export function assess(b,rules={}){
 const issues=warnings(b),missing=[],m=b.mounts
 const gap=Math.max(b.gap??0,rules.gap??0)
 if(!Object.keys(m).length)return ['Insufficient information','Select an attachment.']
 if(b.posts!==6&&(3 in m||6 in m))return ['Unsupported configuration','Stack placement requires the six-post preview.']
 if(!b.hole||!b.pin||!b.required)missing.push('Enter hole, pin and required post dimensions.')
 if(b.pin&&b.hole&&b.pin>b.hole)issues.push('Pin exceeds hole diameter.')
 else if(b.pin&&b.hole&&b.hole-b.pin+.0001<(rules.clearance??0))issues.push('Hole minus pin diameter below configured minimum.')
 if(b.required&&Math.abs(b.required-b.s)>.001)issues.push('Post size differs from target.')
 for(const ids of [[0,4,5],[0,1,2]])for(const i of ids)for(const j of ids){
 if(i>=j||!(i in m&&j in m))continue
 const distance=Math.abs(m[i]-m[j])-radii[i]-radii[j]
 if(distance>=0&&distance+.001<gap)issues.push(parts[i]+' / '+parts[j]+' below requested gap.')
 }
 if(b.travel){
 for(const i of [0,3,6]){
 if(!(i in m))continue
 const end=m[i]+b.travel+radii[i]
 if(end+gap>b.h-b.s+.001)issues.push(parts[i]+' lift exceeds top clearance.')
 if(i===0)for(const j of [1,2,4,5]){
 if(m[j]>m[i]&&m[j]-radii[j]<end+gap-.001)issues.push('VTS lift reaches '+parts[j]+'.')
 }
 }
 }
 if(issues.length)return ['Interference',...issues,...missing]
 if(missing.length)return ['Insufficient information',...missing]
 return ['Dimensional fit within modeled scope','Entered dimensions and sampled mount envelopes only.']
}
export function lines(b){
 const counts=new Map()
 function add(label){counts.set(label,(counts.get(label)||0)+1)}
 add(b.name+' · '+b.posts+' posts · '+b.h+' mm')
 for(const i of Object.keys(b.mounts)){
 const id=Number(i)
 add([3,6].includes(id)?'Stack '+b.stacks[id===3?1:0].load+' lb':parts[i].replace(/^(Left|Right) /,''))
 }
 return [...counts].map(([name,quantity])=>({name,quantity}))
}

