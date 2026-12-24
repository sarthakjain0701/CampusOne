// All fixtures are disposable and use the same guarded emulator connection as Phase 2.
const assert=require('node:assert/strict');
module.exports=async function({page,role,seed,log,capture,account,password,flush}){
  const uid=await page.evaluate(()=>firebase.auth().currentUser.uid);
  const email=account(role);
  const results=log.stabilization={};
  async function test(name,fn){
    try{await fn();results[name]=true;}
    catch(e){results[name]=false;console.error(name,e.message.slice(0,160),e.stack.split('\n').find(s=>s.includes('phase26.cjs')));process.exitCode=1}
    flush();
  }
  const visit=async id=>{
    await page.evaluate(id=>App.navigateTo(id),id);
    await page.waitForFunction(id=>App._renderedView===id,id);
    await page.waitForTimeout(500);
  };
  if(role==='FACULTY'){
    const period=await page.evaluate(()=>PAMS_CONFIG.ACADEMIC_YEAR||'2026-27');
    await test('missing balance stays uninitialized',async()=>{
      await seed('leaveBalances/'+uid+'_previous',{facultyUid:uid,periodKey:'previous'});
      await visit('leave-management');
      await page.getByRole('button',{name:'Leave Balance',exact:true}).click();
      await page.getByText(/No leave balance initialized/).waitFor();
      assert.deepEqual(await page.evaluate(()=>[FacultyLeaveView.state.balance,FacultyLeaveView.state.error]),[null,null]);
      await capture('balance-missing');
    });
    await test('current period and existing entitlement',async()=>{
      await seed('leaveBalances/'+uid+'_'+period,{facultyUid:uid,periodKey:period,categories:{CL:{remaining:3,entitlement:5,used:2}}});
      await page.evaluate(()=>FacultyLeaveView.loadData());
      await page.getByText('3 / 5',{exact:true}).waitFor();
      assert.match(await page.innerText('#view-container'),/Used: 2/);
      await capture('balance-current');
    });
    await test('other faculty balances denied',async()=>{
      await assert.rejects(page.evaluate(()=>LeaveService.getLeaveBalance('other')),/permission|evaluation error/i);
    });
  }
  if(role==='STUDENT'){
    const common={programme:'ALL',department:'CSE',semester:2,section:'A',subjectId:'SUB001',
      status:'PUBLISHED',allowCohortFallback:true,version:1,deadlineEpochMs:Date.now()+86400000,questions:[],totalMarks:5};
    const quiz=(id,override={})=>seed('quizzes/'+id,{...common,title:id,quizId:id,...override});
    await quiz('graded');
    await quiz('open',{section:'ALL',programme:'B.Tech'});
    await quiz('expired',{deadlineEpochMs:Date.now()-86400000});
    await quiz('differentSection',{section:'B'});
    await quiz('differentProgramme',{programme:'BBA'});
    await quiz('private',{allowCohortFallback:false,subjectId:'SUB004'});
    await quiz('draft',{status:'DRAFT'});
    await seed('quizSubmissions/graded_'+uid,{quizId:'graded',studentUid:uid,studentEmail:email,status:'GRADED',score:4,totalMarks:5});
    await seed('quizSubmissions/open_peer',{quizId:'open',studentUid:'peer',studentEmail:'peer@example.invalid',status:'GRADED'});
    await seed('quizAnswerKeys/open',{quizId:'open'});
    await test('eligible list, history and deadlines',async()=>{
      await visit('quizzes');
      await page.getByText('View Submission',{exact:true}).waitFor();
      assert.deepEqual(await page.evaluate(()=>QuizView.state.quizzes.map(q=>q.quizId).sort()),['expired','graded','open']);
      assert.deepEqual(await page.evaluate(()=>Object.keys(QuizView.state.submissionsMap)),['graded']);
      assert.equal(await page.getByText('Attempt Quiz',{exact:true}).count(),1);
      assert.match(await page.innerText('#view-container'),/QUIZ IS OVER/);
      await capture('quizzes-cohort');
      await page.getByText('View Submission',{exact:true}).click();
      assert.equal(await page.evaluate(()=>QuizView.state.activeSubmission.score),4);
    });
    await test('Firestore submission is immutable',async()=>{
      const result=await page.evaluate(async()=>{
        const config=window.PAMS_CONFIG;
        if(!config.LOCAL_UAT_MODE || firebase.app().options.projectId!=='demo-campusone')throw Error('Expected local UAT');
        const worker=config.QUIZ_WORKER_URL;
        config.QUIZ_WORKER_URL='';
        try{
          await QuizService.submitQuizAttempt('open',{});
          let duplicate;
          try{await QuizService.submitQuizAttempt('open',{q:1})}catch(e){duplicate=e.message}
          const own=await QuizService.getMySubmission('open');
          return [own.status,own.answers,duplicate];
        }finally{config.QUIZ_WORKER_URL=worker}
      });
      assert.deepEqual(result,['SUBMITTED_PENDING_GRADE',{},'You have already submitted this quiz.']);
    });
    await test('peer, answer key and ineligible reads denied',async()=>{
      for(const path of ['quizSubmissions/open_peer','quizAnswerKeys/open','quizzes/differentSection','quizzes/private']){
        await assert.rejects(page.evaluate(path=>FirebaseService.db.doc(path).get(),path),/permission|evaluation error/i);
      }
    });
    await test('explicit enrollment across subject batches',async()=>{
      await seed('authorizedUsers/'+email,{uid,email,name:'Demo STUDENT',role,status:'ACTIVE',semester:2,section:'A',department:'CSE',
        programme:'B.Tech',classId:'CLS001',enrolledSubjects:['SUB005','SUB006','SUB007','SUB004']});
      assert.deepEqual(await page.evaluate(async()=>(await QuizService.getQuizzesForStudent()).map(q=>q.quizId)),['private']);
    });
    await test('student academic writes fail without mock changes',async()=>{
      const denied=await page.evaluate(async()=>{
        const before=JSON.stringify([MOCK_DATA.subjects,MOCK_DATA.classes,MOCK_DATA.departments]);
        const results=await Promise.allSettled([subjectService.addSubject({name:'Denied',code:'DN'}),classService.addClass({name:'Denied'}),departmentService.addDepartment({name:'Denied',code:'DN'})]);
        return results.every(r=>r.status==='rejected' && r.reason.code==='permission-denied') && before===JSON.stringify([MOCK_DATA.subjects,MOCK_DATA.classes,MOCK_DATA.departments]);
      });
      assert.ok(denied);
    });
    await test('logout clears private quiz state',async()=>{
      assert.equal(await page.evaluate(()=>QuizView.state.activeSubmission.score),4);
      await page.evaluate(()=>App.logout());
      await page.locator('#modal-footer button').last().click();
      await page.waitForSelector('#login-email');
      assert.deepEqual(await page.evaluate(()=>[QuizView.state.mode,QuizView.state.activeSubmission,QuizView.state.submissionsMap,QuizView.state.quizzes]),['list',null,{},[]]);
    });
  }
  if(role==='ADMIN'){
    const get=()=>page.evaluate(async()=>{
      const all=await Promise.all([departmentService.getDepartmentsFromFirestore(),classService.getClassesFromFirestore(),subjectService.getSubjectsFromFirestore()]);
      return all.map(list=>list.filter(x=>x.name.startsWith('TEST26')).map(x=>[x.id,x.status]));
    });
    let ids;
    await test('create department class and subject',async()=>{
      ids=await page.evaluate(async()=>{
        const d=await departmentService.addDepartment({name:'TEST26 Department',code:'T26'});
        const c=await classService.addClass({name:'TEST26-A',department:d.name,section:'A',semester:2});
        const s=await subjectService.addSubject({name:'TEST26 Course',code:'T2601',department:d.name,semester:2,credits:4});
        return [d.id,c.id,s.id];
      });
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForSelector('#view-container');
      assert.deepEqual(await get(),ids.map(id=>[[id,'ACTIVE']]));
      // The restored dashboard also reads five collections in sequence.
      // Verify completion before the next test revokes its credentials.
      await page.waitForFunction(()=>DashboardAdmin._hasLoaded && !DashboardAdmin._isFetching,
        undefined,{timeout:10000});
      assert.equal(await page.evaluate(()=>DashboardAdmin.error),null);
    });
    await test('update, logout and login persistence',async()=>{
      await page.evaluate(async([d,c,s])=>{
        await Promise.all([departmentService.updateDepartment(d,{status:'INACTIVE'}),classService.updateClass(c,{status:'INACTIVE'}),subjectService.updateSubject(s,{status:'INACTIVE'})]);
        App.logout();
      },ids);
      await page.locator('#modal-footer button').last().click();
      await page.fill('#login-email',email);
      await page.fill('#login-password',password);
      await page.click('#btn-login-submit');
      await page.waitForSelector('#view-container',{timeout:10000});
      assert.deepEqual(await get(),ids.map(id=>[[id,'INACTIVE']]));
      await visit('classes');
      await page.getByText('TEST26-A',{exact:true}).waitFor();
      await page.waitForSelector('#toast-container .toast',{state:'detached'});
      await capture('classes-persistent');
    });
    await test('assignment selectors use persisted IDs',async()=>{
      await visit('assignments');
      await page.waitForSelector('#asgn-cls-id option[value="'+ids[1]+'"]',{state:'attached'});
      assert.equal(await page.locator('#asgn-sub-id option[value="'+ids[2]+'"]').count(),1);
    });
    await test('preserve linked records',async()=>{
      await assert.rejects(page.evaluate(id=>departmentService.deleteDepartment(id),ids[0]),/still in use/);
      await assert.rejects(page.evaluate(()=>departmentService.deleteDepartment('CSE')),/still in use/);
      await seed('assignments/link26',{subjectId:'SUB001',classId:'CLS001',status:'ACTIVE',facultyId:'demo'});
      await assert.rejects(page.evaluate(()=>subjectService.deleteSubject('SUB001')),/still in use/);
      await assert.rejects(page.evaluate(()=>classService.deleteClass('CLS001')),/still in use/);
    });
    await test('delete and reload',async()=>{
      await page.evaluate(async([d,c,s])=>{
        await classService.deleteClass(c);
        await subjectService.deleteSubject(s);
        await departmentService.deleteDepartment(d);
      },ids);
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForSelector('#view-container');
      assert.deepEqual(await get(),[[],[],[]]);
    });
  }
};
