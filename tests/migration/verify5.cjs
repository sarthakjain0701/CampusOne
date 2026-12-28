// Read-only consolidation. Keep the stabilized reference and the immediately
// preceding migrated captures independent. Never synthesize a missing image.
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const fs = require('node:fs')
const {jpegjs} = require((process.env.PLAYWRIGHT_PATH ||
  process.env.HOME+'/.cache/ms-playwright-go/1.57.0/package')+'/lib/utilsBundle.js')
const sha = data => createHash('sha256').update(data).digest('hex')
const read = path => JSON.parse(fs.readFileSync(path,'utf8'))
const results = __dirname+'/node_modules/.runtime/results'
const root = results+require('./results.cjs')+'/phase34/'
const current = read(root+'consolidated.json')
const old = read('migration-docs/PHASE_4_VERIFICATION.json')
assert.equal(current.phase,'5B')
assert.equal(current.independent.start.historical,old.previousEvidenceSha256)
assert.deepEqual(current.runtimeSummary,old.runtimeSummary)
assert.deepEqual(current.operations,old.operations)
assert.deepEqual(current.services,old.services)
assert.deepEqual(current.regressions,old.regressions)
assert.deepEqual(current.components,old.components)
assert.deepEqual(current.asynchronousUpdates,old.asynchronousUpdates)
assert.deepEqual(current.independent.checks,old.independent.checks)
assert.deepEqual(current.independent.suites,old.independent.suites)
assert.deepEqual(current.independent.inventory,old.independent.inventory)
for(const [role,r] of Object.entries(current.shellChecks))assert.deepEqual(r.passed,old.shellChecks[role].passed)
for(const [role,r] of Object.entries(current.roles))assert.deepEqual(r.routes,old.roles[role].routes)
const count = map => Object.values(map).reduce((n,row)=>n+row.length,0)
const counts = {
  suites:current.independent.suites.reduce((n,row)=>n+row.passed,0),
  checks:current.regressions.checks, stabilization:current.regressions.stabilization,
  utilities:Number(fs.readFileSync(root+'utilities.log','utf8').match(/^(\d+) utility comparisons passed/)[1]),
  shell:Object.values(current.shellChecks).reduce((n,row)=>n+row.passed.length,0),
  components:count(current.components), updates:count(current.asynchronousUpdates),
  independent:current.independent.checks.length
}
const passed=Object.values(counts).reduce((a,b)=>a+b,0)
assert.equal(passed,old.matrix.reduce((n,row)=>n+row.Cases,0))
const workflows=old.matrix.filter(row=>row.ID.startsWith('W-'))
const scenarios=run=>({...run.erp,...run.moduleChecks})
for(const [group,roles] of Object.entries(scenarios(old))){
  for(const [role,row] of Object.entries(roles)){
    const checks=scenarios(current)[group][role].checks
    assert.equal(checks.length,row.checks.length,group+' '+role)
    for(const [i,check] of row.checks.entries()){
      if(typeof check==='string')assert.equal(checks[i],check)
      else assert.deepEqual(Object.keys(checks[i]).sort(),Object.keys(check).sort())
    }
  }
}
for(const row of workflows){
  const [,group,role]=row.Evidence.split('/')
  assert.ok(scenarios(current)[group][role].checks.length,row.ID)
}
const loadImage=(base,record)=>{
  const path=base+record.source.slice(0,record.source.lastIndexOf('/')+1)+record.file
  const bytes=fs.readFileSync(path)
  assert.equal(sha(bytes),record.sha256,path)
  return bytes
}
const prior=new Map(old.images.map(row=>[row.file,row]))
const images=current.images.map(record=>{
  const before=prior.get(record.file)
  assert.ok(before && prior.delete(record.file),record.file)
  assert.equal(record.referenceHash,sha(fs.readFileSync('migration-docs/baseline-post-stabilization/'+record.file)))
  const left=loadImage(results+'/phase4/phase34/',before),right=loadImage(root,record)
  const result={file:record.file,source:record.source,route:record.route,sha256:record.sha256,
    phase4:before.sha256,identical:left.equals(right),stabilized:record.identical,
    sameGeometry:JSON.stringify(before.geometry)===JSON.stringify(record.geometry)}
  if(!result.identical){
    const a=jpegjs.decode(left,{useTArray:true}), b=jpegjs.decode(right,{useTArray:true})
    assert.deepEqual([a.width,a.height],[b.width,b.height])
    let over=0
    for(let i=0;i<a.data.length;i+=4){
      if(Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]))>16)over++
    }
    result.pixels=require('./pixels4.cjs')(a,b,over)
    result.previouslyExactWithStabilized=before.identical
    result.geometry=record.geometry
  }
  return result
})
assert.equal(prior.size,0)
assert.equal(images.length,893)
const visual={total:images.length,exact:images.filter(i=>i.identical).length,
  equalGeometry:images.filter(i=>i.sameGeometry).length,stabilizedExact:images.filter(i=>i.stabilized).length,
  newlyDifferentFromStabilized:images.filter(i=>i.previouslyExactWithStabilized && !i.stabilized).length}
console.log(JSON.stringify({counts,passed,workflows:workflows.map(row=>row.ID),visual,images}))
