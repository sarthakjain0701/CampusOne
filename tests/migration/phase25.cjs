const assert = require('node:assert/strict');
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));

function inspectWidth(){
  const issues=new Set();
  const label=el=>el.id?'#'+el.id:el.tagName.toLowerCase()+[...el.classList].slice(0,2).map(x=>'.'+x).join('');
  const root=document.querySelector('#app');
  if(document.documentElement.scrollWidth>innerWidth+1)issues.add('document');
  for(const el of document.querySelectorAll('#app *,#global-modal-backdrop.active *,#pams-add-book-modal *')){
    const r=el.getBoundingClientRect();
    if(!r.width || !r.height || el.closest('.sidebar:not(.mobile-open),.login-blob,[hidden]') || getComputedStyle(el).visibility==='hidden')continue;
    if(r.left>=-1 && r.right<=innerWidth+1)continue;
    let p=el.parentElement;
    while(p && p!==root && !(['scroll','auto'].includes(getComputedStyle(p).overflowX) && p.scrollWidth>p.clientWidth+1 && p.getBoundingClientRect().right<=innerWidth+1 && p.getBoundingClientRect().left>=-1))p=p.parentElement;
    if(p && p!==root && p.matches('.table-container, [class*="table"], [class*="scroll"], [class*="tabs"], [style*="overflow-x"], pre'))continue;
    if(!el.parentElement || el.parentElement.getBoundingClientRect().right>innerWidth+1 && !el.matches('button,input,select,a'))continue;
    issues.add(label(el.parentElement)+' > '+label(el)+' '+Math.round(r.left)+'..'+Math.round(r.right));
    if(issues.size===8)break;
  }
  return [...issues];
}
async function measure({page,role,routes,log,flush}){
  log.widths={};
  for(const id of routes){
    await page.evaluate(id=>App.navigateTo(id),id);
    await delay(420);
    if(id==='reports'){
      await page.locator('[onclick*="generateReport"],[data-action="ReportsView.generateReport"]').first().click();
      await delay(220);
    }
    for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768]]){
      await page.setViewportSize({width,height});
      if(width===360)await delay(260);
      const problems=await page.evaluate(inspectWidth);
      if(problems.length) (log.widths[id]??={})[width]=problems;
    }
    flush();
  }
}
module.exports={measure,inspectWidth};

// Exercise the real controllers and SDK in separate disposable browser contexts.
const loaders={
  quizzes:['QuizView','QuizService','syncServerTime'],
  'admin-leave-management':['AdminLeaveView','LeaveService','getAllApplicationsForAdmin'],
  'leave-management':['FacultyLeaveView','LeaveService','getMyApplications'],
  'leave-approvals':['LeaveApprovalView','LeaveService','getApprovalQueueForUser'],
  departments:['DepartmentsView','departmentService','getDepartmentsFromFirestore'],
  classes:['ClassesView','classService','getClassesFromFirestore'],
  subjects:['SubjectsView','subjectService','getSubjectsFromFirestore']
};
async function lifecycle(page,id){
  const [view,service,method]=loaders[id];
  await page.evaluate(({id,service,method})=>{
    const original=window[service][method];
    window.calls=0;
    window[service][method]=function(...args){window.calls++;return original.apply(this,args)};
    window.restore=()=>{window[service][method]=original};
    App.navigateTo(id);
  },{id,service,method});
  await page.waitForFunction(v=>window.calls>0 && !(window[v].state?.loading || window[v]._isLoading),view);
  const result=await page.evaluate(async ([v,id])=>{
    await App.renderCurrentView();
    let count=0;
    const before=RealtimeSyncService.getDiagnostics().activeCount;
    const observer=new MutationObserver(()=>count++);
    observer.observe(document.querySelector('#view-container'),{childList:true});
    await new Promise(r=>setTimeout(r,800));
    observer.disconnect();
    const controller=window[v],first=window.calls;
    if(controller.loadData)await Promise.all([controller.loadData(),controller.loadData()]);
    const after=window.calls;
    let detached=0;
    RealtimeSyncService.registerListener('test-navigation',()=>()=>{detached++},{scope:'VIEW',viewId:App.currentView});
    App.navigateTo('profile');
    await new Promise(r=>setTimeout(r,300));
    const clean=detached===1 && !RealtimeSyncService.getDiagnostics().activeKeys.includes('test-navigation');
    App.navigateTo(id);
    return {count,first,after,clean,before,error:controller.state?.error};
  },[view,id]);
  await page.waitForFunction(v=>window.calls>0 && !(window[v].state?.loading || window[v]._isLoading),view);
  await delay(500);
  const [calls,active]=await page.evaluate(()=>{window.restore();return [window.calls,RealtimeSyncService.getDiagnostics().activeCount]});
  assert.equal(result.count,0);
  assert.equal(result.first,1);
  assert.equal(result.after,id.includes('leave')||id==='quizzes'?2:1);
  assert.equal(calls,result.after+1);
  assert.equal(result.clean,true);
  assert.equal(result.before,active);
  if(result.error)console.log(id,result.error.slice(0,150));
  return {replacements:result.count,entryCalls:result.first,refreshCalls:result.after-1,returnCalls:calls-result.after,active,detached:true,dataError:!!result.error};
}

