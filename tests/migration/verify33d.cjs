// Read only. Run after the demo emulator sessions. Preflight never decodes the
// full sweep. Only the final invocation calls the 893-pair comparator.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const sha=file=>require('node:crypto').createHash('sha256').update(file.startsWith('js/') ? require('./reference.cjs').original(file) : fs.readFileSync(file)).digest('hex')
const run=(...args)=>JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',maxBuffer:8000000}))
const phase='migration-docs/PHASE_3_3C_VERIFICATION.json'
const prior=read(phase)
const final=process.argv.includes('--phase34')
const root=__dirname+'/node_modules/.runtime/results' + require('./results.cjs') + '/'+(final?'phase34':'phase33d')
const preview=root+'/vite-preview'
const original=root+'/original'
const dir='src/modules/'
const tests={}
const inventory=prior.views.activeLegacy.map(source=>{
  const stem=source.split('/').pop().replace('.js','')
  const component=dir+stem[0].toUpperCase()+stem.slice(1)+'.tsx'
  const lms=!stem.startsWith('library')
  const routes=stem==='libraryPlaceholderViews'?['library-members','library-reservations','library-fines','library-reports']:
    [stem==='quizView'?'quizzes':lms?'digital-learning':stem.replace(/View$/,'').replace(/[A-Z]/g,c=>'-'+c.toLowerCase())]
  const roles=Object.keys(prior.roles).filter(role=>routes.every(route=>prior.roles[role].routes.includes(route))
    &&(routes[0]!=='digital-learning'||(role==='LAB_ASSISTANT')===stem.includes('LabAssistant')))
  assert.ok(roles.length)
  return {source,component,routes,roles,status:'MIGRATED AND VERIFIED',group:lms?'lms':'library',sourceSha256:sha(source),componentSha256:sha(component)}
})
assert.equal(inventory.length,8)
const codeFiles=fs.readdirSync(dir).sort().map(f=>dir+f)
const entries=fs.readFileSync('src/dashboards/RouteContent.tsx','utf8')
for(const f of codeFiles){
  const code=fs.readFileSync(f,'utf8')
  assert.doesNotMatch(code,/dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|@ts-(ignore|nocheck)|\bon(?:click|submit|change)=|\bas any\b/)
}
for(const item of inventory)for(const route of item.routes){
  assert.ok(entries.includes("'"+route+"':"),route)
}
function readProbe(parent,group,role){
  const base=parent+'/erp/'+group
  assert.equal(read(base+'/browser.json').project,'demo-campusone')
  const log=read(base+'/'+role+'.json')
  assert.equal(log.checks.uat,true)
  assert.equal(log.checks.signedIn,role)
  assert.deepEqual(log.unavailable,[])
  assert.ok(!log.widths,JSON.stringify(log.widths))
  if(parent===preview)assert.equal(Object.keys(log.typedServices).length,43)
  for(const event of Object.keys(log.events)){
    if(event.includes('net::ERR_ABORTED'))continue
    if(role==='STUDENT' && group==='lms' && event.includes('warning | Quiz submission unavailable for this student.'))continue
    assert.fail(role+' '+group+' '+event)
  }
  for(const visit of log.visits)for(const image of visit.images)
    assert.equal(sha(base+'/'+role.toLowerCase()+'/'+image.file),image.sha256)
  return log
}
const roles=Object.keys(prior.roles)
for(const [group,actors] of Object.entries({library:['STUDENT','LIBRARIAN'],lms:['ADMIN','FACULTY','STUDENT','LAB_ASSISTANT'],resources:final?['ADMIN','STUDENT']:['ADMIN']})){
  tests[group]={}
  for(const role of actors){
    const log=readProbe(preview,group,role)
    assert.ok(log.modules.length>1 || role==='STUDENT'&&group==='library')
    tests[group][role]={checks:log.modules,events:log.events}
    if(group==='resources')continue
    const ref=readProbe(original,group,role)
    const meta=v=>v.visits.map(({images,...rest})=>({...rest,images:images.map(i=>i.file)}))
    assert.deepEqual(meta(log),meta(ref))
    if(ref.builderLabels)assert.deepEqual(log.builderLabels,ref.builderLabels)
    if(ref.positions)assert.deepEqual(log.positions,ref.positions)
  }
}
for(const item of inventory)for(const role of item.roles)for(const route of item.routes)
  assert.ok(tests[item.group][role].checks.includes(route),role+' '+route)
