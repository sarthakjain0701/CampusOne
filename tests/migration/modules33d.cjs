const assert=require('node:assert/strict')
module.exports=async({page,role,log,capture,seed,vite})=>{
  assert.equal(await page.evaluate(()=>firebase.app().options.projectId),'demo-campusone')
  log.modules=[]
  // A mobile capture collapses the sidebar. Let the desktop transition
  // finish before clicking the next control or sampling its new layout.
  if(process.env.ERP_GROUP==='lms'){
    const sample=capture
    capture=async(name,matrix)=>{
      await page.waitForTimeout(500)
      ;(log.positions??={})[name]=await page.evaluate(()=>{
        const view=document.querySelector('#view-container')
        return [view.getBoundingClientRect().top,view.scrollTop,window.scrollY]
      })
      await sample(name,matrix)
      await page.waitForTimeout(500)
    }
  }
  const go=async route=>{
    await page.evaluate(r=>App.navigateTo(r),route)
    await page.waitForFunction(r=>App._renderedView===r,route)
    await page.waitForTimeout(850)
    assert.equal(await page.evaluate(()=>location.hash),'#/'+route)
    if(vite)assert.equal(await page.locator('#view-container [onclick],#view-container [onchange],#view-container [onsubmit]').count(),0)
    await capture(route,[[1366,768],[390,844]])
    log.modules.push(route)
  }
  const click=action=>page.locator('[data-action="'+action+'"],[onclick*="'+action+'"]').first().click()
  const submit=id=>page.click('#'+id+' button[type=submit]')
  const confirm=()=>page.locator('#modal-footer button').last().click()
  const rows=name=>page.evaluate(async name=>(await FirebaseService.db.collection(name).get({source:'server'})).docs.map(d=>({id:d.id,...d.data()})),name)
  if(process.env.ERP_GROUP==='resources')return resources({page,role,log,go,click,confirm,rows,seed})
  if(process.env.ERP_GROUP==='lms')return lms({page,role,log,capture,seed,vite,go,click,confirm,rows})
  if(role==='STUDENT'){
    await go('library')
    assert.match(await page.innerText('#view-container'),/Library Portal/i)
    return
  }
  for(const route of ['members','fines','reservations','reports','settings','circulation','books'])await go('library-'+route)
  if(!vite)return
  await click('LibraryBooksView.openAddBookModal')
  assert.equal(await page.locator('#pams-add-book-modal form').evaluate(f=>f.checkValidity()),false)
  for(const field of ['isbn','title','author','publisher'])await page.fill('#book-'+field,field==='isbn'?'9781234567890':'Test '+field)
  await page.selectOption('#book-category',{index:1})
  await page.locator('#pams-add-book-modal button[type=submit]').dblclick()
  await page.getByText('Test title',{exact:true}).first().waitFor()
  assert.equal((await rows('libraryBooks')).length,1)
  if(process.env.CAMPUS_PHASE4){
    const search=page.locator('#library-book-search')
    await search.pressSequentially('no-match-4')
    await page.getByText('No books found in the library catalog.').waitFor()
    await search.fill('')
    await search.pressSequentially('test')
    await page.getByText('Test title',{exact:true}).first().waitFor()
    assert.equal(await page.locator('#books-table tbody tr').count(),1)
    log.modules.push('catalog no match and case-normalized title prefix')
  }
  await click('LibraryBooksView.openAddCopiesModal')
  if(process.env.CAMPUS_PHASE4){
    for(const size of ['0','51']){
      await page.fill('#copy-count',size)
      assert.equal(await page.locator('#copy-count').evaluate(el=>el.checkValidity()),false)
    }
    assert.equal((await rows('libraryBookCopies')).length,0)
    log.modules.push('copy count bounds 1 through 50')
  }
  await page.fill('#copy-count','2')
  await page.locator('#pams-add-copy-modal button[type=submit]').dblclick()
  await page.locator('#pams-add-copy-modal').waitFor({state:'detached'})
  assert.equal((await rows('libraryBookCopies')).length,2)
  log.modules.push('catalog validation and two copies')
  await page.evaluate(()=>App.navigateTo('library-circulation'))
  await page.waitForFunction(()=>LibraryService.listeners.length===1)
  await click('LibraryCirculationView.openIssueModal')
  await page.fill('#issue-user-id','baseline.student@poornima.org')
  await page.selectOption('#issue-book-id',{index:1})
  await page.selectOption('#issue-copy-id',{index:1})
  await submit('pams-issue-book-modal')
  await page.getByText('Test title',{exact:true}).first().waitFor()
  const [loan]=await rows('libraryTransactions')
  assert.equal(loan.status,'ISSUED')
  assert.equal((await rows('libraryBooks'))[0].availableCopies,1)
  if(process.env.CAMPUS_PHASE4){
    const policy = await page.evaluate(loan=>{
      const due = LibraryPolicy.calcDueDate(new Date(loan.issueDate))
      const late = new Date(due)
      late.setDate(late.getDate()+3)
      return {due:due===loan.dueDate,limit:LibraryPolicy.MAX_BOOKS_PER_STUDENT,
        days:LibraryPolicy.ISSUE_DAYS,rate:LibraryPolicy.FINE_PER_DAY,
        onTime:LibraryPolicy.calculateOverdueFine(loan.issueDate,due,new Date(due)),
        late:LibraryPolicy.calculateOverdueFine(loan.issueDate,due,late)}
    },loan)
    assert.equal(policy.due,true)
    assert.deepEqual(policy.onTime,{overdueDays:0,fineAmount:0})
    assert.deepEqual(policy.late,{overdueDays:3,fineAmount:3*policy.rate})
    assert.equal(loan.userId,'baseline.student@poornima.org')
    await page.reload({waitUntil:'domcontentloaded'})
    await page.getByText('Test title',{exact:true}).first().waitFor({timeout:10000})
    assert.deepEqual(await rows('libraryTransactions'),[loan])
    assert.equal((await rows('libraryBooks'))[0].availableCopies,1)
    log.policy=policy
    log.modules.push('issued loan, member, stock after refresh and on-time versus three-day fine')
  }
  await click('LibraryCirculationView.processReissue')
  await confirm()
  await page.waitForFunction(async loan=>(await FirebaseService.db.doc('libraryTransactions/'+loan.id).get()).data().dueDate!==loan.dueDate,loan)
  await page.waitForTimeout(700)
  assert.ok(new Date((await rows('libraryTransactions'))[0].dueDate)>new Date(loan.dueDate))
  await click('LibraryCirculationView.processReturn')
  await confirm()
  await page.getByText('No active transactions.').waitFor()
  assert.equal((await rows('libraryTransactions'))[0].status,'RETURNED')
  assert.equal((await rows('libraryBooks'))[0].availableCopies,2)
  if(process.env.CAMPUS_PHASE4){
    const transactions=await rows('libraryTransactions')
    assert.equal(transactions.length,1)
    assert.equal(transactions[0].id,loan.id)
    assert.equal(transactions[0].fineAmount,0)
    log.modules.push('one returned transaction with original ID and zero fine')
  }
  log.modules.push('issue, reissue, return and stock')
  await page.evaluate(()=>App.navigateTo('library-settings'))
  await page.waitForFunction(()=>LibraryService.listeners.length===0)
  log.modules.push('one circulation listener on return and none after exit')
  await page.fill('#set-issue-period','12')
  await page.click('#save-settings-btn')
  await page.waitForFunction(()=>document.querySelector('#unsaved-badge').style.display==='none')
  assert.equal((await rows('librarySettings'))[0].issuePeriodDays,12)
  await click('LibrarySettingsView.resetToDefaults')
  await confirm()
  assert.equal(await page.inputValue('#set-issue-period'),'15')
  assert.equal((await rows('librarySettings'))[0].issuePeriodDays,12)
  log.modules.push('settings persistence and unsaved reset')
}

