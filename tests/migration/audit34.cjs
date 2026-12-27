const assert=require('node:assert/strict')
module.exports=async({page,role,log,routes})=>{
  assert.deepEqual(routes,require('../../migration-docs/PHASE_3_3D_VERIFICATION.json').roles[role].routes)
  const before=process.env.AUDIT34==='before'
  log.initial=await page.evaluate(()=>{
    window.auditCalls=[]
    const globals=Object.keys(window).filter(k=>/View$/.test(k)&&typeof window[k]?.render==='function')
    for(const name of globals)for(const key of ['render','afterRender']){
      const old=window[name][key]
      if(typeof old==='function')window[name][key]=function(...args){window.auditCalls.push(name+'.'+key);return old.apply(this,args)}
    }
    return {globals,project:firebase.app().options.projectId,apps:firebase.apps.length,
      allowed:App.isRouteAllowed('attendance-assignments',authService.getCurrentRole()),
      scripts:Array.from(document.scripts,s=>new URL(s.src||location.href).pathname),
      sdk:firebase.SDK_VERSION,integrations:['Chart','lucide','XLSX','docx','html2pdf'].map(k=>[k,typeof window[k]])}
  })
  assert.equal(log.initial.project,'demo-campusone')
  assert.equal(log.initial.apps,1)
  assert.equal(log.initial.sdk,'10.8.1')
  assert.ok(!log.initial.allowed)
  assert.equal(log.initial.globals.length,before?8:0)
  log.audit=[]
  for(const route of routes){
    await page.evaluate(route=>App.navigateTo(route),route)
    await page.waitForFunction(route=>App.snapshot()?.route===route && App._renderedView===route,route)
    await page.waitForTimeout(320)
    const probe=await page.evaluate(()=>({
      legacy:App.snapshot().content?.html,hosts:document.querySelectorAll('#view-container').length,
      path:location.hash,calls:window.auditCalls
    }))
    log.audit.push(probe)
    assert.equal(probe.legacy,before?null:undefined)
    assert.equal(probe.path,'#/'+route)
    assert.equal(probe.hosts,1)
    assert.deepEqual(probe.calls,[])
  }
}
