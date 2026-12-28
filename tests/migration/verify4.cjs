// Consolidate independent Phase 4 evidence after verify33d and verify34.
// The historical before-removal audit is retained, never counted as a new run.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const cleanup=!!process.env.CAMPUS_PHASE5B
const history=__dirname+'/node_modules/.runtime/results/phase4/phase34/'
const root=__dirname+'/node_modules/.runtime/results'+require('./results.cjs')+'/phase34/'
const result=path=>read((path.startsWith('before-fix/')?history:root)+path+'.json')
const previous=read('migration-docs/PHASE_3_4_VERIFICATION.json')
const baseline='migration-docs/baseline-post-stabilization/'
const evidence={start:result('start'),browsers:result('engines'),roles:{},sessions:[],checks:[],inventory:{}}
assert.equal(evidence.start.historical,sha('migration-docs/PHASE_3_4_VERIFICATION.json'))
assert.deepEqual(evidence.start.differences,[])
assert.equal(evidence.start.state,'## main...origin/main')
const roles=Object.keys(previous.roles)
const routes=new Set(roles.flatMap(role=>read(baseline+role+'.json').routes))
assert.equal(routes.size,50)
const check=(role,route,name,source)=>evidence.checks.push({role,route,name,source})
for(const engine of ['WebKitGTK','Firefox']){
  const sample=evidence.browsers[engine]
  assert.deepEqual(sample.original,sample.preview)
  assert.equal(Object.keys(sample.preview).length,7)
  assert.ok(Object.values(sample.preview).every(v=>v===true))
  check('Guest','login',engine+' login, required fields, show/hide, pending submit and width','engines')
}
const reopen='reopen/ADMIN'
const initial=result('before-fix/'+reopen).reopen
const original=result('original/'+reopen).reopen
const corrected=result('vite-preview/'+reopen).reopen
assert.deepEqual(original,Array(3).fill({fetches:1,unread:true}))
assert.deepEqual(initial,[original[0],{fetches:2,unread:false},{fetches:3,unread:false}])
assert.deepEqual(corrected,original)
evidence.reopen={initial,original,corrected}
check('ADMIN','notifications','Retain selected tab, single initial fetch across three visits',reopen)
for(const role of roles){
  const pair={}
  for(const mode of ['original','before-fix','vite-preview']){
    const {observe,events,checks,routes,independent:s,endpoints}=result(mode+'/independent/'+role)
    assert.equal(observe,false)
    assert.equal(checks.uat,true)
    assert.equal(checks.signedIn,role)
    assert.deepEqual(routes,read(baseline+role+'.json').routes)
    assert.equal(s.passed.length,role==='ADMIN'?9:8)
    assert.equal(s.cycles.length,6)
    assert.equal(Object.keys(s.decisions).length,51)
    assert.equal(Object.keys(s.layouts).length,8)
    for(const k of Object.keys(endpoints))assert.match(k,/^(52749|8080|9099|8787) /)
    assert.ok(!Object.keys(events).some(e=>/harness|uncaught|blocked|mismatch/.test(e)),role)
    pair[mode]={...s,events,endpoints}
  }
  const last=pair['vite-preview']
  for(const key of ['decisions','layouts','links','staff','results'])
    assert.deepEqual(last[key],pair.original[key],role+' '+key)
  for(const k of ['active','intervals','charts','apps','hosts','library']){
    assert.equal(new Set(last.cycles.map(c=>c[k])).size,1,role+' '+k)
  }
  if(role!=='LIBRARIAN'){
    assert.equal(new Set(last.cycles.map(c=>c.firestoreRequests)).size,1)
    assert.ok(pair['before-fix'].cycles.at(-1).firestoreRequests>pair['before-fix'].cycles[0].firestoreRequests)
  }
  for(const name of last.passed)check(role,'session',name,'independent/'+role)
  evidence.roles[role]=pair
}
assert.deepEqual(result('../suites'),result('suites'))
assert.deepEqual(result('suites'),read(baseline+'suites.json'))
assert.match(fs.readFileSync(root+'utilities.log','utf8'),/^178 utility comparisons passed/)
if(process.argv.includes('--early')){
  console.log('Paired role, engine, lifecycle, permission and regression probes verified')
  process.exit(0)
}
for(const role of ['ADMIN','STUDENT']){
  const from='records/'+role
  const preview=result('vite-preview/'+from)
  const reference=result('original/'+from)
  assert.deepEqual(preview.records,reference.records)
  assert.equal(preview.records.passed.length,role==='ADMIN'?4:9)
  assert.ok(!Object.keys(preview.events).some(k=>/harness|uncaught|blocked|mismatch/.test(k)))
  for(const name of preview.records.passed)check(role,'records',name,from)
  evidence.roles[role].records=preview.records
  evidence.roles[role].recordEvents=preview.events
}
const verified=result('verified')
assert.equal(verified.images.length,893)
// Static discovery backs up the actual DOM sample for each image. A symbol
// match is a lead for review, never proof of functional execution.
const names={
  'AdminManagementView.loadUsers':'load',
  'TimetableView.onDateInputChange':'changeDate'
}
for(const row of [...verified.modules,...verified.inventory.originalScripts]){
  const source=require('./reference.cjs').original(row.source,'utf8')
  const text=fs.readFileSync(row.component,'utf8')
  const calls=[...new Set(Array.from(source.matchAll(/on(?:click|change|submit|input|keyup|keydown)="[^"]*?(\w+View\.\w+)\(/gi),m=>m[1]))].sort()
  const handlers=Object.fromEntries(calls.map(k=>[k,names[k]||k.split('.')[1]]))
  for(const name of Object.values(handlers))assert.ok(text.includes(name),name)
  evidence.inventory[row.component]={source:row.source,handlers,
    actions:[...new Set(Array.from(text.matchAll(/data-action="([^"]+)"/g),m=>m[1]))].sort(),
    events:[...new Set(Array.from(text.matchAll(/\b(on[A-Z]\w+)=/g),m=>m[1]))].sort(),
    controls:Object.fromEntries(['button','a','input','select','option','form','textarea','table'].map(tag=>[tag,
      text.split('<'+tag).filter((s,i)=>i && /^[\s>]/.test(s)).length]))}
}
const old=new Map(previous.images.map(img=>[img.file,img]))
const priorFiles=Object.fromEntries(previous.phase34.resources.map(r=>[r.file,r.sha256]))
const hashes=run=>Object.fromEntries(run.phase34.resources.map(r=>[r.file,r.sha256]))
const currentFiles=hashes(cleanup?read('migration-docs/PHASE_4_VERIFICATION.json'):verified)
if(cleanup){
  const actual=hashes(verified)
  assert.deepEqual(Object.keys(actual),Object.keys(currentFiles))
  evidence.cleanupChanges=Object.keys(actual).filter(f=>actual[f]!==currentFiles[f])
  assert.deepEqual(evidence.cleanupChanges,['index.html','js/config.js','js/mock/mockData.js'])
  assert.equal(evidence.start.head,require('./reference.cjs').revision)
}
assert.deepEqual(Object.keys(currentFiles),Object.keys(priorFiles))
evidence.resourceChanges=Object.keys(currentFiles).filter(f=>currentFiles[f]!==priorFiles[f])
assert.deepEqual(evidence.resourceChanges,['js/app.js'])
const directory=new Map()
for(const role of roles){
  for(const [suffix,folder] of [['','post'],['-details','post'],['','checks'],['','stabilize'],['','erp/visual']]){
    const source='vite-preview/'+folder+'/'+role+suffix
    if(!fs.existsSync(root+source+'.json'))continue
    const log=result(source)
    for(const visit of log.visits)for(const image of visit.images){
      const key=role.toLowerCase()+'/'+image.file
      directory.set(key,{source,route:visit.route,geometry:log.geometry[image.file],sha256:image.sha256})
    }
  }
}
for(const img of verified.images){
  const meta=directory.get(img.file)
  assert.ok(meta && meta.geometry,img.file)
  assert.equal(meta.sha256,img.sha256)
  img.source=meta.source
  img.route=meta.route
  img.geometry=meta.geometry
  img.referenceHash=sha(baseline+img.file)
  img.phase34SameHash=img.sha256===old.get(img.file).sha256
  if(!img.identical)assert.ok(img.pixels)
}
for(const file of fs.readdirSync(root,{recursive:true}).filter(f=>/browser(-details)?\.json$/.test(f))){
  const b=read(root+file)
  assert.equal(b.project,'demo-campusone')
  assert.equal(b.worker,'loopback')
  assert.equal(b.serviceWorkers,'blocked')
  evidence.sessions.push({file,browser:b.browser,assets:Object.keys(b.assets).length})
}
evidence.catalogPolicy=result('vite-preview/erp/library/LIBRARIAN').policy
evidence.suites=result('suites')
evidence.runs=fs.readFileSync(root+'runs.log','utf8').trim().split('\n')
evidence.historicalOnly=['phase34.audits.*.before']
verified.phase=cleanup?'5B':'4'
verified.git={branch:'main',head:evidence.start.head}
verified.independent=evidence
verified.previousEvidenceSha256=evidence.start.historical
fs.writeFileSync(root+'consolidated.json',JSON.stringify(verified,null,2)+'\n')
console.log('Phase 4 assertions passed',evidence.checks.length,'new cases')
