import {maxBytes,validateGLB} from './assets.js'
import {randomUUID} from 'node:crypto'
import {listings} from './src/listings.js'
import {valid} from './src/validate.js'
import {checkoutBackupEntries,checkoutMappings,checkoutVariantId,products} from './src/shopify.js'

const presetFields=new Set([
 'name','h','width','front','rear',
 's','postDepth','pitch','posts','hole',
 'mounts','stacks','route','picks','vtsHardware',
 'vtsRearAttachment','vtsDualPortHandle','vtsBearingHandlesPlanned','vtsBearingTube','vtsBearingThreeSetting',
 'vtsSwivelPlanned','vtsDualSmallPorts','vtsAllBarUpperSetup','vtsHighLowFrontBlocked','vtsLaunchSwingBlocked',
 'vtsLiftAssistNeedsTop','vtsHexportMount','vtsLiftAssist','vtsHighLowUpright','vtsLaunchPadPlanned',
 'vtsLaunchSafetyPins','vtsLaunchHooks','vtsAllBar','vtsFeatherBarPlanned','vtsPerchPinClearance',
 'vtsHandlesLatched','vtsHornPortsAvailable','vtsPerchRearAccess','vtsLowerAccess','vtsAbsorberSpringUp',
 'vtsAresTravelCrosses','vtsHandlesOnePerTrolley','vtsAbsorbersSeated','vtsPerchLocked','vtsPerchBelow',
 'vtsAresPlacement','vtsHornLoadBalanced','vtsHitchPinSize','vtsThroughHole','vtsFrontHole',
 'vtsTopAccess','vtsHookTips','vtsAsymmetricTilt','vtsBar',
])

