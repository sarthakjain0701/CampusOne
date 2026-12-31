// Only fetch local build files. No page scripts are executed by this check.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const toPosix=p=>p.replaceAll('\\','/')
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  .map(f=>toPosix(f.parentPath+'/'+f.name).replace(/^dist\//,'')).sort()
const viteBin=resolve('node_modules/vite/bin/vite.js')
const runs={}
for(const mode of ['dev','preview']){
  const port=mode==='dev'?52761:52762
  const base='http://127.0.0.1:'+port+'/'
  const server=spawn(process.execPath,[viteBin,mode,'--host','127.0.0.1','--strictPort','--port',String(port),...(mode==='dev'?['--bypass-lock']:[])],
    {stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',env:{...process.env,NO_COLOR:'1'}})
  let log=''
  for(const stream of [server.stdout,server.stderr])stream.on('data',data=>log+=data)
  const exit=once(server,'exit')
  try{
    for(let i=0;!log.replace(/\x1b\[[0-9;]*m/g,'').includes('127.0.0.1:'+port);i++){
      assert.ok(server.exitCode===null && i<300,log)
      await delay(100)
    }
    const sizes={}
    for(const file of [...files,'?uat=1#/dashboard']){
      const response=await fetch(base+file,{redirect:'error'})
      assert.equal(response.status,200,file)
      const bytes=Buffer.from(await response.arrayBuffer())
      sizes[file]=bytes.length
      if(mode==='dev' && ['js/app.js','js/utils/campusone.js'].includes(file)){
        assert.ok(bytes.length>1000)
      }else assert.ok(bytes.equals(readFileSync('dist/'+(file.startsWith('?')?'index.html':file))),file)
    }
    const excluded=['CampusOne_Mobile_UI_reference.html','js/services/studentDataSeeder.js','js/views/quizView.js',
      'js/components/logoComponent.js','js_backup_syntax_fix/app.js','migration-docs/SESSION_HANDOFF.md',
      'tests/migration/browser.cjs','functions/index.js','firestore.rules','src/main.tsx','package.json','.env']
    for(const path of excluded)assert.equal((await fetch(base+path,{method:'HEAD',redirect:'error'})).status,404,path)
    runs[mode]={sizes,excluded}
  }finally{
    if(server.exitCode===null){
      if(process.platform==='win32')server.kill()
      else process.kill(-server.pid,'SIGTERM')
    }
    await exit
  }
}
console.log(JSON.stringify(runs,null,2))
