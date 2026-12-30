// Paired probes run on the unmodified original and preview application scripts.
// Only aggregate measurements are recorded. Never serialize forms or requests.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const base = 'migration-docs/baseline-post-stabilization/'
const expected = Object.fromEntries(fs.readdirSync(base).filter(name => /^[A-Z_]+\.json$/.test(name))
  .map(name => [name.split('.')[0], JSON.parse(fs.readFileSync(base + name)).routes]))

exports.geometry = () => {
  const visible = el => el.offsetWidth && el.offsetHeight && getComputedStyle(el).visibility !== 'hidden'
  const dims = el => {
    const r = el.getBoundingClientRect()
    return [r.x,r.y,r.width,r.height].map(Math.round)
  }
  const main = document.querySelector('#view-container') || document.querySelector('#app')
  const style = getComputedStyle(main)
  const controls = [...document.querySelectorAll('a,button,input,select,textarea,[role=button]')].filter(visible)
  const types = {}
  for(const el of controls){
    const type = el.localName==='input' ? el.type : el.localName
    types[type] = 1 + (types[type] || 0)
  }
  const frames = sel => [...document.querySelectorAll(sel)].filter(visible).slice(0,6).map(dims)
  return {
    main:dims(main),overflow:document.documentElement.scrollWidth-innerWidth,
    font:[style.fontSize,style.fontWeight,style.padding,style.margin],
    charts:frames('canvas'),modal:frames('[role=dialog],.modal-content'),types,
    small:controls.filter(el=>el.offsetWidth<24 || el.offsetHeight<24).length,
    clipped:controls.filter(el=>el.scrollWidth>el.clientWidth+2 && getComputedStyle(el).overflowX==='hidden').length,
    scrollers:[...main.querySelectorAll('*')].filter(el=>el.scrollWidth>el.clientWidth+2 &&
      ['auto','scroll'].includes(getComputedStyle(el).overflowX)).length
  }
}

exports.observe = async (page,log) => {
  log.endpoints = {}
  page.on('request', request => {
    const url=new URL(request.url())
    if(url.hostname!=='127.0.0.1')return
    const key=url.port+' '+request.method()
    log.endpoints[key]=(log.endpoints[key]||0)+1
  })
  await page.addInitScript(()=>{
    const ids = new Set()
    const start = window.setInterval, stop = window.clearInterval, cancel = window.clearTimeout
    window.setInterval = (...args) => {const id=start(...args);ids.add(id);return id}
    window.clearInterval = id => {ids.delete(id);stop(id)}
    window.clearTimeout = id => {ids.delete(id);cancel(id)}
    window.phase4Intervals=()=>ids.size
  })
}