export function catalogStore(db){
 db.exec(`CREATE TABLE IF NOT EXISTS catalog(kind TEXT, name TEXT, data TEXT, PRIMARY KEY(kind,name));
 CREATE TABLE IF NOT EXISTS checkout_history(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, previous TEXT NOT NULL, current TEXT NOT NULL,
  action TEXT NOT NULL, reviewer TEXT NOT NULL, created TEXT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS preset_thumbnails(
  kind TEXT NOT NULL DEFAULT 'presets' CHECK(kind='presets'), name TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE, image BLOB NOT NULL,
  FOREIGN KEY(kind,name) REFERENCES catalog(kind,name) ON UPDATE CASCADE ON DELETE CASCADE
 );
 CREATE TABLE IF NOT EXISTS preset_models(
  kind TEXT NOT NULL DEFAULT 'presets' CHECK(kind='presets'), name TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE, filename TEXT NOT NULL, bytes BLOB NOT NULL,
  FOREIGN KEY(kind,name) REFERENCES catalog(kind,name) ON UPDATE CASCADE ON DELETE CASCADE
 );
 CREATE TABLE IF NOT EXISTS preset_model_alignment(
  id TEXT PRIMARY KEY REFERENCES preset_models(id) ON DELETE CASCADE,
  yaw REAL NOT NULL, x REAL NOT NULL, z REAL NOT NULL
 );`)
 const all=db.prepare('SELECT catalog.*,preset_thumbnails.id AS thumbnail,preset_models.id AS modelId,preset_models.filename AS modelFilename,alignment.yaw,alignment.x,alignment.z FROM catalog LEFT JOIN preset_thumbnails USING(kind,name) LEFT JOIN preset_models USING(kind,name) LEFT JOIN preset_model_alignment AS alignment ON alignment.id=preset_models.id ORDER BY catalog.name')
 const put=db.prepare('INSERT INTO catalog VALUES(?,?,?) ON CONFLICT(kind,name) DO UPDATE SET data=excluded.data')
 const remove=db.prepare('DELETE FROM catalog WHERE kind=? AND name=?')
 const putThumbnail=db.prepare(`INSERT INTO preset_thumbnails(name,id,image)
 SELECT name,?,? FROM catalog WHERE kind='presets' AND name=?
 ON CONFLICT(name) DO UPDATE SET id=excluded.id,image=excluded.image`)
 const removeThumbnail=db.prepare('DELETE FROM preset_thumbnails WHERE name=?')
 const putPresetModel=db.prepare(`INSERT OR REPLACE INTO preset_models(name,id,filename,bytes)
 SELECT name,?,?,? FROM catalog WHERE kind='presets' AND name=?`)
 const alignPresetModel=db.prepare(`INSERT INTO preset_model_alignment(id,yaw,x,z)
 SELECT id,?,?,? FROM preset_models WHERE name=? AND id=?
 ON CONFLICT(id) DO UPDATE SET yaw=excluded.yaw,x=excluded.x,z=excluded.z`)
 const removePresetModel=db.prepare('DELETE FROM preset_models WHERE name=?')
 const getPresetModel=db.prepare('SELECT bytes FROM preset_models WHERE id=?')
 const getThumbnail=db.prepare('SELECT image FROM preset_thumbnails WHERE id=?')
 const createPreset=db.prepare("INSERT INTO catalog VALUES('presets',?,?) ON CONFLICT(kind,name) DO NOTHING")
 const replacePreset=db.prepare("UPDATE catalog SET data=? WHERE kind='presets' AND name=? AND data=?")
 const renamePreset=db.prepare(`UPDATE catalog SET name=? WHERE kind='presets' AND name=?
 AND NOT EXISTS(SELECT 1 FROM catalog WHERE kind='presets' AND name=?)`)
 const logCheckout=db.prepare('INSERT INTO checkout_history(name,previous,current,action,reviewer,created) VALUES(?,?,?,?,?,?)')
 const recentCheckout=db.prepare('SELECT id,name,previous,current,action,reviewer,created FROM checkout_history ORDER BY id DESC LIMIT 20')
 const latestCheckout=db.prepare('SELECT id,previous,current FROM checkout_history WHERE name=? ORDER BY id DESC LIMIT 1')
 function read(){
  const result={listings:[],presets:[],variants:[],checkout:[],rules:{gap:0,clearance:0}}
  for(const {kind,name,data,thumbnail,modelId,modelFilename,yaw,x,z} of all.all()){
   const value=JSON.parse(data)
   if(kind==='rules')result.rules=value
   else result[kind].push({name,value,...(thumbnail?{thumbnail}:{}),...(modelId?{rackModel:{id:modelId,filename:modelFilename,...(yaw===null?{}:{alignment:{yaw,x,z}})}}:{})})
  }
  return result
 }
 function presetModelFile(id){
  const model=typeof id==='string'&&getPresetModel.get(id)
  if(!model)throw Error('Rack model unavailable. Refresh the builder.')
  return Buffer.from(model.bytes)
 }
 function uploadPresetModel({name,filename,bytes}){
  if(typeof name!=='string'||typeof filename!=='string'||filename.length>=200||
   !/^[^/\\\x00-\x1f]+\.glb$/i.test(filename)||!Buffer.isBuffer(bytes)||bytes.length>maxBytes)
   throw Error('Choose a .glb rack model up to 50 MB.')
  validateGLB(bytes)
  const id=randomUUID()
  if(!putPresetModel.run(id,filename,bytes,name).changes)throw Error('This rack preset no longer exists.')
  return {id}
 }
 function assertCheckoutIdAvailable(name,id,overrides){
  const conflict=checkoutMappings.find(item=>item.name!==name&&(
   item.id===id||overrides.some(entry=>entry.name===item.name&&entry.value.id===id)
  ))
  if(conflict)throw Error('This Shopify variant ID belongs to '+conflict.label+'. Use a different ID for this mapping.')
 }
 function importCheckout(backup,expected,reviewer){
  const entries=checkoutBackupEntries(backup)
  db.exec('BEGIN IMMEDIATE')
  try{
   const overrides=read().checkout
   const finalOverrides=overrides.filter(item=>!entries.some(entry=>entry.name===item.name))
   for(const {name,id} of entries)finalOverrides.push({name,value:{id}})
   const created=new Date().toISOString()
   for(const {name,id} of entries){
    const previous=checkoutVariantId(name,overrides)
    if(expected?.[name]!==previous)throw Error('A checkout mapping changed. Refresh Products and preview the backup again.')
    if(id===previous)continue
    assertCheckoutIdAvailable(name,id,finalOverrides)
    if(id===checkoutVariantId(name))remove.run('checkout',name)
    else put.run('checkout',name,JSON.stringify({id}))
    logCheckout.run(name,previous,id,'import',reviewer,created)
   }
   db.exec('COMMIT')
  }catch(error){
   db.exec('ROLLBACK')
   throw error
  }
  return read()
 }
 function update({kind,name,value,build,removeEntry,undoId,expectedCheckoutId,renameTo,expectedPreset,thumbnail,removeRackModel,createOnly,rackAlignment},reviewer){
  const requireValue=ok=>{if(!ok)throw Error('Invalid catalog settings')}
  requireValue(['rules','presets','variants','listings','checkout'].includes(kind))
  if(rackAlignment!==undefined){
   requireValue(kind==='presets'&&typeof name==='string'&&rackAlignment&&typeof rackAlignment.id==='string')
   const {id,yaw,x,z}=rackAlignment
   if(![yaw,x,z].every(Number.isFinite)||Math.abs(yaw)>180||Math.abs(x)>48||Math.abs(z)>48)
    throw Error('Use rotation from -180 to 180 degrees and offsets from -48 to 48 inches.')
   if(!alignPresetModel.run(yaw,x,z,name,id).changes)
    throw Error('The rack model changed. Refresh Rack presets and try again.')
   return read()
  }
  if(removeRackModel){
   requireValue(kind==='presets'&&typeof name==='string')
   removePresetModel.run(name)
   return read()
  }
  if(thumbnail!==undefined){
   requireValue(kind==='presets'&&typeof name==='string')
   if(thumbnail===null)removeThumbnail.run(name)
   else{
    if(typeof thumbnail!=='string'||thumbnail.length>30000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(thumbnail)))
     throw Error('Choose a supported rack thumbnail.')
    const image=Buffer.from(thumbnail,'base64')
    if(image.length<5||image[0]!==255||image[1]!==216||image[2]!==255||image.at(-2)!==255||image.at(-1)!==217)
     throw Error('Choose a valid JPEG rack thumbnail.')
    if(!putThumbnail.run(randomUUID(),image,name).changes)throw Error('This rack preset no longer exists.')
   }
   return read()
  }
  if(renameTo!==undefined){
   requireValue(kind==='presets'&&!removeEntry&&typeof name==='string'&&typeof renameTo==='string'&&renameTo.length<=60&&renameTo.trim())
   const target=renameTo.trim()
   if(target===name)return read()
   if(!renamePreset.run(target,name,target).changes)
    throw Error('The original preset is missing or the new name is already in use. Refresh Rack presets and try again.')
   return read()
  }
  if(kind==='checkout'){
   const mapping=checkoutMappings.find(item=>item.name===name)
   const undo=undoId!==undefined
   requireValue(mapping&&(undo?Number.isSafeInteger(undoId)&&undoId>0:removeEntry||
    (typeof value?.id==='string'&&/^[1-9][0-9]{0,19}$/.test(value.id))))
   db.exec('BEGIN IMMEDIATE')
   try{
    const overrides=read().checkout
    const previous=overrides.find(item=>item.name===name)?.value.id??mapping.id
    if(expectedCheckoutId!==undefined&&expectedCheckoutId!==previous)
     throw Error('This checkout mapping changed in another tab. Refresh Products and try again.')
    const latest=undo?latestCheckout.get(name):null
    if(undo&&(latest?.id!==undoId||latest.current!==previous))
     throw Error('This mapping changed since you opened its history. Load recent changes and try again.')
    const reset=undo?latest.previous===mapping.id:removeEntry
    const current=undo?latest.previous:reset?mapping.id:value.id
    if(reset){
     remove.run(kind,name)
    }else if(current!==previous){
     assertCheckoutIdAvailable(name,current,overrides)
     put.run(kind,name,JSON.stringify({id:current}))
    }
    if(current!==previous)logCheckout.run(name,previous,current,undo?'undo':reset?'restore':'save',reviewer,new Date().toISOString())
    db.exec('COMMIT')
   }catch(error){
    db.exec('ROLLBACK')
    throw error
   }
  }else if(removeEntry){
   requireValue(kind!=='rules'&&typeof name==='string')
   remove.run(kind,name)
  }else if(kind==='listings'){
   requireValue(listings.some(p=>p.id===name)&&value&&typeof value.sku==='string'&&value.sku.length<=80&&Number.isSafeInteger(value.cents)&&value.cents>=0&&value.cents<=100000000&&typeof value.hidden==='boolean')
   put.run(kind,name,JSON.stringify({sku:value.sku.trim(),cents:value.cents,hidden:value.hidden}))
  }else if(kind==='rules'){
   const {gap,clearance}=value
   requireValue([gap,clearance].every(Number.isFinite)&&gap>=0&&gap<=300&&clearance>=0&&clearance<=20)
   put.run(kind,'default',JSON.stringify({gap,clearance}))
  }else if(kind==='presets'){
   requireValue(typeof name==='string'&&name.trim()&&name.length<=60)
   if(!valid(build))throw Error('The rack dimensions or mounting positions are outside the supported range.')
   const snapshot=Object.fromEntries(Object.entries(build).filter(([key])=>presetFields.has(key)))
   const serialized=JSON.stringify(snapshot)
   if(createOnly===true){
    if(!createPreset.run(name.trim(),serialized).changes)throw Error('A preset with this name already exists. Choose a different name.')
   }else if(expectedPreset===undefined)put.run(kind,name.trim(),serialized)
   else if(!replacePreset.run(serialized,name.trim(),JSON.stringify(expectedPreset)).changes)
    throw Error('This preset changed since you opened it. Refresh Rack presets and try again.')
  }else{
   requireValue(typeof name==='string'&&(all.all().some(r=>r.kind===kind&&r.name===name)||(valid(build)&&products(build).some(p=>p.key===name))))
   requireValue(typeof value.id==='string'&&/^[1-9][0-9]{0,19}$/.test(value.id)&&typeof value.available==='boolean')
   put.run(kind,name,JSON.stringify({id:value.id,available:value.available}))
  }
  return read()
 }
 return {read,update,importCheckout,presetModelFile,uploadPresetModel,presetThumbnail:id=>getThumbnail.get(id)?.image,checkoutHistory:()=>recentCheckout.all()}
}
