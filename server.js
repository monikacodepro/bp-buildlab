import {findShopifyVariants} from './shopify-catalog.js'
import {assets} from './assets.js'
import {catalogStore} from './catalog.js'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,scryptSync,timingSafeEqual} from 'node:crypto'
import {valid} from './src/validate.js'
export function service(file){
 const db=new DatabaseSync(file)
 db.exec(`CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash BLOB);
 CREATE TABLE IF NOT EXISTS builds(id TEXT PRIMARY KEY,owner TEXT,title TEXT,data TEXT,state TEXT,note TEXT,reply TEXT,created TEXT,parent TEXT);`)
 const models=assets(db)
 const catalog=catalogStore(db)
 const sessions=new Map()
 const get=(q,...params)=>db.prepare(q).get(...params)
 const run=(q,...params)=>db.prepare(q).run(...params)
 function check(ok,msg='Access denied'){if(!ok)throw Error(msg)}
 function api(token,request){
  const {action,user:inputUser,password,id,title,build,note,parent}=request
  let user=inputUser
  if(action==='register'||action==='login'){
   check(typeof user==='string'&&/^[a-z0-9_-]{3,32}$/i.test(user)&&typeof password==='string'&&password.length>=8&&password.length<=128,'Use 3–32 letters, digits, _ or - and an 8–128 character password.')
   user=user.toLowerCase()
   const existing=get('SELECT * FROM users WHERE name=?',user)
   const salt=existing?.salt??randomUUID(),hash=scryptSync(password,salt,32)
   if(action==='register'){
    check(!existing,'Name taken')
    run('INSERT INTO users VALUES(?,?,?)',user,salt,hash)
   }else check(existing&&timingSafeEqual(existing.hash,hash),'Invalid login')
   token=randomUUID()
   sessions.set(token,user)
   return {token}
  }
  if(action==='logout'){sessions.delete(token);return {}}
  const who=sessions.get(token)??'',review=!!who&&get('SELECT name FROM users ORDER BY rowid LIMIT 1').name===who
  if(action==='liveModels'||action?.startsWith('model'))return models(review,request)
  if(action==='shopifyVariants'){check(review);return findShopifyVariants(request)}
  if(action==='catalog')return catalog.read()
  if(action==='configure'){check(review);return catalog.update(request)}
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
 return {api,close:()=>db.close()}
}