exports.check = async ({page,role,log,routes,account,password,flush}) => {
  const samples = log.independent = {passed:[],cycles:[],layouts:{}}
  const pass = name => {samples.passed.push(name);flush()}
  const home=routes[0]
  const ready = r => page.waitForFunction(r=>App._renderedView===r && document.querySelector('#view-container')?.innerText.trim().length,r,{timeout:12000})
  const go = async r => {
    await page.evaluate(r=>App.navigateTo(r),r)
    await ready(r)
    await page.waitForTimeout(450)
  }
  const logout = async () => {
    await page.evaluate(()=>App.logout())
    await page.locator('#modal-footer button').last().click()
    await page.waitForSelector('#login-email')
    await page.waitForFunction(()=>!firebase.auth().currentUser && !authService.getCurrentUser())
    assert.deepEqual(await page.evaluate(()=>[document.querySelectorAll('#view-container').length,
      RealtimeSyncService.getDiagnostics().activeCount,localStorage.getItem('pas_session_user')]),[0,0,null])
  }
  const login = async who => {
    await page.fill('#login-email',account(who))
    await page.fill('#login-password',password)
    await page.press('#login-password','Enter')
    await page.waitForFunction(w=>authService.getCurrentRole()===w && !!document.querySelector('#view-container'),who,{timeout:12000})
  }
  assert.deepEqual(routes,expected[role])
  const all = [...new Set(Object.values(expected).flat()),'no-such-screen']
  samples.decisions=await page.evaluate(({role,all})=>Object.fromEntries(all.map(r=>[r,App.isRouteAllowed(r,role)])),{role,all})
  assert.deepEqual(samples.decisions,Object.fromEntries(all.map(r=>[r,routes.includes(r)])))
  samples.links=await page.evaluate(()=>[...new Set([...document.querySelectorAll('a[href^="#/"]')].map(a=>a.hash.slice(2)))].sort())
  samples.startup=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)
  assert.ok(Object.keys(log.endpoints).some(k=>k.startsWith('9099 ')) && Object.keys(log.endpoints).some(k=>k.startsWith('8080 ')))
  pass('Navigation inventory, full permission matrix and emulator destinations')
  for(const width of [360,767,768,769,1023,1024,1025,1440]){
    await page.setViewportSize({width,height:900})
    await page.waitForTimeout(360)
    samples.layouts[width]=await page.evaluate(exports.geometry)
    assert.ok(samples.layouts[width].main[2]>0)
  }
  pass('Dashboard visible at eight widths including breakpoint neighbours')
  const denied=role==='ADMIN'?'library-circulation':'students'
  await page.evaluate(r=>location.hash='#/'+r,denied)
  await page.waitForTimeout(350)
  assert.notEqual(await page.evaluate(()=>App._renderedView),denied)
  await page.reload({waitUntil:'domcontentloaded'})
  await ready(home)
  assert.equal(await page.evaluate(()=>authService.getCurrentRole()),role)
  pass('Restricted hash rejected before and after reload')
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  for(let i=0;i<6;i++){
    const start=Date.now()
    await go(role==='LIBRARIAN'?'library-circulation':'notifications')
    await go(home)
    const elapsed=Date.now()-start
    await cdp.send('HeapProfiler.collectGarbage')
    const data=await page.evaluate(()=>{
      const s=RealtimeSyncService.getDiagnostics()
      return {active:s.activeCount,unique:new Set(s.activeKeys).size,balance:s.totalAttached-s.totalDetached,
        intervals:phase4Intervals(),charts:Object.keys(window.Chart?.instances||{}).length,
        library:window.LibraryService?.listeners?.length,apps:firebase.apps.length,hosts:document.querySelectorAll('#view-container').length}
    })
    const metrics=await cdp.send('Performance.getMetrics')
    const dom=await cdp.send('Memory.getDOMCounters')
    samples.cycles.push({...data,elapsed,...dom,heap:metrics.metrics.find(m=>m.name==='JSHeapUsedSize').value,
      firestoreRequests:log.endpoints['8080 POST']||0})
    assert.deepEqual([data.balance,data.unique,data.apps,data.hosts],[data.active,data.active,1,1])
  }
  pass('Six round trips with balanced subscriptions, one host and one Firebase app')
  if(role==='ADMIN'){
    await go('faculty')
    await page.locator('[data-action="FacultyView.openAddModal"],[onclick*="FacultyView.openAddModal"]').first().click()
    samples.staff=await page.evaluate(async()=>({options:[...document.querySelector('#m-fac-dept').options].filter(o=>o.value).length,
      departments:(await FirebaseService.db.collection('departments').get({source:'server'})).size}))
    await page.locator('#modal-footer button').first().click()
    assert.ok(samples.staff.departments>0)
    await go('exam-results')
    samples.results=await page.evaluate(async()=>{
      const db=FirebaseService.db
      const count=async()=>(await db.collection('examResults').get({source:'server'})).size
      const before=await count()
      const run=async fn=>{try{const x=await fn();return Array.isArray(x)?'list':(x&&typeof x==='object'?'created':'other')}catch(e){return e.message}}
      const input={studentId:'DEMO001',subjectId:'SUB001',semester:2,marks:74,maxMarks:100}
      const create=await run(()=>ExamResultService.createResult(input))
      const search=await run(()=>ExamResultService.searchResults({studentId:input.studentId}))
      return {before,create,search,after:await count()}
    })
    assert.equal(samples.results.create,'created')
    assert.equal(samples.results.search,'list')
    assert.equal(samples.results.after,samples.results.before+1)
    pass('Staff options and corrected exam-result create/search probes with server readback')
  }
  await page.evaluate(()=>{App.navigateTo('profile');App.navigateTo('notifications');App.navigateTo('profile')})
  await ready('profile')
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(()=>App._renderedView),'profile')
  pass('Rapid navigation settles on profile')
  await page.context().setOffline(true)
  try {
    await page.evaluate(()=>FirebaseService.db.disableNetwork())
    samples.offline=await page.evaluate(async()=>{
      try {await FirebaseService.db.collection('departments').doc('CSE').get({source:'server'});return 'unexpected success'}
      catch(e){return e.code}
    })
    assert.equal(samples.offline,'unavailable')
  } finally {
    await page.context().setOffline(false)
    await page.evaluate(()=>FirebaseService.db.enableNetwork())
  }
  await go(home)
  assert.equal(await page.evaluate(async()=> (await FirebaseService.db.collection('users').doc(firebase.auth().currentUser.uid).get({source:'server'})).exists),true)
  pass('Network interruption, server failure and authenticated recovery')
  // The post-fix run additionally checks that a filter cannot follow an
  // account change. The paired pre-fix probe exits during initial reads.
  if(require('./mode.cjs')){
    await go('notifications')
    await page.locator('#view-container .role-tab').nth(1).click()
    await page.evaluate(()=>App.navigateTo('profile'))
  }else await page.evaluate(()=>App.navigateTo('notifications'))
  await logout()
  await page.evaluate(r=>location.hash='#/'+r,denied)
  await page.waitForTimeout(350)
  assert.equal(await page.locator('#view-container').count(),0)
  pass('Immediate logout and post-logout protected navigation')
  const next=role==='STUDENT'?'FACULTY':'STUDENT'
  await login(next)
  await page.waitForTimeout(850)
  assert.deepEqual(await page.evaluate(()=>[authService.getCurrentRole(),JSON.parse(localStorage.getItem('pas_session_user')).role,
    firebase.auth().currentUser.uid===authService.getCurrentUser().uid]),[next,next,true])
  if(require('./mode.cjs')){
    await go('notifications')
    await page.waitForSelector('#view-container .role-tab.active')
    assert.equal(await page.locator('#view-container .role-tab').first().evaluate(b=>b.classList.contains('active')),true)
  }
  await logout()
  pass('Different account via Enter, matching SDK session and second logout')
}

exports.reopen = async ({page,log,flush}) => {
  await page.evaluate(()=>{
    const read=notificationService.fetchNotificationsFromFirestore
    window.viewFetches=0
    notificationService.fetchNotificationsFromFirestore=function(...args){
      viewFetches++
      return read.apply(this,args)
    }
  })
  const tabs=page.locator('#view-container .role-tab')
  log.reopen=[]
  for(let i=0;i<3;i++){
    await page.evaluate(()=>App.navigateTo('notifications'))
    await tabs.first().waitFor()
    if(!i)await tabs.nth(1).click()
    await page.waitForTimeout(500)
    log.reopen.push(await page.evaluate(()=>({
      fetches:window.viewFetches,
      unread:document.querySelectorAll('#view-container .role-tab')[1].classList.contains('active')
    })))
    flush()
    await page.evaluate(()=>App.navigateTo('profile'))
    await page.waitForFunction(()=>App._renderedView==='profile')
    await page.waitForTimeout(250)
  }
  assert.deepEqual(log.reopen,Array(3).fill({fetches:1,unread:true}))
}