async function lms({page,role,log,capture,seed,vite,go,click,rows}){
  const student=role==='STUDENT',lab=role==='LAB_ASSISTANT'
  if(student){
    for(const type of ['NOTES','VIDEO','ASSIGNMENT','QUIZ'])
      await seed('learningResources/resource'+type,{title:'Demo '+type,subjectId:'SUB001',fileName:'handout.pdf',
        resourceType:type,status:'ACTIVE',description:'Synthetic preview',uploadedAt:'2026-12-01',dueDate:'2026-12-27'})
    await seed('quizzes/check',{title:'Practice',quizId:'check',programme:'ALL',department:'CSE',semester:2,section:'A',
      subjectId:'SUB001',status:'PUBLISHED',allowCohortFallback:true,version:1,deadlineEpochMs:Date.UTC(2098,0,1),
      questions:[{id:'q1',type:'MCQ',prompt:'Choose second',options:['One','Two'],marks:2}],totalMarks:2})
  }
  await go('digital-learning')
  if(student){
    await click('DigitalLearningView.openSubject')
    await page.getByText('Demo NOTES',{exact:true}).first().waitFor()
    await click('DigitalLearningView.clearSubject')
    await page.locator('.stu-lms-subtab').nth(2).click()
    await page.getByText('Demo ASSIGNMENT',{exact:true}).first().waitFor()
    await page.locator('input[placeholder="Search assignments by title or course..."]').waitFor()
    await page.waitForTimeout(400)
    log.assignmentText=await page.innerText('#view-container')
    await capture('assignment-list',[[1366,768],[390,844]])
    await click('DigitalLearningView.openResourceModal')
    await page.locator('#modal-body').getByText('Synthetic preview',{exact:true}).waitFor()
    await page.locator('.btn-close-modal').click()
    await page.waitForTimeout(350)
    assert.equal(await page.evaluate(()=>LearningResourceService.getReviewedResourceIds(authService.getCurrentUser()).has('resourceASSIGNMENT')),true)
    log.modules.push('subject lazy load, assignment preview and review')
  }else{
    const name=lab?'DigitalLearningLabAssistantView':'DigitalLearningView'
    await click(name+'.openUploadModal')
    const file=page.locator(lab?'#ul-file':'#res-file')
    await file.waitFor()
    await file.setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')})
    assert.equal(await file.evaluate(el=>el.files[0].name),'fixture.pdf')
    await page.locator('.btn-close-modal').click()
    await page.waitForTimeout(350)
    log.modules.push('local file selection and cancellation')
    if(lab){
      const search=page.locator('#view-container input[placeholder="Search materials..."]')
      await search.pressSequentially('demo')
      await click(name+'.filterCategory')
      assert.equal(await search.inputValue(),'')
      return
    }
  }
  await go('quizzes')
  if(student){
    const deadline=Date.UTC(2098,0,1)
    assert.deepEqual(await page.evaluate(deadline=>[deadline-1,deadline,deadline+1].map(t=>QuizService.isQuizExpired({deadlineEpochMs:deadline},t)),deadline),[false,true,true])
    assert.equal(await page.locator('[data-action="QuizView.openCreateQuiz"],[onclick*="QuizView.openCreateQuiz"]').count(),0)
    await click('QuizView.startAttempt')
    const choice=page.locator('input[name="q_q1"]').last()
    await choice.check()
    await page.evaluate(()=>App.renderCurrentView())
    await page.waitForTimeout(300)
    assert.equal(await choice.isChecked(),true)
    assert.equal(await page.locator('#view-container select').count(),0)
    if(vite)assert.equal(await page.evaluate(()=>Object.hasOwn(QuizView.state,'draftQuestions')),false)
    await capture('attempt',[[1366,768],[390,844]])
    if(!vite)return
    await page.evaluate(()=>{
      // Use the existing Firestore fallback with the isolated project.
      PAMS_CONFIG.QUIZ_WORKER_URL=''
      const submit=QuizService.submitQuizAttempt
      window.submits=0
      QuizService.submitQuizAttempt=function(...args){window.submits++;return submit.apply(this,args)}
    })
    await page.locator('[data-action="QuizView.submitAttempt"]').dblclick()
    await page.waitForFunction(()=>QuizView.state.mode==='result')
    assert.equal(await page.evaluate(()=>submits),1)
    assert.deepEqual(await page.evaluate(async()=>{
      const s=await QuizService.getMySubmission('check')
      return [s.status,s.answers,s.studentUid===firebase.auth().currentUser.uid,'score' in s]
    }),['SUBMITTED_PENDING_GRADE',{q1:1},true,false])
    log.modules.push('retained selection, single immutable submission, own pending status and no client score')
    await click('QuizView.backToList')
    await page.evaluate(()=>{
      const original=QuizService.getQuizzesForStudent
      window.quizReads=0
      const gate=new Promise(resolve=>{window.resumeList=resolve})
      QuizService.getQuizzesForStudent=async function(...args){
        quizReads++
        await gate
        return original.apply(this,args)
      }
      void QuizView.loadData()
    })
    await page.waitForFunction(()=>quizReads===1)
    await page.evaluate(()=>App.navigateTo('profile'))
    await page.waitForFunction(()=>App._renderedView==='profile')
    await page.evaluate(()=>App.navigateTo('quizzes'))
    await page.getByText('Loading quizzes...').waitFor()
    await page.evaluate(()=>resumeList())
    await page.getByText('View Submission',{exact:true}).first().waitFor()
    assert.equal(await page.evaluate(()=>quizReads),1)
    log.modules.push('quiz load resumed after navigation with one request and visible history')
  }else{
    await click('QuizView.openCreateQuiz')
    const form=page.locator('#view-container form')
    await form.waitFor()
    // Static labels only, before any draft is filled.
    log.builderText=await page.innerText('#view-container')
    log.builderLabels=log.builderText.split(/\s+/).filter(Boolean)
    await capture('builder',[[1366,768],[390,844]])
    await click('QuizView.addDraftQuestion')
    assert.equal(await form.locator('input[step="0.5"]').count(),2)
    await click('QuizView.removeDraftQuestion')
    assert.equal(await form.locator('input[step="0.5"]').count(),1)
    if(!vite)return
    await form.locator('input[type=text]').first().fill('Draft test')
    await form.locator('select').first().selectOption('SUB001')
    await form.locator('input[type=datetime-local]').fill('2098-01-01T09:00')
    await form.locator('input[type=text]').nth(-5).fill('Choose second')
    for(const i of [0,1,2,3])await form.locator('input[type=text]').nth(-4+i).fill('Choice '+i)
    await form.locator('select').last().selectOption('1')
    if(role==='ADMIN'){
      await form.locator('input[type=datetime-local]').fill('2001-01-01T09:00')
      await form.locator('button[type=submit]').click()
      await page.getByText('Quiz deadline (IST) must be in the future.',{exact:true}).waitFor()
      assert.equal((await rows('quizzes')).length,0)
      await form.locator('input[type=datetime-local]').fill('2098-01-01T09:00')
    }
    await form.locator('button[type=submit]').dblclick()
    if(role==='FACULTY'){
      await page.getByText(/not assigned to subject/).waitFor()
      log.modules.push('unassigned faculty denied')
      return
    }
    await page.getByText('Draft test',{exact:true}).first().waitFor()
    const created=(await rows('quizzes')).filter(q=>q.title==='Draft test')
    assert.equal(created.length,1)
    assert.equal(created[0].status,'DRAFT')
    assert.equal('correctOptionIndex' in created[0].questions[0],false)
    await click('QuizView.openEditQuiz')
    await form.waitFor()
    assert.equal(await form.locator('select').last().inputValue(),'1')
    await click('QuizView.backToList')
    await click('QuizView.viewSubmissions')
    await page.getByText('No submissions recorded yet.').waitFor()
    log.modules.push('past IST deadline rejected, draft persistence, separate key, editing and empty results')
    await click('QuizView.backToList')
    await click('QuizView.publishQuiz')
    await page.getByText('PUBLISHED',{exact:true}).first().waitFor()
    assert.equal((await rows('quizzes'))[0].status,'PUBLISHED')
    await click('QuizView.cancelQuiz')
    await page.getByText('CANCELLED',{exact:true}).first().waitFor()
    assert.equal((await rows('quizzes'))[0].status,'CANCELLED')
    log.modules.push('publication and cancellation persisted')
    await page.evaluate(()=>App.logout())
    await page.locator('#modal-footer button').last().click()
    await page.waitForSelector('#login-email')
    assert.deepEqual(await page.evaluate(()=>[QuizView.state.mode,QuizView.state.quizzes,DigitalLearningView.subjects]),['list',[],[]])
    log.modules.push('staff session reset')
  }
}

