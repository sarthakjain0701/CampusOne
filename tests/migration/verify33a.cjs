// Run after preview post, post details, checks, stabilize and shell plus
// the dev and preview foundation runs. Reads prior evidence without writing it.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {createHash} = require('node:crypto')
const {execFileSync} = require('node:child_process')
const {jpegjs} = require((process.env.PLAYWRIGHT_PATH || process.env.HOME+'/.cache/ms-playwright-go/1.57.0/package')+'/lib/utilsBundle.js')
const ref = 'migration-docs/baseline-post-stabilization'
const final=process.argv.includes('--phase34')
const complete=final || process.argv.includes('--phase33d')
const erp = complete || process.argv.includes('--phase33c')
const shared = process.argv.includes('--phase33b')
const root = __dirname + '/node_modules/.runtime/results' + require('./results.cjs') + '/' + (final?'phase34':complete?'phase33d':erp?'phase33c':shared?'phase33b':'phase33a')
const read = path => JSON.parse(fs.readFileSync(path,'utf8'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const run = (...args) => JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'}))
const coverage = run('tests/migration/verify31.cjs','--services',final?'--phase34':complete?'--phase33d':erp?'--phase33c':shared?'--phase33b':'--phase33a')
const services = run('tests/migration/services32.cjs')
const operations = run('tests/migration/operations32.mjs')
const prior = read('migration-docs/PHASE_3_2_VERIFICATION.json')
const hashes = {}
for(const entry of prior.services.filter(s=>s.source)){
  assert.equal(sha(fs.readFileSync(entry.source)),entry.sourceSha256)
  assert.equal(sha(fs.readFileSync('dist/'+entry.original)),entry.servedSha256)
  hashes[entry.original]=entry.servedSha256
}
const result={
  phase:final?'3.4':complete?'3.3D':erp?'3.3C':shared?'3.3B':'3.3A',reference:ref,project:'demo-campusone',shell:sha(fs.readFileSync('dist/js/app.js')),
  services,operations,regressions:{suites:coverage.suites,checks:coverage.checks,stabilization:coverage.stabilize},
  dashboards:coverage.foundation,foundationComparisons:coverage.images.filter(img=>img.devIdentical!==undefined || img.mode==='dev'),
  roles:{},shellChecks:{},routeCount:0,metadataDifferences:[],images:[],requests:{aborted:0,missingQuizWarnings:0}
}
const compared=new Set()
function compare(a,b,record) {
  if(a.equals(b))return 0
  const x=jpegjs.decode(a,{useTArray:true}),y=jpegjs.decode(b,{useTArray:true})
  assert.equal(x.width,y.width)
  assert.equal(x.height,y.height)
  let n=0
  for(let i=0;i<x.data.length;i+=4){
    if(Math.abs(x.data[i]-y.data[i])>16 || Math.abs(x.data[i+1]-y.data[i+1])>16 ||
       Math.abs(x.data[i+2]-y.data[i+2])>16)n++
  }
  if(process.env.CAMPUS_PHASE4)record.pixels=require('./pixels4.cjs')(x,y,n)
  return Number((n*100/(x.width*x.height)).toFixed(4))
}
for (const name of fs.readdirSync(ref).filter(file=>/^[A-Z].*\.json$/.test(file)).sort()) {
  const previous=read(ref+'/'+name)
  const {role}=previous
  const suffix=name.slice(role.length,-5)
  const runName=['-checks','-stabilize'].includes(suffix)?suffix.slice(1):'post'
  const dir=root+'/vite-preview/'+runName
  const log=read(dir+'/'+(runName==='post'?name:role+'.json'))
  assert.deepEqual(log.typedServices,hashes)
  assert.equal(log.checks.uat,true)
  assert.equal(log.checks.signedIn,role)
  const recaptured=erp && !suffix ? require('./verify33c.cjs').recheck(log,role) : new Set()
  assert.deepEqual(log.unavailable,[])
  assert.ok(!log.widths)
  assert.deepEqual(log.routes,previous.routes)
  if(!suffix) {
    assert.deepEqual(log.checks.logout,[true,true,true])
    assert.deepEqual(log.checks.refresh,[role,'#/'+log.routes.at(-1),true])
    if(role==='STUDENT') assert.deepEqual(log.checks.lmsBack,['dashboard','lms'])
    result.roles[role]={routes:log.routes,checks:log.checks}
    if(complete){
      assert.deepEqual(log.runtimeAudit.map(a=>a.route),log.routes)
      const expected=final?[]:read('migration-docs/PHASE_3_3C_VERIFICATION.json').views.inactiveLegacy.sort()
      const names=expected.map(f=>require('./reference.cjs').original(f,'utf8').match(/^window\.(\w+View)\s*=/m)[1]).sort()
      assert.deepEqual(log.inactiveGlobals,names)
      for(const audit of log.runtimeAudit){
        assert.deepEqual(audit.files,expected)
        assert.equal(audit.react,true)
        assert.equal(audit.hosts,1)
        assert.deepEqual(audit.controllers,names)
        if(final)assert.deepEqual(audit.obsolete,[])
        assert.deepEqual(audit.calls,[])
      }
      result.roles[role].runtimeAudit=log.runtimeAudit
    }
    result.routeCount+=log.routes.length
  } else if (suffix==='-details'){
    for(const id of ['departments','classes','subjects'])assert.equal(log.checks[id+'ReplacementsIn750ms'],0)
  }
  for(const [event,count] of Object.entries(log.events)){
    if(event.includes('net::ERR_ABORTED')) result.requests.aborted+=count
    else if(runName==='stabilize' && role==='STUDENT' && event.includes('warning | Quiz submission unavailable'))result.requests.missingQuizWarnings+=count
    else assert.fail(event)
  }
  assert.deepEqual(log.visits.map(v=>v.name),previous.visits.map(v=>v.name))
  for (const [i,visit] of log.visits.entries()){
    const {images,...meta}=visit
    const {images:before,...old}=previous.visits[i]
    assert.equal(meta.route,old.route)
    assert.equal(meta.workspace,old.workspace)
    assert.ok(!meta.flags.includes('Page Not Found'))
    assert.deepEqual(images.map(v=>v.file),before.map(v=>v.file))
    for(const key of new Set([...Object.keys(meta),...Object.keys(old)])){
      if(JSON.stringify(meta[key])!==JSON.stringify(old[key]))
        result.metadataDifferences.push({role,view:meta.name,key,before:old[key],after:meta[key]})
    }
    for(const [j,img] of images.entries()){
      const file=role.toLowerCase()+'/'+img.file
      assert.ok(!compared.has(file))
      compared.add(file)
      const source=recaptured.has(visit.name)?root+'/vite-preview/erp/visual':dir
      const a=fs.readFileSync(ref+'/'+file),b=fs.readFileSync(source+'/'+file)
      assert.equal(sha(a),before[j].sha256)
      assert.equal(sha(b),img.sha256)
      const record={file,sha256:img.sha256,identical:a.equals(b)}
      record.percentOver16=compare(a,b,record)
      result.images.push(record)
    }
  }
}
assert.equal(result.routeCount,85)
assert.equal(compared.size,893)
for(const role of ['ADMIN','STUDENT']){
  const log=read(root+'/vite-preview/shell/'+role+'.json')
  assert.deepEqual(log.typedServices,hashes)
  assert.ok(!Object.keys(log.events).some(e=>e.includes('harness')))
  assert.equal(log.shell.at(-1),'SDK session loss removes protected content and listeners')
  result.shellChecks[role]={passed:log.shell,events:log.events}
}
result.asynchronousUpdates={}
for (const role of ['ADMIN','STUDENT','LIBRARIAN']){
  const log=read(root+'/vite-preview/updates/'+role+'.json')
  assert.deepEqual(log.typedServices,hashes)
  assert.equal(log.updates.length,role==='LIBRARIAN'?4:3)
  assert.deepEqual(Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED')),[])
  result.asynchronousUpdates[role]=log.updates
}
result.loading=run('tests/migration/compare.cjs',root+'/loading/preview',root+'/loading/original')
assert.equal(result.loading.paired,14)
assert.deepEqual(result.loading.added,[])
result.visual={total:compared.size,exact:result.images.filter(i=>i.identical).length,
  zeroOver16:result.images.filter(i=>!i.percentOver16).length,
  maxPercent:Math.max(...result.images.map(i=>i.percentOver16))}
console.log(JSON.stringify(result,null,2))
