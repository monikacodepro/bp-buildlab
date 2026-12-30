import {randomUUID} from 'node:crypto'
import {parts} from './src/model.js'
export const maxBytes=50*1024*1024
function check(ok,message='Access denied'){
 if(!ok)throw Error(message)
}
export function validateGLB(bytes){
 const error='Use a self-contained GLB 2.0 with embedded geometry and textures.'
 check(bytes.length>=32&&bytes.toString('ascii',0,4)==='glTF'&&bytes.readUInt32LE(4)===2&&bytes.readUInt32LE(8)===bytes.length&&bytes.readUInt32LE(16)===0x4e4f534a,error)
 const end=20+bytes.readUInt32LE(12)
 check(end+8<=bytes.length&&bytes.readUInt32LE(end+4)===0x004e4942&&end+8+bytes.readUInt32LE(end)===bytes.length,error)
 const doc=JSON.parse(bytes.toString('utf8',20,end))
 check(doc.asset?.version==='2.0'&&doc.meshes?.length&&doc.scenes?.length&&doc.buffers?.length===1&&!doc.buffers[0].uri&&!(doc.images||[]).some(i=>i.uri),error)
}
export function assets(db){
 db.exec(`CREATE TABLE IF NOT EXISTS models(
 id TEXT PRIMARY KEY,slot INTEGER,filename TEXT,kind TEXT,created TEXT,
 live INTEGER DEFAULT 0,pose TEXT,bytes BLOB);
 CREATE UNIQUE INDEX IF NOT EXISTS active_slot ON models(slot) WHERE live=1;`)
 const info='id,slot,filename,kind,created,live,pose,length(bytes) AS size'
 function list(reviewer){
  const rows=db.prepare('SELECT '+info+' FROM models '+(reviewer?'':'WHERE live=1')+' ORDER BY rowid').all()
  const counts={}
  return rows.map(r=>{
   const key=r.slot+r.kind
   counts[key]=(counts[key]||0)+1
   const pose=JSON.parse(r.pose)
   return reviewer?{...r,pose,version:counts[key]}:{id:r.id,slot:r.slot,pose}
  }).reverse()
 }
 return function handle(review,{action,id,slot,filename,bytes,pose}){
  if(action==='liveModels')return list(false)
  if(action==='modelFile'){
   const row=db.prepare('SELECT bytes FROM models WHERE id=? AND (live=1 OR ?=1)').get(id,+review)
   check(row)
   return Buffer.from(row.bytes)
  }
  check(review)
  if(action==='modelUpload'){
   check(Number.isInteger(slot)&&parts[slot]&&Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=maxBytes,'Invalid attachment or file size.')
   check(typeof filename==='string'&&filename.length<200&&/^[^/\\\x00-\x1f]+\.(glb|step|stp|sldprt|sldasm|obj|fbx|blend|stl|iges|igs)$/i.test(filename),'Unsupported file name or format.')
   const kind=/\.glb$/i.test(filename)?'glb':'source'
   if(kind==='glb')validateGLB(bytes)
   const key=randomUUID()
   db.prepare('INSERT INTO models(id,slot,filename,kind,created,pose,bytes) VALUES(?,?,?,?,?,?,?)').run(key,slot,filename,kind,new Date().toISOString(),JSON.stringify({scale:1,x:0,y:0,z:0,yaw:0}),bytes)
   return {id:key}
  }
  if(action==='modelList')return list(true)
  const row=db.prepare("SELECT slot FROM models WHERE id=? AND kind='glb'").get(id)
  check(row,'Select a web model.')
  if(action==='modelUnpublish')db.prepare('UPDATE models SET live=0 WHERE id=?').run(id)
  else if(action==='modelPublish'){
   check(pose&&['scale','x','y','z','yaw'].every(k=>Number.isFinite(pose[k])&&Math.abs(pose[k])<=5000)&&pose.scale>0&&Math.abs(pose.yaw)<=360,'Invalid placement.')
   db.exec('BEGIN')
   try{
    db.prepare('UPDATE models SET live=0 WHERE slot=?').run(row.slot)
    db.prepare('UPDATE models SET live=1,pose=? WHERE id=?').run(JSON.stringify(pose),id)
    db.exec('COMMIT')
   }catch(e){db.exec('ROLLBACK');throw e}
  }else throw Error('Unknown model action')
  return {}
 }
}