async function resources({page,role,log,go,click,confirm,rows,seed}){
  if(role==='STUDENT'){
    await seed('learningResources/download34',{title:'Download probe',subjectId:'SUB001',status:'ACTIVE',
      resourceType:'ASSIGNMENT',fileName:'document.pdf',fileUrl:'https://fixture.invalid/document.pdf',uploadedAt:'2026-12-01'})
    await go('digital-learning')
    await page.locator('.stu-lms-subtab').nth(2).click()
    await page.getByText('Download probe',{exact:true}).first().waitFor()
    await page.evaluate(()=>{window.opened=[];window.open=(...args)=>{opened.push(args);return null}})
    await click('DigitalLearningView.downloadResource')
    await page.waitForFunction(()=>opened.length===1)
    assert.deepEqual(await page.evaluate(()=>opened),[['https://fixture.invalid/document.pdf','_blank','noopener,noreferrer']])
    log.modules.push('resource download URL and window options intercepted locally')
    return
  }
  assert.equal(role,'ADMIN')
  await go('digital-learning')
  await page.evaluate(()=>{
    window.uploads=[]
    Object.defineProperty(LearningResourceService,'storage',{configurable:true,value:{
      ref:()=>({child:path=>({put:file=>{
        uploads.push({name:file.name,path})
        return {
          snapshot:{ref:{getDownloadURL:async()=> 'https://fixture.invalid/document.pdf'}},
          on:(kind,progress,error,complete)=>{
            if(kind!=='state_changed')throw Error('unexpected upload listener')
            progress({bytesTransferred:1,totalBytes:2})
            window.finishUpload=complete
          }
        }
      }})})
    }})
  })
  await click('DigitalLearningView.openUploadModal')
  await page.fill('#res-title','Resource <33D>')
  await page.selectOption('#res-subject','SUB001')
  await page.selectOption('#res-type','ASSIGNMENT')
  await page.fill('#res-due-date','2098-01-01')
  await page.locator('#res-file').setInputFiles({name:'hand out.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')})
  await page.locator('#modal-footer button').last().dblclick()
  await page.waitForFunction(()=>document.querySelector('#lms-upload-progress').value===50)
  assert.deepEqual(await page.evaluate(()=>uploads.map(u=>u.name)),['hand out.pdf'])
  await page.evaluate(()=>finishUpload())
  await page.getByText('Resource <33D>',{exact:true}).first().waitFor()
  const [record]=await rows('learningResources')
  assert.equal(record.resourceType,'ASSIGNMENT')
  assert.equal(record.dueDate,'2098-01-01')
  assert.equal(record.fileName,'hand out.pdf')
  assert.match(record.storagePath,/^learning_resources\/SUB001\/\d+_hand_out.pdf$/)
  assert.equal((await rows('learningResources')).length,1)
  await click('DigitalLearningView.openEditModal')
  assert.equal(await page.inputValue('#edit-res-type'),'ASSIGNMENT')
  await page.fill('#edit-res-title','Updated assignment')
  await confirm()
  await page.getByText('Updated assignment',{exact:true}).first().waitFor()
  assert.equal((await rows('learningResources'))[0].fileName,record.fileName)
  await click('DigitalLearningView.deleteResource')
  await confirm()
  await page.waitForFunction(async()=> (await FirebaseService.db.collection('learningResources').get()).empty)
  assert.equal(await page.evaluate(()=>uploads.length),1)
  log.modules.push('isolated Storage double, progress, duplicate activation, metadata, assignment date, edit and delete')
}