async function reports(page,test,capture){
  await page.evaluate(()=>{
    const common={department:'Demo',section:'A',semester:2,classId:'R1',academicYear:'2026-27'};
    DataStore.set('DEPARTMENTS',[{name:'Demo',code:'D'}]);
    DataStore.set('CLASSES',[{...common,id:'R1',name:'Demo A'}]);
    DataStore.set('SUBJECTS',[{id:'S1',code:'D101',name:'Demo subject'}]);
    DataStore.set('ASSIGNMENTS',[{classId:'R1',subjectId:'S1'}]);
    DataStore.set('STUDENTS',['One','Two'].map(name=>({...common,id:name,name,registrationNumber:'Demo'+name})));
    DataStore.set('ATTENDANCE',['One','Two'].flatMap(studentId=>[1,2].map(day=>({
      studentId,subjectId:'S1',classId:'R1',date:'2026-03-0'+day,status:day===2 && studentId==='One'?'ABSENT':'PRESENT'
    }))));
    App.navigateTo('reports');
  });
  const generate=()=>page.click('[onclick="ReportsView.generateReport()"],[data-action="ReportsView.generateReport"]');
  await test('report validation',async()=>{
    await generate();
    await page.getByText(/Please select at least a Section/).waitFor();
  });
  for(const low of [false,true]){
    await test((low?'low':'group')+' report and CSV',async()=>{
      for(const [key,value] of Object.entries({type:low?'low-attendance':'attendance',year:'2026-27',dept:'Demo',semester:'2',section:'R1',subject:'S1'}))
        await page.selectOption('#rpt-'+key,value);
      await page.fill('#rpt-date-from','2026-03-01');
      await page.fill('#rpt-date-to','2026-03-02');
      await generate();
      await page.waitForFunction(low=>ReportsView.state.mode==='results' && !!ReportsView.state.reportData.isLowAttendance===low,low);
      assert.equal(await page.locator('#rpt-results-area tbody tr').count(),low?1:2);
      assert.equal(await page.locator('#rpt-results-area canvas').count(),2);
      assert.deepEqual(await page.evaluate(()=>ReportsView.state.chartInstance.data.datasets[0].data),[100,50]);
      assert.deepEqual(await page.evaluate(()=>ReportsView.state.distChartInstance.data.datasets[0].data),[1,0,0,1]);
      await page.locator('.toast').first().waitFor({state:'detached',timeout:5000});
      await capture(low?'reports-low':'reports-group');
      const pending=page.waitForEvent('download');
      await page.click('[onclick="ReportsView.exportCSV()"],[data-action="ReportsView.exportCSV"]');
      const download=await pending;
      assert.match(download.suggestedFilename(),/^PAMS_Report_.*\.csv$/);
      const chunks=[];
      for await(const chunk of await download.createReadStream())chunks.push(chunk);
      const csv=Buffer.concat(chunks).toString();
      assert.match(csv,/Subject: D101 — Demo subject/);
      assert.match(csv,/Period: 2026-03-01 to 2026-03-02/);
      assert.ok(csv.includes('"DemoOne","One","Demo","A",2,1,1,2,50%,'));
      assert.equal(csv.includes('"DemoTwo","Two","Demo","A",2,2,0,2,100%,'),!low);
      assert.ok(csv.includes('Total Students,'+(low?1:2)));
      assert.match(csv,/Average Attendance,75%/);
      assert.match(csv,/Low Attendance \(<75%\),1/);
      return {dataRows:low?1:2,bytes:Buffer.byteLength(csv)};
    });
  }
  await test('individual report',async()=>{
    await page.fill('#rpt-reg-search','DemoOne');
    await page.press('#rpt-reg-search','Enter');
    await page.waitForFunction(()=>ReportsView.state.mode==='student-results');
    const row=await page.innerText('#rpt-results-area tbody');
    assert.match(row,/D101/);
    assert.match(row,/50%/);
    await page.locator('.toast').first().waitFor({state:'detached',timeout:5000});
    await capture('reports-individual');
  });
}

