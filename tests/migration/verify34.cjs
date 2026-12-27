// Run from the project root. --audit checks the production files, two
// isolated startup configurations and route probes without comparing JPEGs.
// The default invocation consumes verify33d --phase34 JSON saved separately.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const {gzipSync}=require('node:zlib')
const read=p=>fs.readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const git=(...args)=>execFileSync('git',['--no-optional-locks',...args],{encoding:'utf8'}).trimEnd()
const ref='migration-docs/PHASE_3_3D_VERIFICATION.json'
const prior=json(ref)
const root=__dirname+'/node_modules/.runtime/results' + (process.env.CAMPUS_PHASE4 ? '/phase4' : '') + '/phase34/'
const html=read('dist/index.html')
const original=read('index.html')
const paths=s=>Array.from(s.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1])
const external=s=>paths(s).filter(p=>p.startsWith('https:'))
assert.deepEqual(external(html),external(original))
assert.doesNotMatch(html,/js\/(?:views|components)\/|\son\w+=|<script(?! src)/i)
const statics=fs.readdirSync('dist',{recursive:true,withFileTypes:true})
  .filter(f=>f.isFile()).map(f=>(f.parentPath+'/'+f.name).slice(5)).sort()
assert.equal(statics.length,63)
const resources=statics.map(file=>{
  assert.match(file,/^(index\.html|assets\/|css\/|firebase-messaging-sw\.js|js\/(?:app\.js|config\.js|services\/|config\/|mock\/mockData\.js|utils\/campusone\.js))/)
  const data=fs.readFileSync('dist/'+file)
  if(file.endsWith('.js'))assert.doesNotMatch(data.toString(),/-----BEGIN (?:RSA )?PRIVATE KEY-----|service_account"\s*,|firebase-admin|LegacyViewHost/)
  return {file,bytes:data.length,gzip:gzipSync(data).length,sha256:sha('dist/'+file)}
})
for(const file of paths(html).filter(f=>!f.startsWith('https:')))assert.ok(statics.includes(file),file)
for(const f of ['firebase-messaging-sw.js','js/config.js','js/mock/mockData.js'])assert.equal(sha(f),sha('dist/'+f))
const services=paths(html).filter(f=>f.startsWith('js/services/'))
assert.deepEqual(services,paths(original).filter(f=>f.startsWith('js/services/')))
assert.equal(new Set(services).size,43)
const scriptOrder=paths(html).filter(f=>f.endsWith('.js'))
assert.equal(scriptOrder.at(-1),'js/app.js')
assert.ok(scriptOrder.indexOf('js/utils/campusone.js')<scriptOrder.indexOf(services[0]))
const boot=(prefix,hostname,query,initial)=>{
  const store=new Map(initial?[['campusone_local_uat_mode','1']]:[])
  let banners=0
  const ctx=vm.createContext({URLSearchParams,location:{hostname,search:query},
    sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)},
    document:{readyState:'complete',createElement:()=>({style:{},setAttribute(){}}),
      getElementById:()=>null,body:{appendChild(){banners++}}}})
  ctx.window=ctx
  for(const path of ['js/config.js','js/config/localUatBootstrap.js','js/config/roleConfig.js'])
    vm.runInContext(read(prefix+path),ctx,{filename:path})
  const roles=[...Object.keys(ctx.ROLE_CONFIG),'ADMIN','unknown',null].map(role=>ctx.getDashboardForRole(role))
  return JSON.stringify([ctx.PAMS_CONFIG,ctx.ROLE_CONFIG,roles,banners,[...store]])
}
let configurations=0
for(const host of ['127.0.0.1','localhost','example.invalid'])for(const mode of ['?uat=0','?uat=1',''])for(const existing of [true,false]){
  assert.equal(boot('',host,mode,existing),boot('dist/',host,mode,existing))
  configurations++
}
const audits={}
const inactive=prior.views.inactiveLegacy.slice().sort()
for(const [role,expected] of Object.entries(prior.roles)){
  const checks={}
  for(const when of ['before','after']){
    // The pre-removal shell only exists in retained evidence.
    const auditRoot=when==='before' && process.env.CAMPUS_PHASE4 ? root.replace('/results/phase4/', '/results/') : root
    const l=json(auditRoot+when+'/'+role+'.json')
    assert.deepEqual(l.routes,expected.routes)
    assert.equal(l.initial.allowed,false)
    assert.equal(l.audit.length,l.routes.length)
    assert.deepEqual(l.initial.scripts.filter(p=>p.startsWith('/js/views/')).map(p=>p.slice(1)).sort(),when==='before'?inactive:[])
    for(const [i,item] of l.audit.entries()){
      assert.equal(item.path,'#/'+l.routes[i])
      assert.equal(item.hosts,1)
      assert.deepEqual(item.calls,[])
    }
    checks[when]={routes:l.audit.length,globals:l.initial.globals,events:l.events}
  }
  const l=json(root+'vite-preview/integrations/'+role+'.json')
  assert.deepEqual(l.routes,expected.routes)
  assert.deepEqual(Object.keys(l.events).filter(e=>!e.includes('net::ERR_ABORTED')),[])
  assert.deepEqual(l.integration.globals,[])
  assert.deepEqual(l.integration.services,[])
  assert.deepEqual(l.integration.identity,Array(5).fill(true))
  assert.equal(l.integration.version,'10.8.1')
  assert.equal(l.integration.storage,'function')
  assert.equal(l.integration.messaging,'function')
  if(role==='ADMIN')assert.ok(l.integration.modal)
  const loaded=l.integration.paths.map(p=>p.slice(1))
  for(const p of loaded)assert.ok(statics.includes(p),p)
  for(const p of paths(html).filter(p=>p.startsWith('js/')||p.startsWith('css/')))assert.equal(loaded.filter(x=>x===p).length,1,p)
  audits[role]={...checks,integration:l.integration}
}
const versions=Object.fromEntries(Object.keys({...json('package.json').dependencies,...json('package.json').devDependencies}).map(name=>[name,json('node_modules/'+name+'/package.json').version]))
const files=git('status','--porcelain=v1','-uall').split('\n').map(l=>({status:l.slice(0,2),path:l.slice(3)}))
for(const f of files)assert.match(f.path,/^(?:src\/(?!services\/|utils\/)|tests\/migration\/|migration-docs\/(?!baseline)|vite\.config\.mts$)/)
const sourceFiles=git('ls-files','--cached','--others','--exclude-standard').split('\n').filter(p=>fs.existsSync(p))
const categorized={}
for(const path of sourceFiles.filter(p=>/\.(?:[mc]?js|html|broken)$/.test(p))){
  const category=path==='firebase-messaging-sw.js'?'service worker':path.startsWith('js_backup')?'archived':
    /^(functions|cloudflare-worker)\//.test(path)?'backend':path.startsWith('tests/')?'tests':
    path==='js/config.js'?'public config':path==='js/mock/mockData.js'?'static catalog':
    path.startsWith('js/')?'inactive in Vite':path==='index.html'?'source entry':path.endsWith('html')?'reference':'tooling or example'
  ;(categorized[category]??=[]).push(path)
}
const dom={}
for(const path of sourceFiles.filter(p=>/^src\/.*\.tsx?$/.test(p))){
  const source=read(path)
  assert.doesNotMatch(source,/@ts-(?:ignore|nocheck)|dangerouslySetInnerHTML|LegacyViewHost|insertAdjacentHTML|document\.write\(/)
  if(!path.startsWith('src/services/'))assert.doesNotMatch(source,/Object.assign\(window|window\.\w+View\s*=|\bonclick=/)
  for(const [i,line] of source.split('\n').entries()){
    for(const hit of line.matchAll(/\b(?:innerHTML|outerHTML|createElement|getElementById|querySelector(?:All)?|addEventListener|removeEventListener|onclick|afterRender|render)\b/g))
      ((dom[path]??={})[hit[0]]??=[]).push(i+1)
  }
}
const served=json(root+'resources.json')
for(const mode of ['dev','preview']){
  assert.deepEqual(Object.keys(served[mode].sizes).sort(),[...statics,'?uat=1#/dashboard'].sort())
  assert.equal(served[mode].excluded.length,12)
}
const audit={served,versions,configurations,resources,external:external(html),audits,categorized,dom,files,previousEvidence:sha(ref)}
if(process.argv.includes('--audit')){console.log(JSON.stringify(audit,null,2));process.exit(0)}
const result=json(process.argv[2])
assert.equal(result.phase,'3.4')
assert.equal(result.images.length,893)
assert.equal(result.routeCount,85)
assert.equal(result.runtimeSummary.legacyCalls,0)
const previous=new Map(prior.images.map(i=>[i.file,i]))
const differences={unchanged:0,nowExact:0,previouslyExact:0,changedBoth:0}
for(const img of result.images){
  const old=previous.get(img.file)
  assert.ok(old)
  img.phase33dPercent=old.percentOver16
  differences[img.sha256===old.sha256?'unchanged':img.identical?'nowExact':old.identical?'previouslyExact':'changedBoth']++
}
result.visual.phase33dComparison=differences
result.phase34=audit
result.files=files
result.previousEvidenceSha256=sha(ref)
for(const {path} of files)if(fs.existsSync(path)&&!path.startsWith('migration-docs/'))result.sources[path]=sha(path)
console.log(JSON.stringify(result,null,2))
