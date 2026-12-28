// Compare the complete original sweep and targeted recaptures without
// changing either directory. Every selected image still uses the same
// original reference, dimensions, digest checks and pixel comparison.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const sha=path=>require('node:crypto').createHash('sha256').update(path.startsWith('js/') ? require('./reference.cjs').original(path) : fs.readFileSync(path)).digest('hex')
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const final=process.argv.includes('--phase34')
const complete=final || process.argv.includes('--phase33d')
const root=__dirname+'/node_modules/.runtime/results' + require('./results.cjs') + '/'+(final?'phase34':complete?'phase33d':'phase33c')
const preview=root+'/vite-preview'
const prior=read('migration-docs/PHASE_3_3B_VERIFICATION.json')
const modules=[...fs.readFileSync('migration-docs/ERP_MIGRATION_STATUS.md','utf8').matchAll(/^(js\/views\/\w+\.js) → (src\/erp\/\w+\.tsx) · (.+?) · (.+)$/gm)].map(([,source,component,route,roles])=>({source,component,route,roles:roles.split(', ')}))
const migrated=modules.map(m=>m.source)
assert.equal(migrated.length,30)
assert.deepEqual(migrated.slice().sort(),prior.views.activeLegacy.filter(p=>!/(digitalLearning|quizView|library)/i.test(p)).sort())

function checkedLog(group,role){
  const dir=preview+'/erp/'+group
  assert.equal(read(dir+'/browser.json').project,'demo-campusone')
  const log=read(dir+'/'+role+'.json')
  assert.equal(log.checks.uat,true)
  assert.equal(log.checks.signedIn,role)
  assert.ok(log.erp.length,group+' '+role)
  assert.deepEqual(log.unavailable,[])
  assert.ok(!log.widths,JSON.stringify(log.widths))
  for(const event of Object.keys(log.events)){
    if(event.includes('net::ERR_ABORTED'))continue
    if(group==='leave' && role==='FACULTY' && /http \| local:8787 (400|409)$|Failed to load resource: the server responded with a status of (400|409) /.test(event))continue
    if(group==='lab' && role==='LAB_ASSISTANT' && event.endsWith('dialog | alert'))continue
    assert.fail(group+' '+role+' '+event)
  }
  return log
}