for(const [group,actor,phrase] of [
  ['lms','ADMIN','publication and cancellation persisted'],['lms','ADMIN','staff session reset'],
  ['lms','FACULTY','unassigned faculty denied'],['lms','STUDENT','quiz load resumed'],
  ['lms','STUDENT','single immutable submission'],['lms','LAB_ASSISTANT','local file selection'],
  ['resources','ADMIN','isolated Storage double'],['library','LIBRARIAN','issue, reissue, return'],
  ['library','LIBRARIAN','one circulation listener'],['library','LIBRARIAN','unsaved reset']
])assert.ok(tests[group][actor].checks.some(c=>c.includes(phrase)),phrase)
if(final)assert.ok(tests.resources.STUDENT.checks.includes('resource download URL and window options intercepted locally'))
const textParity={}
for(const role of ['ADMIN','FACULTY','STUDENT']){
  const reference=readProbe(original,'parity',role).erp
  const current=readProbe(preview,'parity',role).erp
  assert.deepEqual(current,reference)
  textParity[role]=current.map(item=>item.name)
}
assert.equal(Object.values(textParity).flat().length,22)
const supplemental={}
for(const [group,count] of [['library',16],['lms',22],['review',20]]){
  if(group==='review')for(const role of roles){
    readProbe(original,group,role)
    readProbe(preview,group,role)
  }
  const result=run('tests/migration/compare.cjs',preview+'/erp/'+group,original+'/erp/'+group)
  assert.equal(result.paired,count,group)
  assert.deepEqual(result.added,[])
  supplemental[group]=result
}
if(process.argv.includes('--targeted')){
  console.log(JSON.stringify({tests,supplemental},null,2))
  process.exit(0)
}
const baseline=prior.reference
for(const name of fs.readdirSync(baseline).filter(f=>/^[A-Z].*\.json$/.test(f))){
  const ref=read(baseline+'/'+name)
  const role=ref.role
  const type=name.includes('-checks')?'checks':name.includes('-stabilize')?'stabilize':'post'
  const log=read(preview+'/'+type+'/'+(type==='post'?name:role+'.json'))
  const meta=v=>v.visits.map(({images,...rest})=>({...rest,images:images.map(i=>i.file)}))
  assert.deepEqual(meta(log),meta(ref),name)
  assert.deepEqual(log.unavailable,[])
  assert.ok(!log.widths)
  if(name===role+'.json'){
    assert.deepEqual(log.runtimeAudit.map(a=>a.route),ref.routes)
    const aliases=final?[]:prior.views.inactiveLegacy.map(file=>require('./reference.cjs').original(file,'utf8').match(/^window\.(\w+View)\s*=/m)[1]).sort()
    assert.deepEqual(log.inactiveGlobals,aliases)
    const corrected=structuredClone(log)
    if(!final && !process.argv.includes('--phase33d'))process.argv.push('--phase33d')
    require('./verify33c.cjs').recheck(corrected,role)
    assert.deepEqual(meta(corrected),meta(ref),role+' ERP recapture')
    for(const audit of log.runtimeAudit){
      assert.deepEqual(audit.files,final?[]:prior.views.inactiveLegacy.slice().sort())
      assert.deepEqual(audit.controllers,aliases)
      assert.deepEqual(audit.calls,[])
      assert.ok(audit.react && audit.hosts===1)
    }
  }
}
if(process.argv.includes('--preflight')){
  console.log('Role, module, capture metadata and runtime checks passed')
  process.exit(0)
}
const result=run('tests/migration/verify33c.cjs',final?'--phase34':'--phase33d')
assert.equal(result.phase,final?'3.4':'3.3D')
assert.deepEqual(result.views.activeLegacy,[])
assert.deepEqual(result.views.inactiveLegacy,final?[]:prior.views.inactiveLegacy)
result.erpInventory=result.inventory
result.inventory={discovered:inventory.length,otherStandalone:0,originalScripts:inventory,activeLegacy:[],inactiveLegacy:result.views.inactiveLegacy,
  lms:inventory.filter(i=>i.group==='lms').length,library:inventory.filter(i=>i.group==='library').length,
  routes:[...new Set(inventory.flatMap(i=>i.routes))],verified:inventory.length,
  routerMessages:['SettingsDenied','PageNotFound'],partial:[],blocked:[]}
result.textParity=textParity
result.moduleChecks=tests
result.runtimeSummary={roleRoutes:result.routeCount,legacyCalls:Object.values(result.roles)
  .flatMap(role=>role.runtimeAudit).flatMap(probe=>probe.calls).length,
  inactiveScripts:result.views.inactiveLegacy.length,excludedViewScripts:final?52:44}
result.probePositions=Object.fromEntries(['ADMIN','FACULTY','STUDENT'].map(role=>[role,{
  original:read(original+'/erp/lms/'+role+'.json').positions,
  preview:read(preview+'/erp/lms/'+role+'.json').positions
}]))
result.supplemental=supplemental
result.previousEvidenceSha256=sha(phase)
result.legacyViewRendering=false
result.scope='Vite dev and production preview. The original static entry remains the reference.'
result.limits=[
  'Synthetic fixtures and Storage test double only. No live integrations, uploads or production changes.',
  'The student UI exercise used the existing Firestore fallback. Live Worker grading and reminder dispatch are not verified.',
  'The original library information pages have no additional workflows. No independent assignment submission controller was found.',
  'See the report for service limitations, unverified operations and visual differences.'
]
for(const file of [...codeFiles,'tests/migration/modules33d.cjs','tests/migration/verify33d.cjs','tests/migration/shell33a.cjs'])
  result.sources[file]=sha(file)
result.files=execFileSync('git',['--no-optional-locks','status','--porcelain=v1','-uall'],{encoding:'utf8'}).trimEnd().split('\n').map(s=>({status:s.slice(0,2),path:s.slice(3)}))
console.log(JSON.stringify(result,null,2))
