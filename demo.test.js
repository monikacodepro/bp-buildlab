import {test} from 'node:test'
import assert from 'node:assert/strict'
import {demoPage,demoServer} from './demo.js'
test('isolated demo serves only the standalone builder',async t=>{
 const page=await demoPage()
 assert.match(page,/CLIENT DEMO/)
 assert.doesNotMatch(page,/<script[^>]*src=|<link |bpToken|\/api\b|\/admin|reviewer|id="library"/)
 const app=demoServer(page)
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
 t.after(()=>app.close())
 const base='http://127.0.0.1:'+app.address().port
 assert.equal((await (await fetch(base)).text()).length,page.length)
 for(const path of ['/admin','/api','/src/main.js','/.data/builds.sqlite','/index.html','/demo-output/cloudflared.exe'])assert.equal((await fetch(base+path)).status,404)
 assert.equal((await fetch(base,{method:'POST'})).status,405)
})
