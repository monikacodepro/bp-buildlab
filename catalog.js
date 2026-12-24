import {listings} from './src/listings.js'
import {valid} from './src/validate.js'
import {checkoutMappings,products} from './src/shopify.js'

export function catalogStore(db){
 db.exec('CREATE TABLE IF NOT EXISTS catalog(kind TEXT, name TEXT, data TEXT, PRIMARY KEY(kind,name))')
 const all=db.prepare('SELECT * FROM catalog ORDER BY name')
 const put=db.prepare('INSERT OR REPLACE INTO catalog VALUES(?,?,?)')
 const remove=db.prepare('DELETE FROM catalog WHERE kind=? AND name=?')
 function read(){
  const result={listings:[],presets:[],variants:[],checkout:[],rules:{gap:0,clearance:0}}
  for(const {kind,name,data} of all.all()){
   const value=JSON.parse(data)
   if(kind==='rules')result.rules=value
   else result[kind].push({name,value})
  }
  return result
 }
 function update({kind,name,value,build,removeEntry}){
  const requireValue=ok=>{if(!ok)throw Error('Invalid catalog settings')}
  requireValue(['rules','presets','variants','listings','checkout'].includes(kind))
  if(removeEntry){
   requireValue(kind!=='rules'&&typeof name==='string')
   remove.run(kind,name)
   return read()
  }
  if(kind==='checkout'){
   requireValue(checkoutMappings.some(item=>item.name===name)&&
    typeof value?.id==='string'&&/^[1-9][0-9]{0,19}$/.test(value.id))
   put.run(kind,name,JSON.stringify({id:value.id}))
  }else if(kind==='listings'){
   requireValue(listings.some(p=>p.id===name)&&value&&typeof value.sku==='string'&&value.sku.length<=80&&Number.isSafeInteger(value.cents)&&value.cents>=0&&value.cents<=100000000&&typeof value.hidden==='boolean')
   put.run(kind,name,JSON.stringify({sku:value.sku.trim(),cents:value.cents,hidden:value.hidden}))
  }else if(kind==='rules'){
   const {gap,clearance}=value
   requireValue([gap,clearance].every(Number.isFinite)&&gap>=0&&gap<=300&&clearance>=0&&clearance<=20)
   put.run(kind,'default',JSON.stringify({gap,clearance}))
  }else if(kind==='presets'){
   requireValue(typeof name==='string'&&name.trim()&&name.length<=60&&valid(build))
   const snapshot=Object.fromEntries(Object.entries(build).filter(([key])=>['name','h','width','front','rear','s','pitch','posts','mounts','stacks','route','picks'].includes(key)))
   put.run(kind,name.trim(),JSON.stringify(snapshot))
  }else{
   requireValue(typeof name==='string'&&(all.all().some(r=>r.kind===kind&&r.name===name)||(valid(build)&&products(build).some(p=>p.key===name))))
   requireValue(typeof value.id==='string'&&/^[1-9][0-9]{0,19}$/.test(value.id)&&typeof value.available==='boolean')
   put.run(kind,name,JSON.stringify({id:value.id,available:value.available}))
  }
  return read()
 }
 return {read,update}
}