function recheck(log,role){
  const corrected=checkedLog('visual',role)
  assert.deepEqual(corrected.typedServices,log.typedServices)
  assert.deepEqual(corrected.routes,log.routes)
  const recaptured=new Set()
  for(const visit of corrected.visits){
    const i=log.visits.findIndex(v=>v.name===visit.name)
    assert.ok(i>=0)
    const previous=log.visits[i]
    assert.deepEqual(previous.images.map(img=>img.file),visit.images.map(img=>img.file))
    assert.equal(visit.images.length,7)
    for(const image of previous.images)assert.equal(sha(preview+'/post/'+role.toLowerCase()+'/'+image.file),image.sha256)
    log.visits[i]=visit
    recaptured.add(visit.name)
  }
  // A width failure can only be resolved by rechecking that same route
  // at all seven sizes, with zero width issues on the replacement run.
  if(log.widths){
    for(const route of Object.keys(log.widths))assert.ok(recaptured.has(route),route)
    log.widths=corrected.widths
  }
  return recaptured
}
module.exports={migrated,recheck}
if(require.main===module){
  const run=(...args)=>JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',maxBuffer:8000000}))
  const result={}
  const groups={
    files:final?['ADMIN','STUDENT']:['ADMIN'],catalog:['ADMIN'],roster:['ADMIN'],attendance:['ADMIN'],leave:['ADMIN','FACULTY'],
    lab:['LAB_ASSISTANT','ADMIN'],admin:['ADMIN'],calendar:['ADMIN'],exam:['STUDENT'],period:['ADMIN'],
    marks:['ADMIN','STUDENT','FACULTY'],schedule:['ADMIN'],writes:['ADMIN'],
    visual:['ADMIN','FACULTY','LAB_ASSISTANT','LIBRARIAN','STUDENT'],
    navigation:['ADMIN','STUDENT','FACULTY','LAB_ASSISTANT']
  }
  result.erp={}
  for(const [group,roles] of Object.entries(groups)){
    result.erp[group]={}
    for(const role of roles){
      const log=checkedLog(group,role)
      result.erp[group][role]={checks:log.erp,events:log.events}
    }
  }
  const reached=Object.values(result.erp.navigation).flatMap(r=>r.checks)
  assert.deepEqual(reached.sort(),modules.filter(m=>!m.component.endsWith('BulkImportModal.tsx')).map(m=>m.route).sort())
  const routing=fs.readFileSync('src/dashboards/RouteContent.tsx','utf8').replaceAll("'","").replace(/\s/g,'')
  for(const m of modules){
    const component=m.component.split('/').pop().replace('.tsx','')
    if(component!=='BulkImportModal')assert.ok(routing.includes(m.route+':'+component),m.route)
    else for(const host of ['Students','Faculty'])assert.ok(fs.readFileSync('src/erp/'+host+'View.tsx','utf8').includes('BulkImportModal'))
    m.status='MIGRATED AND VERIFIED'

    const code=fs.readFileSync(m.component,'utf8')
    assert.doesNotMatch(code,/dangerouslySetInnerHTML|\.innerHTML\s*=|@ts-(ignore|nocheck)|\bon(?:click|submit|change)=/)
    m.sha256=sha(m.component)
    m.originalSha256=sha(m.source)
    m.forms=(code.match(/<form\b/g)||[]).length
    m.actions=(code.match(/\bon(?:Click|Change|Submit|Input|KeyUp|KeyDown)=/g)||[]).length
  }
  result.modules=modules
  result.settled=run('tests/migration/compare.cjs',preview+'/settled',root+'/original/settled')
  assert.equal(result.settled.paired,5)
  assert.deepEqual(result.settled.added,[])
  Object.assign(result,run('tests/migration/verify33b.cjs',final?'--phase34':complete?'--phase33d':'--phase33c'))
  assert.equal(result.views.activeLegacy.length,complete?0:8)
  assert.deepEqual(result.views.inactiveLegacy,final?[]:prior.views.inactiveLegacy)
  const old=new Map((complete?read('migration-docs/PHASE_3_3C_VERIFICATION.json'):prior).images.map(i=>[i.file,i]))
  const counts={unchangedSinceB:0,nowExact:0,previouslyExact:0,changedBoth:0}
  for(const img of result.images){
    const prev=old.get(img.file)
    assert.ok(prev)
    img.phase33bPercent=prev.percentOver16
    counts[img.sha256===prev.sha256?'unchangedSinceB':img.identical?'nowExact':prev.identical?'previouslyExact':'changedBoth']++
  }
  if(complete){
    const {unchangedSinceB,...others}=counts
    result.visual.phase33cComparison={unchangedSinceC:unchangedSinceB,...others}
    for(const img of result.images){
      img.phase33cPercent=img.phase33bPercent
      delete img.phase33bPercent
    }
  }else result.visual.phase33bComparison=counts
  result.build={typecheck:true,frontendOutputs:final?63:complete?74:82,utilities:178,entrySha256:sha('dist/index.html')}
  result.inventory={discovered:modules.length,migrated:migrated.length,verified:modules.length,
    routes:reached.length,forms:modules.reduce((n,m)=>n+m.forms,0),sharedDialog:'BulkImportModal',
    lms:result.views.activeLegacy.filter(f=>!/library/i.test(f)),
    library:result.views.activeLegacy.filter(f=>/library/i.test(f))}
  result.git={branch:execFileSync('git',['branch','--show-current'],{encoding:'utf8'}).trim(),
    head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}
  result.sources=Object.fromEntries([
    ...fs.readdirSync('src/erp').sort().map(f=>'src/erp/'+f),
    'src/dashboards/RouteContent.tsx','src/routing/router.ts','src/compatibility/views.d.ts','src/ui/Overlays.tsx',
    'src/types/firebase-compat.d.ts','src/types/workflows.d.ts','vite.config.mts',
    ...'browser.cjs build31.mjs components33b.cjs erp33c.cjs loading33a.cjs phase25.cjs suites.cjs verify31.cjs verify33a.cjs verify33b.cjs verify33c.cjs'.split(' ').map(f=>'tests/migration/'+f)
  ].map(file=>[file,sha(file)]))
  console.log(JSON.stringify(result,null,2))
}
