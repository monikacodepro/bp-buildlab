import {existsSync,readFileSync} from 'node:fs'
import {randomUUID,scryptSync} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'

try {
 const password=Buffer.from(readFileSync(0,'utf8').trim(),'base64').toString('utf8')
 if(password.length<8||password.length>128)throw Error('Use 8–128 characters.')
 const path='.data/builds.sqlite'
 if(!existsSync(path))throw Error('The local BuildLab database does not exist yet.')
 const db=new DatabaseSync(path)
 try {
  const reviewer=db.prepare('SELECT name FROM users ORDER BY rowid LIMIT 1').get()
  if(!reviewer)throw Error('No local reviewer account exists. Register one in BuildLab Admin.')
  const salt=randomUUID()
  const hash=scryptSync(password,salt,32)
  db.prepare('UPDATE users SET salt=?, hash=? WHERE name=?').run(salt,hash,reviewer.name)
  console.log('Password reset for '+reviewer.name+'. Restart BuildLab to end existing sessions, then sign in.')
 } finally {
  db.close()
 }
} catch(error) {
 console.error(error.message)
 process.exitCode=1
}
