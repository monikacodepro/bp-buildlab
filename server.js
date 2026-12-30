import {checkShopifyConnection,findShopifyVariants} from './shopify-catalog.js'
import {assets} from './assets.js'
import {catalogStore} from './catalog.js'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,scryptSync,timingSafeEqual} from 'node:crypto'
import {valid} from './src/validate.js'
export function service(file,{hosted=false}={}){
 const db=new DatabaseSync(file)
 db.exec(`CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash BLOB);
 CREATE TABLE IF NOT EXISTS builds(id TEXT PRIMARY KEY,owner TEXT,title TEXT,data TEXT,state TEXT,note TEXT,reply TEXT,created TEXT,parent TEXT);`)
 if(hosted)db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user TEXT,expires INTEGER);')
 const models=assets(db)
 const catalog=catalogStore(db)
 const sessions=new Map()
 const get=(q,...params)=>db.prepare(q).get(...params)
 const run=(q,...params)=>db.prepare(q).run(...params)
 function check(ok,msg='Access denied'){if(!ok)throw Error(msg)}
 const validPassword=value=>typeof value==='string'&&value.length>=8&&value.length<=128
 function bootstrapReviewer(user,password){
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!get('SELECT name FROM users LIMIT 1'))api('',{action:'register',user,password},true)
   db.exec('COMMIT')
  }catch(error){db.exec('ROLLBACK');throw error}
 }
 function api(token,request,bootstrap=false){
  const {action,user:inputUser,password,id,title,build,note,parent}=request
  let user=inputUser
  if(action==='register'||action==='login'){
   check(typeof user==='string'&&/^[a-z0-9_-]{3,32}$/i.test(user)&&validPassword(password),'Use 3–32 letters, digits, _ or - and an 8–128 character password.')
   user=user.toLowerCase()
   const existing=get('SELECT * FROM users WHERE name=?',user)
   const salt=existing?.salt??randomUUID(),hash=scryptSync(password,salt,32)
   if(action==='register'){
    check(!hosted||bootstrap||get('SELECT name FROM users LIMIT 1'),'Reviewer setup required')
    check(!existing,'Name taken')
    run('INSERT INTO users VALUES(?,?,?)',user,salt,hash)
   }else check(existing&&timingSafeEqual(existing.hash,hash),'Invalid login')
   token=randomUUID()
   if(hosted){
    run('DELETE FROM sessions WHERE expires<=?',Date.now())
    if(!bootstrap){
     const session=run('INSERT INTO sessions SELECT ?,name,? FROM users WHERE name=? AND salt=?',token,Date.now()+8*60*60*1000,user,salt)
     check(session.changes===1,'Credentials changed. Sign in again.')
    }
   }else sessions.set(token,user)
   return {token}
  }
  if(action==='logout'){
   if(hosted&&token)run('DELETE FROM sessions WHERE token=?',token)
   else sessions.delete(token)
   return {}
  }
  const who=(hosted?(token&&get('SELECT user FROM sessions WHERE token=? AND expires>?',token,Date.now())?.user):sessions.get(token))||'',review=!!who&&get('SELECT name FROM users ORDER BY rowid LIMIT 1').name===who
  if(action==='liveModels'||action?.startsWith('model'))return models(review,request)
  if(action==='shopifyConnection'){check(review);return checkShopifyConnection()}
  if(action==='shopifyVariants'){check(review);return findShopifyVariants(request)}
  if(action==='presetModelFile')return catalog.presetModelFile(id)
  if(action==='presetModelUpload'){check(review);return catalog.uploadPresetModel(request)}
  if(action==='catalog')return catalog.read()
  if(action==='importCheckout'){check(review);return catalog.importCheckout(request.backup,request.expected,who)}
  if(action==='checkoutHistory'){check(review);return catalog.checkoutHistory()}
  if(action==='configure'){check(review);return catalog.update(request,who)}
  if(action==='changeReviewerPassword'){
   check(review)
   const {currentPassword,newPassword}=request
   check(validPassword(currentPassword),'Enter your current password.')
   check(validPassword(newPassword),'Use an 8-128 character new password.')
   check(currentPassword!==newPassword,'Choose a different password.')
   const account=get('SELECT salt,hash FROM users WHERE name=?',who)
   check(timingSafeEqual(account.hash,scryptSync(currentPassword,account.salt,32)),'Current password is incorrect.')
   const salt=randomUUID(),hash=scryptSync(newPassword,salt,32)
   db.exec('BEGIN IMMEDIATE')
   try{
    const updated=run('UPDATE users SET salt=?,hash=? WHERE name=? AND salt=?',salt,hash,who,account.salt)
    check(updated.changes===1,'Credentials changed. Sign in again.')
    if(hosted)run('DELETE FROM sessions WHERE user=?',who)
    db.exec('COMMIT')
   }catch(error){db.exec('ROLLBACK');throw error}
   if(!hosted){
    for(const [session,owner] of sessions)if(owner===who)sessions.delete(session)
   }
   return {}
  }
  const row=id&&get('SELECT * FROM builds WHERE id=?',id)
  const accessible=r=>r&&(r.owner===who||['public','link'].includes(r.state)||(review&&['pending','support'].includes(r.state)))
  if(action==='list'){
   return {who,review,rows:db.prepare("SELECT id,owner,title,state,created,parent,CASE WHEN owner=? OR ? THEN reply ELSE '' END reply,CASE WHEN owner=? OR ? THEN note ELSE '' END note FROM builds WHERE owner=? OR state='public' OR (? AND state IN ('pending','support')) ORDER BY rowid DESC").all(who,+review,who,+review,who,+review)}
  }
  if(action==='open'){check(accessible(row));return {build:JSON.parse(row.data),title:row.title,id}}
  check(who,'Sign in first')
  if(action==='save'){
   check(valid(build)&&typeof title==='string'&&title.trim()&&title.length<=80,'Invalid build or title')
   const version=randomUUID()
   const origin=parent&&get('SELECT * FROM builds WHERE id=?',parent)
   run("INSERT INTO builds VALUES(?,?,?,?,'private','','',?,?)",version,who,title,JSON.stringify(build),new Date().toISOString(),accessible(origin)&&origin.owner===who?parent:null)
   return {id:version}
  }
  check(row)
  if(action==='revise'){
   check(review&&row.state==='support')
   check(valid(build)&&typeof note==='string'&&note.trim()&&note.length<=2000,'Add a review note and valid build')
   const version=randomUUID()
   db.exec('BEGIN')
   try{
    run("INSERT INTO builds VALUES(?,?,?,?,'private','',?,?,?)",version,row.owner,row.title.slice(0,65)+' · revised',JSON.stringify(build),note,new Date().toISOString(),id)
    run("UPDATE builds SET state='private',reply=? WHERE id=?",note,id)
    db.exec('COMMIT')
   }catch(error){db.exec('ROLLBACK');throw error}
   return {id:version}
  }
  if(['pending','link','support','private'].includes(action)){
   check(row.owner===who)
   check(typeof note==='string'&&note.length<=2000,'Note too long')
   if(['pending','support'].includes(action))check(note.trim(),'Add evidence or a support question first')
   run("UPDATE builds SET state=?,note=?,reply='' WHERE id=?",action,note,id)
  }else{
   check(review&&['support','pending'].includes(row.state))
   check(action==='return'||(action==='approve'&&row.state==='pending'))
   check(typeof note==='string'&&note.trim()&&note.length<=2000,'Enter a review response')
   run('UPDATE builds SET state=?,reply=? WHERE id=?',action==='approve'?'public':'private',note,id)
  }
  return {}
 }
 return {api,bootstrapReviewer,presetThumbnail:catalog.presetThumbnail,close:()=>db.close()}
}


