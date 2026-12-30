import {existsSync,readFileSync} from 'node:fs'
import {randomUUID,scryptSync} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'

try {
 const hosted=process.argv[2]==='--hosted'
 if(process.argv.length>(hosted?3:2))throw Error('Expected only the optional --hosted flag.')
 const input=readFileSync(0,'utf8')
 const password=hosted?input:Buffer.from(input.trim(),'base64').toString('utf8')
 if(password.length<8||password.length>128)throw Error('Use 8-128 characters.')
 const path=hosted?'.data/hosted.sqlite':'.data/builds.sqlite'
 if(!existsSync(path))throw Error('BuildLab database not found. Run this from the application root after first startup.')
 const db=new DatabaseSync(path)
 try {
  db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE')
  try {
   const reviewer=db.prepare('SELECT name FROM users ORDER BY rowid LIMIT 1').get()
   if(!reviewer)throw Error('No reviewer account exists.')
   const salt=randomUUID()
   const hash=scryptSync(password,salt,32)
   db.prepare('UPDATE users SET salt=?, hash=? WHERE name=?').run(salt,hash,reviewer.name)
   if(hosted)db.prepare('DELETE FROM sessions WHERE user=?').run(reviewer.name)
   db.exec('COMMIT')
   console.log(hosted
    ?'Reviewer password reset. Existing reviewer sessions were signed out.'
    :'Password reset for '+reviewer.name+'. Restart BuildLab to end existing sessions, then sign in.')
  } catch(error) {
   db.exec('ROLLBACK')
   throw error
  }
 } finally {
  db.close()
 }
} catch(error) {
 console.error(error.message)
 process.exitCode=1
}
