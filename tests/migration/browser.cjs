// Phase 2. In-memory browser contexts only. No saved cookies, traces or response bodies.
const {spawn} = require('node:child_process');
const {createHash,randomBytes} = require('node:crypto');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { resolvePlaywrightPath, resolveChromePath } = require('./playwrightPath.cjs');
const {chromium} = require(resolvePlaywrightPath());
const emulator = global.fetch;
require('./guard.cjs');
const vite=require('./mode.cjs');
assert.ok(!vite || ['dev','preview'].includes(vite));
const phase25=process.env.PHASE25;
const regression=require('./phase25.cjs');
assert.ok(!phase25 || ['before','measure','checks','post','stabilize','foundation','shell','updates','settled','components','erp','collapsed','integrations','independent','reopen','records'].includes(phase25));
const post=phase25==='post';
const out = process.env.AUDIT34 ? process.env.TEST_RESULTS+'/phase34/'+process.env.AUDIT34 : process.env.TEST_RESULTS+(vite?'/phase34/vite-'+vite:['settled','collapsed','erp','independent','reopen','records'].includes(phase25)?'/phase34/original':'')+(phase25?'/'+phase25:'')+(phase25==='erp'?'/'+(process.env.ERP_GROUP||'catalog'):'');
fs.mkdirSync(out,{recursive:true});
assert.equal(process.env.TEST_RESULTS, __dirname+'/node_modules/.runtime/results' + require('./results.cjs'));
const net = require('node:net');
let port = Number(process.env.CAMPUS_BROWSER_PORT || 0);
let origin = port ? 'http://127.0.0.1:'+port : 'http://127.0.0.1:0';
let base = origin+'/?uat=1';
function allocatePort(preferred){
  return new Promise((resolve,reject)=>{
    const srv=net.createServer();
    srv.unref();
    srv.on('error',reject);
    srv.listen(preferred||0,'127.0.0.1',()=>{
      const addr=srv.address();
      srv.close(()=>resolve(typeof addr==='object'&&addr?addr.port:0));
    });
  });
}
const password = randomBytes(18).toString('hex');
const roles = ['ADMIN','FACULTY','STUDENT','LAB_ASSISTANT','LIBRARIAN'];
const screens = [[1440,900],[1920,1080],[1366,768],[1024,768],[768,1024],[390,844],[360,800]];
const loopRisks = ['quizzes','leave-management','leave-approvals','admin-leave-management'];
const digest = data => createHash('sha256').update(data).digest('hex');
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
const account = role => 'baseline.'+role.toLowerCase()+'@poornima.org';
const safety = {project:'demo-campusone',worker:'loopback',serviceWorkers:'blocked',assets:{}};
const supplement=process.env.BASELINE_EXTRA==='1';
const detail=process.env.BASELINE_EXTRA==='2';
const reference=vite ? null : require('./reference.cjs').browserFiles();
const publicFiles = new Set(['index.html','js/config.js',...(vite ? fs.readFileSync('dist/index.html','utf8') : reference.get('index.html').toString()).matchAll(/(?:src|href)="((?:css|js|assets)\/[^"]+)"/g)].map(v=>typeof v==='string'?v:v[1]));
for (const dir of ['images','logo']) for(const file of fs.readdirSync('assets/'+dir)) publicFiles.add('assets/'+dir+'/'+file);
async function seed(path,data) {
  function field(v){
    if(Array.isArray(v))return {arrayValue:{values:v.map(field)}};
    if(typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([key,val])=>[key,field(val)]))}};
    return typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):typeof v==='boolean'?{booleanValue:v}:{stringValue:v};
  }
  const fields=field(data).mapValue.fields;
  const r = await fetch('http://127.0.0.1:8080/v1/projects/demo-campusone/databases/(default)/documents/'+path,{
    method:'PATCH', headers:{authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify({fields})});
  assert.ok(r.ok,'Local Firestore seed HTTP '+r.status);
}
async function fixtures(){
  for(const role of roles) {
    const email=account(role);
    const r=await emulator('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-local-uat-api-key',{
      method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
    assert.ok(r.ok,'Local Auth signup HTTP '+r.status);
    const uid=(await r.json()).localId;
    const profile={uid,email,name:'Demo '+role.replace('_',' '),role,status:'ACTIVE',mustChangePassword:phase25==='shell' && role==='ADMIN'};
    await seed('users/'+uid,{...profile,role:role.toLowerCase(),status:'active'});
    const col=role==='ADMIN'?'admins':role==='STUDENT'?'authorizedUsers':'faculties';
    await seed(col+'/'+email,{...profile,semester:2,section:'A',department:'CSE',classId:'CLS001',programme:'B.Tech',
      ...(role==='STUDENT'?{registrationNumber:'DEMO001',registrationNo:'DEMO001'}:{employeeId:'TEST-'+role})});
  }
  await seed('departments/CSE',{name:'Computer Science',code:'CSE',status:'ACTIVE'});
  await seed('classes/CLS001',{name:'Demo Section A',department:'CSE',semester:2,section:'A',status:'ACTIVE'});
  await seed('subjects/SUB001',{name:'Demo Subject',code:'DEMO101',department:'CSE',semester:2,status:'ACTIVE'});
}
function safe(message) {
  return String(message).replace(/https?:\/\/[^\s"']+/g,'[url]').replace(/[\w.+-]+@[\w.-]+/g,'[email]')
    .replace(/(?:Bearer\s+)?[\w.-]{25,}/g,'[id]').replace(/\s+/g,' ').slice(0,175);
}
// White-box cases alone need access to closure state. Full route, startup,
// loading, network, export and uninstrumented visual probes use dist directly.
const observe=!!vite && (['shell','components','checks','stabilize'].includes(phase25)
  || phase25==='erp' && ['catalog','leave','marks','lms'].includes(process.env.ERP_GROUP))
let shellWithProbes
async function exercise(browser,role) {
  const extras=supplement && role!=='LIBRARIAN';
  const log={role,observe,visits:[],events:{},checks:{},probes:{},unavailable:[]};
  let step='login';
  function event(kind,msg) {
    const key=step+' | '+kind+' | '+safe(msg);
    log.events[key]=(log.events[key]||0)+1;
  }
  const context=await browser.newContext({viewport:{width:1440,height:900},timezoneId:'Asia/Kolkata',locale:'en-US',serviceWorkers:'block'});
  const page=await context.newPage();
  // Repeat the dashboard comparison on the reference Thursday. The normal
  // clock remains the default for authentication and deadline regressions.
  if(((vite && (phase25==='foundation'||post)) || ['components','erp','collapsed'].includes(phase25)) && (process.env.CAMPUS_BASELINE_DATE==='1'||phase25==='collapsed')){
    log.visualTime='2026-12-24T20:00:00+05:30';
    await page.clock.install({time:new Date(log.visualTime)});
  }
  page.setDefaultTimeout(3500);
  if(phase25==='independent')await require('./phase4.cjs').observe(page,log)
  let starts=0;
  page.on('console',m=>{if(m.text().startsWith('Initializing Poornima Attendance System'))starts++});
  const flush=()=>fs.writeFileSync(out+'/'+role+(detail?'-details':extras?'-additional':'')+'.json',JSON.stringify(log,null,2)+'\n');
  const label=url=>url.origin===origin?url.pathname:url.hostname==='127.0.0.1'?'local:'+url.port:url.hostname+url.pathname.slice(0,70);
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    try{
      const path=url.pathname.slice(1)||'index.html';
      if(url.origin===origin && req.method()==='GET' && publicFiles.has(path)){
        if(observe && path==='js/app.js')return await route.fulfill({body:shellWithProbes,contentType:'application/javascript'})
        return await route.continue();
      }
      if(url.protocol==='https:' && req.method()==='GET'){
        const local=__dirname+'/node_modules/.runtime/assets/'+digest(req.url());
        if(fs.existsSync(local)){
          const bytes=fs.readFileSync(local);
          safety.assets[digest(req.url())]=digest(bytes);
          const contentType=url.hostname==='fonts.gstatic.com'?'font/woff2':url.hostname==='fonts.googleapis.com'?'text/css':url.hostname==='encrypted-tbn0.gstatic.com'?'image/jpeg':'application/javascript';
          return await route.fulfill({body:bytes,contentType,headers:{'access-control-allow-origin':'*'}});
        }
      }
      if(phase25==='erp' && process.env.ERP_GROUP==='leave' && url.origin==='http://127.0.0.1:8787' &&
        ['/api/leave/submit','/api/leave/decision'].includes(url.pathname) && req.method()==='POST')return await route.continue()
      if(url.origin==='http://127.0.0.1:9099' && url.pathname.startsWith('/identitytoolkit.googleapis.com/') ||
         url.origin==='http://127.0.0.1:8080' && decodeURIComponent(req.url()).includes('projects/demo-campusone/databases/(default)') ||
         url.origin==='http://127.0.0.1:8787' && url.pathname==='/api/time' && req.method()==='GET') return await route.continue();
      event('blocked',label(url)); await route.abort('blockedbyclient');
    } catch { if(!page.isClosed()){ event('interception',label(url)); await route.abort().catch(()=>{}); } }
  });
  await context.routeWebSocket('**/*',socket=>socket.close());
  page.on('console',m=>{if(['warning','error'].includes(m.type()))event(m.type(),m.text())});
  page.on('pageerror',e=>event('uncaught',e.message));
  page.on('requestfailed',r=>event('requestfailed',label(new URL(r.url()))+' '+r.failure()?.errorText));
  page.on('response',r=>{if(r.status()>=400)event('http',label(new URL(r.url()))+' '+r.status())});
  // Read the browser's actual responses. Do not proxy parallel script loads
  // through Playwright's API client, especially across direct hash reloads.
  // Clock emulation replaces performance entries. Observe actual network
  // responses for view scripts independently of the in-page clock.
  const viewFiles=new Set()
  if(vite)page.on('response',async response=>{
    const url=new URL(response.url()),path=url.pathname.slice(1);
    if(post && path.startsWith('js/views/')){
      viewFiles.add(path)
      try{
        assert.equal(url.origin,origin)
        assert.equal(response.status(),200)
        assert.ok((await response.body()).equals(fs.readFileSync('dist/'+path)))
      }catch{event('view response mismatch',path)}
      return
    }
    if(url.origin!==origin || !path.startsWith('js/services/') || !publicFiles.has(path))return;
    try{
      assert.equal(response.status(),200);
      const body=await response.body();
      assert.ok(body.equals(fs.readFileSync('dist/'+path)),path);
      (log.typedServices??={})[path]=digest(body);
    }catch{event('service response mismatch',path)}
  });
  if(phase25!=='shell')page.on('dialog',async d=>{event('dialog',d.type());await d.dismiss()});
  const dir=out+'/'+role.toLowerCase();
  fs.mkdirSync(dir,{recursive:true});
  async function capture(name, matrix=screens){
    const row=await page.evaluate(()=> {
      const el=document.querySelector('#view-container')||document.querySelector('#app');
      const text=el.innerText;
      return {route:location.hash,workspace:document.querySelector('#app').dataset.workspace,
        textLength:text.length, tables:el.querySelectorAll('table').length,forms:document.querySelectorAll('form').length,
        charts:el.querySelectorAll('canvas').length,
        flags:['Page Not Found','Access Denied','Loading','No data','Failed','Coming Soon','No records','No results','Error','No active'].filter(s=>text.toLowerCase().includes(s.toLowerCase()))};
    });
    assert.ok(row.textLength>0,'Empty screen');
    const item={name,...row,images:[]};
    log.visits.push(item);
    for(const [width,height] of matrix){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      if(phase25==='checks' && name.startsWith('reports-')){
        await page.locator('#rpt-results-area table').evaluate(table=>table.scrollIntoView({block:'center',behavior:'instant'}));
        await delay(200);
      }
      if(phase25){
        if(phase25==='erp' && process.env.ERP_GROUP==='lms')await delay(500);
        else if(vite || width===1024 || width===390)await delay(300);
        const issues=await page.evaluate(regression.inspectWidth);
        if(issues.length)((log.widths??={})[name]??={})[width]=issues;
      }
      const file=name+'-'+width+'x'+height+'.jpg';
      const bytes=await page.screenshot({type:'jpeg',quality:87,path:dir+'/'+file,timeout:6000});
      if(process.env.CAMPUS_PHASE4 && vite && ['post','erp','checks','stabilize'].includes(phase25)){
        (log.geometry??={})[file]=await page.evaluate(require('./phase4.cjs').geometry)
      }
      item.images.push({file,sha256:digest(bytes)});
    }
    await page.setViewportSize({width:1440,height:900});
    flush();
  }
  const extra=[screens[0],screens[5]];
  async function click(selector,name,condition) {
    try {
      if(extras) await page.locator(selector).first().press('Enter');
      else await page.locator(selector).first().click({timeout:2400});
      await page.waitForTimeout(370);
      if(condition) await page.locator(condition).first().waitFor({state:'visible',timeout:800});
      await capture(name,post || extras || role==='LIBRARIAN' && name.includes('Modal')?screens:extra);
    } catch(e) {log.unavailable.push(name+' '+safe(e.message.split('\n')[0]));}
    if(await page.locator('#pams-add-book-modal').count()) await page.locator('#pams-add-book-modal button').first().click();
    if(await page.locator('#global-modal-backdrop.active').count()) await page.locator('.btn-close-modal').first().click({timeout:1000});
    await page.keyboard.press('Escape');
  }
  try{
    if(phase25==='shell') {
      await page.addInitScript(()=>{
        document.addEventListener('DOMContentLoaded',()=>{
          window.startupChildren=document.querySelector('#app').childElementCount;
          window.transitions=[];
          new MutationObserver(()=>{
            const state=document.getElementById('login-form')?'login':window.App?._renderedView;
            if(state && window.transitions.at(-1)!==state)window.transitions.push(state);
          }).observe(document.getElementById('app'),{childList:true,subtree:true});
        },{once:true});
      });
    }
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#login-email');
    log.checks.uat=await page.evaluate(()=>window.PAMS_CONFIG.LOCAL_UAT_MODE && firebase.app().options.projectId==='demo-campusone' && firebase.apps.length===1 && !PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY && !FirebaseService.storage);
    assert.equal(log.checks.uat,true);
    if(phase25==='shell'){
      assert.ok(vite);
      step='shell';
      await require('./shell33a.cjs')({page,role,account,password,log,flush,starts:()=>starts});
      return;
    }
    if((!phase25 || post) && role==='ADMIN' && !extras && !detail) await capture('login');
    if(phase25==='components'){
      assert.ok(vite)
      await require('./components33b.cjs').hold(page,role)
    }
    await page.fill('#login-email',account(role));
    await page.fill('#login-password',password);
    await page.click('#btn-login-submit');
    await page.waitForSelector('#view-container',{timeout:10000});
    if(phase25==='components')await require('./components33b.cjs').pending(page,role,log,seed)
    await page.waitForTimeout(3500);
    log.checks.signedIn=await page.evaluate(()=>authService.getCurrentRole());
    assert.equal(log.checks.signedIn,role);
    const routes=await page.evaluate(role=>[
      ...App.getNavigationForRole(role).map(x=>x.id),'change-password',
      ...(role==='STUDENT'?['mark-attendance']:[]),
      ...(role==='ADMIN'?Array.from(document.querySelectorAll('a[href^="#/admin-category/"]'),a=>a.hash.slice(2)):[])
    ],role);
    log.routes=routes;
    if(phase25==='records')return await require('./records4.cjs')({page,role,log,seed,account,flush})
    if(phase25==='reopen')return await require('./phase4.cjs').reopen({page,log,flush})
    if(phase25==='independent'){
      step='independent'
      return await require('./phase4.cjs').check({page,role,log,routes,account,password,flush})
    }
    if(process.env.AUDIT34)return await require('./audit34.cjs')({page,role,log,routes})
    if(phase25==='integrations')return await require('./integrations34.cjs')({page,role,log})
    console.log(role,'login OK, routes',routes.length);
    if(phase25==='before' || phase25==='measure'){
      await regression.measure({page,role,routes:routes.filter(id=>!id.startsWith('admin-category/') && (phase25==='measure' || !loopRisks.includes(id))),log,flush});
      return;
    }
    if(phase25==='components'){
      step='components'
      await require('./components33b.cjs').check({page,role,log,seed,capture})
      return
    }
    if(phase25==='erp' && ['library','lms','resources'].includes(process.env.ERP_GROUP))return await require('./modules33d.cjs')({page,role,log,capture,seed,vite})
    if(phase25==='erp')return await require('./erp33c.cjs')({page,role,log,capture,seed})
    if(phase25==='collapsed'){
      assert.equal(role,'FACULTY')
      await page.evaluate(()=>App.toggleSidebar())
      await delay(650)
      await capture('collapsed',[[1440,900]])
      return
    }
    if(phase25==='settled'){
      // Additional comparisons after the existing 200ms transitions complete.
      // Do not alter the timing or output directories of the primary sweep.
      const resize=async (name,from,width,height)=>{
        await page.setViewportSize({width:from,height:800})
        await delay(450)
        await page.setViewportSize({width,height})
        await delay(650)
        await capture(name,[[width,height]])
      }
      if(role==='ADMIN'){
        await resize('dashboard',1920,1366,768)
        await page.evaluate(()=>App.navigateTo('attendance-history'))
        await page.waitForSelector('.filter-group select')
        await resize('attendance-history',1024,768,1024)
        await page.evaluate(()=>App.navigateTo('admin-category/system-administration'))
        await page.waitForSelector('.admin-category-view')
        await resize('admin-category-system-administration',1024,768,1024)
        await page.evaluate(()=>App.navigateTo('reports'))
        await page.waitForTimeout(900)
        await page.locator('[onclick*="generateReport"],[data-action="ReportsView.generateReport"]').first().click()
        await page.waitForTimeout(3800)
        await resize('reports-generated',1920,1366,768)
      }else{
        const [uid,period]=await page.evaluate(()=>[firebase.auth().currentUser.uid,PAMS_CONFIG.ACADEMIC_YEAR||'2026-27'])
        await seed('leaveBalances/'+uid+'_'+period,{facultyUid:uid,periodKey:period,categories:{CL:{remaining:3,entitlement:5,used:2}}})
        await page.evaluate(()=>App.navigateTo('leave-management'))
        await page.getByRole('button',{name:'Leave Balance',exact:true}).click()
        await page.getByText('3 / 5',{exact:true}).waitFor()
        await resize('balance-current',360,1440,900)
      }
      assert.deepEqual(Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED')),[])
      assert.ok(!log.widths)
      return
    }
    if(phase25==='updates'){
      assert.ok(vite)
      step='updates'
      await require('./updates33a.cjs')({page,role,log,seed})
      return
    }
    if(phase25==='foundation'){
      assert.ok(vite);
      step='foundation';
      await require('./foundation.cjs')({page,role,capture,log,starts:()=>starts});
      if(role==='ADMIN') await require('./session32.cjs')({page,account,password,log,starts:()=>starts});
      return;
    }
    if(phase25==='stabilize'){
      step='stabilization';
      await require('./phase26.cjs')({page,role,seed,log,capture,account,password,flush});
      return;
    }
    if(phase25==='checks'){
      await regression.targeted({page,role,routes,log,seed,capture,flush});
      return;
    }
    if(detail) {
      for(const route of ['departments','classes','subjects']){
        step=route;
        await page.evaluate(id=>App.navigateTo(id),route);
        await page.waitForTimeout(300);
        log.checks[route+'ReplacementsIn750ms']=await page.evaluate(()=>new Promise(resolve=>{
          let count=0;
          const observer=new MutationObserver(()=>count++);
          observer.observe(document.querySelector('#view-container'),{childList:true});
          setTimeout(()=>{observer.disconnect();resolve(count)},750);
        }));
        if(route==='departments' && !post){
          await page.evaluate(()=>document.querySelector('[data-action="DepartmentsView.openAddModal"],[onclick*="DepartmentsView.openAddModal"]').click());
          await page.locator('#add-dept-form').waitFor({state:'visible'});
          await capture('departments-openAddModal');
          await page.locator('.btn-close-modal').click();
        }
      }
      step='loading';
      await page.route('http://127.0.0.1:8080/**',async route=>{
        await delay(4500);
        if(!page.isClosed()) await route.fallback();
      });
      await page.goto(base+'#/students',{waitUntil:'domcontentloaded'});
      await page.getByText('Loading Students...', {exact:true}).first().waitFor();
      await capture('students-loading');
      return;
    }
    if(extras) {
      if(role==='ADMIN'){
        for(const [route,action] of [['departments','DepartmentsView.openAddModal'],['classes','ClassesView.openAddModal'],['timetable','TimetableView.openAddMasterModal']]){
          step=route;
          await page.evaluate(id=>App.navigateTo(id),route);
          await page.waitForTimeout(650);
          if(route==='timetable'){
            await page.locator('#tab-btn-weekly').press('Enter');
            await page.waitForTimeout(800);
            await capture('timetable-weekly');
          }
          await click('[data-action="'+action+'"],[onclick*="'+action+'"]',route+'-'+action.split('.')[1],'#global-modal-backdrop.active');
        }
        step='loading';
        const cdp=await context.newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:2000,downloadThroughput:-1,uploadThroughput:-1});
        await page.evaluate(()=>App.navigateTo('students'));
        await page.waitForTimeout(70);
        if(await page.getByText('Loading Students...', {exact:true}).count()) await capture('students-loading',extra);
        else log.unavailable.push('Student loading indicator expired before capture');
        await cdp.detach();
      }
      if(role==='STUDENT'){
        for(const section of ['courses','materials','assignments','videos','lab','quizzes']){
          step='section-'+section;
          await page.evaluate(id=>App.openStudentLmsSection(id),section);
          await page.waitForTimeout(550);
          await capture(step);
        }
        step='denied';
        await page.evaluate(()=>App.navigateTo('settings'));
        await page.waitForTimeout(400);
        await capture('settings-denied',extra);
      }
      for(const route of routes.filter(r=>loopRisks.includes(r))){
        step=route;
        const probe=log.probes[route]={replacements:0,stop:'timeout'};
        const tab=await context.newPage();
        let done;
        const stopped=new Promise(resolve=>{done=resolve});
        tab.on('console',m=>{
          if(m.text()==='baseline-render-limit'){probe.replacements=20;probe.stop='render limit';done();}
          else if(m.type()==='error')event('error',m.text());
        });
        tab.on('pageerror',e=>event('uncaught',e.message));
        tab.on('requestfailed',r=>event('requestfailed',label(new URL(r.url()))+' '+r.failure()?.errorText));
        tab.on('response',r=>{if(r.status()>=400)event('http',label(new URL(r.url()))+' '+r.status())});
        await tab.addInitScript(()=>{
          let changes=0;
          const observer=new MutationObserver(records=>{
            if(records.some(entry=>entry.target.id==='view-container' && entry.type==='childList') && ++changes===20){
              observer.disconnect();
              console.debug('baseline-render-limit');
            }
          });
          observer.observe(document,{childList:true,subtree:true});
        });
        await tab.goto(base+'#/'+route,{waitUntil:'commit'});
        await Promise.race([stopped,delay(3500)]);
        await tab.close();
        flush();
      }
      return;
    }
    if(vite && post){
      log.inactiveGlobals=await page.evaluate(()=>{
        window.inactiveViewCalls=[]
        const names=Object.keys(window).filter(k=>/View$/.test(k)&&typeof window[k]?.render==='function').sort()
        for(const k of names){
          for(const hook of ['render','afterRender']){
            const fn=window[k][hook]
            if(typeof fn==='function')window[k][hook]=function(...args){
              window.inactiveViewCalls.push(k+'.'+hook)
              return fn.apply(this,args)
            }
          }
        }
        return names
      })
    }
    for(const route of routes.filter(r=>post || !loopRisks.includes(r))){
      step=route;
      const name=route.replace('/','-');
      try{
        if(route!==routes[0]) {
          await page.evaluate(id=>App.navigateTo(id),route);
          await page.waitForTimeout(750);
        }
        assert.equal(await page.evaluate(()=>location.hash),'#/'+route);
        if(vite && post){
          const audit=await page.evaluate(files=>{
            const controllers=Object.keys(window).filter(k=>/View$/.test(k)&&typeof window[k]?.render==='function').sort()
            const snapshot=App.snapshot()
            const obsolete=['DashboardAdmin','DashboardStudent','DigitalLearningView','QuizView',
              'AdminLeaveView','FacultyLeaveView','LeaveApprovalView','MarkAttendanceView','ReportsView',
              'MidTermMarksView','ClassesView','SubjectsView','DepartmentsView','LogoComponent','QRScannerModal']
              .filter(key=>key in window)
            return {files,controllers,obsolete,calls:window.inactiveViewCalls,route:snapshot.route,react:Number.isInteger(snapshot.revision) && !('content' in snapshot),hosts:document.querySelectorAll('#view-container').length}
          },[...viewFiles].sort())
          ;(log.runtimeAudit??=[]).push(audit)
          assert.deepEqual([audit.route,audit.react,audit.hosts],[route,true,1])
          const inactive=[]
          assert.deepEqual(audit.files,inactive)
          assert.deepEqual(audit.obsolete,[])
          assert.deepEqual(audit.calls,[])
        }
        await capture(name);
        if(route===routes[0]){
          await click('button[aria-label^="Notifications ("]','notifications-menu','#pams-notif-dropdown');
          if(['ADMIN','STUDENT'].includes(role)){
            const prefix=role==='ADMIN'?'admin':'stu';
            await click('#'+prefix+'-profile-btn','profile-menu','#'+prefix+'-profile-dropdown');
          }
          if(role==='STUDENT'){
            await page.setViewportSize({width:390,height:844});
            await page.locator('button[aria-controls="sidebar"]').first().click();
            await capture('mobile-sidebar',[[390,844],[360,800]]);
            // capture() resets desktop width. Close the drawer at its mobile breakpoint.
            if(post)await page.setViewportSize({width:390,height:844});
            await page.evaluate(()=>{if(App.mobileSidebarOpen)App.toggleSidebar();App.switchStudentWorkspace('lms')});
            if(post){
              await page.setViewportSize({width:1440,height:900});
              assert.ok(await page.evaluate(()=>!document.body.classList.contains('sidebar-collapsed')));
            }
            await page.waitForTimeout(850);
            await capture('dashboard-lms');
            await page.evaluate(()=>App.openAttendanceFromLms());
            await page.waitForTimeout(500);
            await page.goBack({timeout:2500});
            await page.waitForTimeout(500);
            log.checks.lmsBack=await page.evaluate(()=>[App.currentView,App.getStudentWorkspace()]);
            await page.evaluate(()=>App.switchStudentWorkspace('erp'));
            await page.waitForTimeout(350);
          }
        }
        if(post && role==='STUDENT' && route==='digital-learning'){
          for(const section of ['courses','materials','assignments','videos','lab','quizzes']){
            await page.evaluate(id=>App.openStudentLmsSection(id),section);
            await delay(550);
            await capture('section-'+section);
          }
          await page.evaluate(()=>App.navigateTo('settings'));
          await delay(400);
          await capture('settings-denied',extra);
        }
        if(role==='ADMIN' || role==='LIBRARIAN'){
          const modals={students:['StudentsView.openAddModal','BulkImportModal.open','StudentsView.openPromotionModal'],
            faculty:['FacultyView.openAddModal','BulkImportModal.open'],'admin-management':['AdminManagementView.openAddModal'],
            departments:['DepartmentsView.openAddModal'],subjects:['SubjectsView.openAddModal'],classes:['ClassesView.openAddModal'],
            'library-books':['LibraryBooksView.openAddBookModal'],'exam-form-management':['ExamFormManagementView.openCreatePeriodModal'],
            timetable:['TimetableView.openAddExceptionModal'],'digital-learning':['DigitalLearningView.openUploadModal']};
          for(const action of modals[route]||[]) await click('[data-action="'+action+'"],[onclick*="'+action+'"]',name+'-'+action.split('.')[1],route==='library-books'?'#pams-add-book-modal':'#global-modal-backdrop.active');
          if(post && role==='ADMIN' && route==='timetable'){
            await page.locator('#tab-btn-weekly').press('Enter');
            await delay(800);
            await capture('timetable-weekly');
            await click('[onclick*="TimetableView.openAddMasterModal"],[data-action="TimetableView.openAddMasterModal"]','timetable-openAddMasterModal','#global-modal-backdrop.active');
          }
          if(route==='reports') await click('[onclick*="generateReport"],[data-action="ReportsView.generateReport"]','reports-generated');
        }
      } catch(e) {log.unavailable.push(name+' '+safe(e.message.split('\n')[0]));}
      flush();
    }
    step='refresh';
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForTimeout(1100);
    log.checks.refresh=await page.evaluate(()=>[authService.getCurrentRole(),location.hash,!!firebase.auth().currentUser]);
    step='logout';
    await page.evaluate(()=>App.logout());
    await page.locator('#modal-footer button').last().click();
    await page.waitForTimeout(650);
    log.checks.logout=await page.evaluate(()=>[!!document.querySelector('#login-email'),!localStorage.getItem('pas_session_user'),!firebase.auth().currentUser]);
    console.log(role,log.visits.length,'states',log.unavailable.length,'misses');
  } catch(e) {
    event('harness',e.message.split('\n')[0]); console.log(role,'failed',Object.keys(log.events).slice(-4),safe(e.stack?.split('\n').find(l=>l.includes('.cjs:'))));process.exitCode=1;
  } finally {flush();await context.close();}
}
async function run(){
  port = port || await allocatePort(0);
  origin = 'http://127.0.0.1:'+port;
  base = origin+'/?uat=1';
  const http=vite?spawn(process.execPath,['node_modules/vite/bin/vite.js',...(vite==='preview'?['preview']:[]),'--port',String(port),'--strictPort'],{stdio:'inherit'}):require('node:http').createServer((req,res)=>{
    const file=new URL(req.url,origin).pathname.slice(1)||'index.html'
    if(req.method!=='GET'||!reference.has(file)){res.writeHead(404);res.end();return}
    const types={js:'application/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg'}
    res.setHeader('Content-Type',types[file.split('.').pop()])
    res.end(reference.get(file))
  }).listen(port,'127.0.0.1');
  const worker=spawn(process.execPath,['--require','./tests/migration/guard.cjs','tests/uat_local_worker.mjs'],{stdio:'ignore',env:{...process.env,UAT_WORKER_PORT:'8787'}});
  let browser;
  try {
    if(observe)shellWithProbes=await (await import('./probes34.mjs')).instrumentedShell()
    await fixtures();
    if(vite){
      for(let i=0;i<50;i++){
        const response=await emulator(base,{redirect:'error'}).catch(()=>null);
        if(response){
          assert.equal(response.status,200);
          assert.ok((await response.text()).includes('js/utils/campusone.js'));
          break;
        }
        assert.ok(i<49,'Vite startup timed out');
        await delay(100);
      }
    }
    const health=await emulator('http://127.0.0.1:8787/health',{redirect:'error'});
    assert.equal((await health.json()).projectId,'demo-campusone');
    browser=await chromium.launch({executablePath:resolveChromePath(),headless:true,
      args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
    safety.browser=browser.version();
    const erpRoles={
      resources:['ADMIN','STUDENT'],files:['ADMIN','STUDENT'],library:['STUDENT','LIBRARIAN'],lms:['ADMIN','FACULTY','STUDENT','LAB_ASSISTANT'],
      review:roles,visual:roles,navigation:['ADMIN','LAB_ASSISTANT','STUDENT','FACULTY'],
      parity:['ADMIN','FACULTY','STUDENT'],marks:['ADMIN','STUDENT','FACULTY'],
      exam:['STUDENT'],lab:['LAB_ASSISTANT','ADMIN'],leave:['FACULTY','ADMIN']
    }
    const queue=phase25==='records'?['ADMIN','STUDENT']:phase25==='reopen'?['ADMIN']:phase25==='erp'?(erpRoles[process.env.ERP_GROUP]||['ADMIN']).slice():phase25==='collapsed'?['FACULTY']:phase25==='settled'?['ADMIN','FACULTY']:phase25==='updates'?['ADMIN','STUDENT','LIBRARIAN']:phase25==='shell'?['ADMIN','STUDENT']:phase25==='stabilize'?['STUDENT','FACULTY','ADMIN']:detail?['ADMIN']:roles.filter(r=>!supplement || r!=='LAB_ASSISTANT');
    if((post || phase25==='foundation' || phase25==='components') && process.env.CAPTURE_ROLE){
      assert.ok(queue.includes(process.env.CAPTURE_ROLE));
      queue.splice(0,queue.length,process.env.CAPTURE_ROLE);
    }
    if(['erp','independent','records'].includes(phase25) && process.env.CAPTURE_ROLE){
      const retry=process.env.CAPTURE_ROLE.split(',')
      for(const role of retry)assert.ok(queue.includes(role))
      queue.splice(0,queue.length,...retry)
    }
    // Stabilization cases change roster and academic fixtures between roles.
    const workers=process.env.CAPTURE_ROLE?[1]:phase25==='independent'?[1,2]:phase25==='erp'?(vite&&['visual','navigation'].includes(process.env.ERP_GROUP)?[1,2,3]:[1]):post && !detail?[1,2,3]:phase25==='stabilize' || vite?[1]:[1,2];
    await Promise.all(workers.map(async(_,i)=>{if(i)await delay(1500*i);while(queue.length && (!process.exitCode || ["checks","stabilize","components","independent","records"].includes(phase25) || process.env.ERP_GROUP==='lms'))await exercise(browser,queue.shift())}));
    if((post || phase25==='foundation' || phase25==='components') && process.env.CAPTURE_ROLE){
      const all=JSON.parse(fs.readFileSync(out+'/browser.json','utf8'));
      assert.deepEqual({...safety,assets:{...all.assets,...safety.assets}},all);
    }
    else fs.writeFileSync(out+(detail?'/browser-details.json':supplement?'/browser-additional.json':'/browser.json'),JSON.stringify(safety,null,2)+'\n');
  } finally {if(vite)http.kill();else http.close(); worker.kill(); await browser?.close();}
}
run().catch(e=>{console.error(safe(e.message));process.exitCode=1});