async function targeted({page,role,routes,log,seed,capture,flush}){
  const results=log.regressions={};
  async function test(name,fn){
    try{results[name]={passed:true,details:await fn()};}
    catch(e){results[name]={passed:false,reason:e.message.match(/evaluation error at L[0-9]+/)?.[0] || e.name};process.exitCode=1;console.log(role,name,e.message.slice(0,200),e.stack.split('\n').find(l=>l.includes('phase25.cjs')))}
    flush();
  }
  if(role==='FACULTY'){
    const [facultyUid,period]=await page.evaluate(()=>[firebase.auth().currentUser.uid,PAMS_CONFIG.ACADEMIC_YEAR || '2026-27']);
    await seed('leaveBalances/'+facultyUid+'_'+period,{facultyUid,periodKey:period});
  }
  for(const id of routes.filter(id=>loaders[id])){
    if(id==='quizzes' || id.includes('leave')){
      await test(id+' direct hash',async()=>{
        await page.evaluate(id=>history.replaceState(null,'','#/'+id),id);
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(([id,view])=>App.currentView===id && App._renderedView===id && !window[view].state.loading,[id,loaders[id][0]]);
        await delay(1300);
        assert.equal(await page.evaluate(()=>App.currentView),id);
        const replacements=await page.evaluate(()=>new Promise(resolve=>{
          let n=0;
          const observer=new MutationObserver(()=>n++);
          observer.observe(document.querySelector('#view-container'),{childList:true});
          setTimeout(()=>{observer.disconnect();resolve(n)},800);
        }));
        assert.equal(replacements,0);
        await page.evaluate(()=>App.navigateTo('profile'));
        await delay(350);
        return {replacements};
      });
    }
    await test(id+' lifecycle',()=>lifecycle(page,id));
    const entry=results[id+' lifecycle'].details;
    if(id==='quizzes' || id.includes('leave')){
      await test(id+' data access',async()=>{
        assert.ok(entry);
        const error=await page.evaluate(v=>window[v].state.error,loaders[id][0]);
        assert.ok(!error,error);
      });
    }
    if(id==='leave-management')await capture('leave-with-balance');
  }
  if(role==='ADMIN'){
    await test('subject add and refresh',async()=>{
      await page.evaluate(()=>App.navigateTo('subjects'));
      await page.getByText('Demo Subject',{exact:true}).waitFor();
      await page.click('[data-action="SubjectsView.openAddModal"],[onclick*="SubjectsView.openAddModal"]');
      await page.fill('#m-sub-code','TEST25');
      await page.fill('#m-sub-name','Regression subject');
      await page.selectOption('#m-sub-dept','Computer Science');
      await page.selectOption('#m-sub-sem','2');
      await page.click('#modal-footer button:last-child');
      await page.getByText('Regression subject',{exact:true}).waitFor();
      await delay(850);
      assert.equal(await page.getByText('Regression subject',{exact:true}).count(),1);
      assert.equal(await page.evaluate(()=>SubjectsView._isLoading),false);
    });
    await reports(page,test,capture);
  }
  if(role==='STUDENT')await test('own attendance, peer exclusion and read only',async()=>{
    const [uid,email]=await page.evaluate(()=>[firebase.auth().currentUser.uid,firebase.auth().currentUser.email]);
    const record={classId:'CLS001',subjectId:'SUB001',status:'PRESENT',date:'2026-03-01'};
    await seed('attendance/own',{...record,studentId:email,studentEmail:email});
    await seed('attendance/peer',{...record,studentId:'peer',studentEmail:'peer@example.invalid',status:'ABSENT'});
    await seed('attendance/uid',{...record,date:'2026-03-02',studentId:uid});
    await seed('attendance/legacy',{...record,date:'2026-03-03',studentId:'legacy',studentEmail:email});
    await page.evaluate(date=>App.navigateTo('mark-attendance',{date,mode:'EDIT'}),record.date);
    await page.locator('.status-badge.present').waitFor();
    assert.equal(await page.locator('#view-container tbody tr').count(),1);
    assert.match(await page.innerText('#view-container tbody'),/DEMO001/);
    assert.equal(await page.locator('#view-container button[onclick*="MarkAttendanceView"],#view-container button[data-action*="MarkAttendanceView"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>MarkAttendanceView.existingRecords.map(r=>r.id)),['own']);
    await capture('attendance-own');
    for(const [day,expected] of [[2,['uid']],[3,['legacy']],[4,[]]]){
      await page.fill('#sel-att-date','2026-03-0'+day);
      await page.waitForFunction(day=>MarkAttendanceView.selectedDate.endsWith(day) && !MarkAttendanceView.loading,String(day));
      assert.deepEqual(await page.evaluate(()=>MarkAttendanceView.existingRecords.map(r=>r.id)),expected);
    }
  });
  if(role==='LAB_ASSISTANT')await test('laboratory assignment, detail and selection',async()=>{
    await page.evaluate(()=>App.navigateTo('laboratory'));
    await page.getByText('No Laboratories Assigned',{exact:true}).waitFor();
    await page.evaluate(()=>App.navigateTo('profile'));
    const assistantId=await page.evaluate(()=>firebase.auth().currentUser.uid);
    await seed('laboratories/A',{name:'Demo lab',assistantId});
    await seed('laboratories/B',{name:'Second lab',assistantId});
    await seed('laboratories/C',{name:'Other lab',assistantId:'other'});
    await seed('laboratories/A/equipment/pc',{name:'Workstation',quantity:2});
    await seed('laboratories/A/instructions/i',{title:'Demo rules',content:'Read first'});
    for(const own of [true,false])await seed('labProblems/'+(own?'mine':'other'),{
      laboratoryName:'Demo lab',reportedByUid:own?assistantId:'other',category:'Hardware',title:own?'Replace cable':'Other ticket',status:'OPEN'});
    await page.evaluate(()=>App.navigateTo('laboratory'));
    await page.getByText('Workstation').waitFor();
    const text=await page.innerText('#view-container');
    assert.match(text,/Read first/);assert.match(text,/Replace cable/);assert.doesNotMatch(text,/Other lab|Other ticket/);
    await capture('laboratory-assigned');
    await page.getByText('Second lab',{exact:true}).click();
    await page.getByText(/No equipment recorded/).waitFor();
  });
  else await test('laboratory denied',async()=>{
    await page.evaluate(()=>{location.hash='#/laboratory'});
    await delay(400);
    assert.equal(await page.evaluate(()=>App.isRouteAllowed('laboratory',authService.getCurrentRole()) || App.currentView==='laboratory'),false);
    assert.doesNotMatch(await page.innerText('#view-container'),/No Laboratories Assigned|My Laboratories/);
  });
  if(['LAB_ASSISTANT','LIBRARIAN','FACULTY'].includes(role))await test('mobile navigation',async()=>{
    await page.setViewportSize({width:360,height:800});
    await page.click('.staff-menu');
    await page.waitForSelector('#sidebar.mobile-open');
    await page.locator('#sidebar .nav-item').first().click();
    await page.waitForSelector('#sidebar.mobile-open',{state:'detached'});
  });
}
module.exports.targeted=targeted;
