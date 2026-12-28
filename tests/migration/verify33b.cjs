// Reuse all previous assertions and verify the shared React surfaces as well.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {execFileSync} = require('node:child_process')
const {createHash} = require('node:crypto')
const final=process.argv.includes('--phase34')
const complete=final || process.argv.includes('--phase33d')
const erp=complete || process.argv.includes('--phase33c')
const root = __dirname + '/node_modules/.runtime/results' + require('./results.cjs') + '/'+(final?'phase34':complete?'phase33d':erp?'phase33c':'phase33b')
const read = path => JSON.parse(fs.readFileSync(path,'utf8'))
const run = (...args) => JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'}))
const sha = path => createHash('sha256').update(path.startsWith('js/') ? require('./reference.cjs').original(path) : fs.readFileSync(path)).digest('hex')
const result = run('tests/migration/verify33a.cjs',final?'--phase34':complete?'--phase33d':erp?'--phase33c':'--phase33b')
assert.equal(result.phase,final?'3.4':complete?'3.3D':erp?'3.3C':'3.3B')
assert.equal(result.regressions.suites.reduce((n,[,count])=>n+count,0),52)
assert.equal(Object.values(result.shellChecks).reduce((n,role)=>n+role.passed.length,0),18)
assert.equal(result.metadataDifferences.length,0,JSON.stringify(result.metadataDifferences))
const html = fs.readFileSync('dist/index.html','utf8')
const scripts = [...html.matchAll(/src="(js\/views\/[^"]+.js)"/g)].map(m=>m[1])
assert.equal(scripts.length,final?0:complete?8:erp?16:46)
const oldViews = [...require('./reference.cjs').original('index.html','utf8').matchAll(/src="(js\/views\/[^"]+.js)"/g)].map(m=>m[1])
const removed = oldViews.filter(file=>!scripts.includes(file))
const migrated=erp ? [...require('./verify33c.cjs').migrated] : []
if(complete)migrated.push(...read('migration-docs/PHASE_3_3C_VERIFICATION.json').views.activeLegacy)
if(final)migrated.push(...read('migration-docs/PHASE_3_3D_VERIFICATION.json').views.inactiveLegacy)
assert.deepEqual(removed.sort(),['Admin','Student','LabAssistant','Librarian','Faculty'].map(role=>
  'js/views/dashboard'+role+'.js').concat('js/views/loginView.js',migrated).sort())
for(const file of removed)assert.ok(!fs.existsSync('dist/'+file))
for(const file of scripts)assert.equal(sha(file),sha('dist/'+file))
const inactive=scripts.filter(f=>f.endsWith('/attendanceAssignmentsView.js') ||
  (f.includes('/librarian/') && !f.endsWith('/librarySettingsView.js')))
result.views={historicalLogin:removed.find(f=>f.includes('loginView')),dashboards:removed.filter(f=>f.includes('/dashboard')),
  activeLegacy:scripts.filter(f=>!inactive.includes(f)),inactiveLegacy:inactive,partial:[],blocked:[]}
result.components={}
result.componentEvents={}
const dir=root+'/vite-preview/components'
for(const [role,count] of Object.entries({ADMIN:11,FACULTY:7,LAB_ASSISTANT:7,STUDENT:9,LIBRARIAN:7})){
  const log=read(dir+'/'+role+'.json')
  assert.equal(log.checks.uat,true)
  assert.equal(log.checks.signedIn,role)
  assert.equal(log.components.length,count,role)
  assert.equal(Object.keys(log.typedServices).length,43)
  for(const [path,digest] of Object.entries(log.typedServices))assert.equal(sha('dist/'+path),digest)
  assert.deepEqual(log.unavailable,[])
  assert.ok(!log.widths)
  for(const event of Object.keys(log.events)){
    assert.ok(event.includes('net::ERR_ABORTED') ||
      (role==='ADMIN' && event.includes('Admin Dashboard fetch error: Error: Component test offline')),event)
  }
  result.components[role]=log.components
  if(role==="STUDENT"){assert.equal(log.readsByRoute.dashboard,1);result.studentProfileReads=log.readsByRoute}
  result.componentEvents[role]=log.events
}
result.collapsed=run('tests/migration/compare.cjs',dir,root+'/original/collapsed')
assert.equal(result.collapsed.paired,1)
assert.deepEqual(result.collapsed.added,[])
result.visual.states=fs.readdirSync(result.reference).filter(name=>/^[A-Z].*\.json$/.test(name))
  .reduce((n,name)=>n+read(result.reference+'/'+name).visits.length,0)
result.visual.loginExact=result.images.filter(row=>row.file.startsWith('admin/login-') && row.identical).length
result.visual.dashboards=result.images.filter(row=>/\/(library-)?dashboard(-lms)?-\d/.test(row.file)).length
assert.equal(result.visual.dashboards,42)
console.log(JSON.stringify(result,null,2))
