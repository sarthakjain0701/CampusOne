// Only invoked by the loopback browser runner, after checking the demo project.
const assert = require('node:assert/strict')
const methods = {
  ADMIN:['studentService','getStudentsFromFirestore'],
  FACULTY:['MasterTimetableService','getFacultyScheduleForDate'],
  LAB_ASSISTANT:['LabProblemService','getReportsByUser'],
  STUDENT:['studentService','resolveStudentProfile'],
  LIBRARIAN:['LibraryService','getDashboardStats']
}

exports.hold = async (page,role) => {
  await page.evaluate(([service,key,role])=>{
    if(firebase.app().options.projectId!=='demo-campusone')throw Error('Not isolated')
    const source=window[service], read=source[key].bind(source)
    window.dashboardReads=0
    const ready=new Promise(resolve=>{window.reveal=resolve})
    source[key]=async(...args)=>{
      // Three student modules independently resolve the same profile. Track every call by route.
      const route=App.currentView
      window.readsByRoute??={}
      readsByRoute[route]=(readsByRoute[route]||0)+1
      if(route==='dashboard'||route==='library-dashboard')window.dashboardReads++
      await ready
      return read(...args)
    }
    window.readReceipts=0
    const mark=notificationService.markAsRead.bind(notificationService)
    notificationService.markAsRead=(...args)=>{window.readReceipts++;return mark(...args)}
    window.courseReads=0
    if(role==='STUDENT'){
      const resources=LearningResourceService.getResourcesForSubjectsLazy.bind(LearningResourceService)
      LearningResourceService.getResourcesForSubjectsLazy=(...args)=>{
        window.courseReads++
        return resources(...args)
      }
    }
  },[...methods[role],role])
}

exports.pending=async (page,role,log,seed)=>{
  await page.waitForFunction(()=>window.dashboardReads>0)
  const indicator={ADMIN:'.admin-stat-skeleton',LIBRARIAN:'.lib-skeleton',STUDENT:'.stu-stat-value'}[role]
  if(indicator)await page.locator(indicator).first().waitFor()
  else await page.getByText('Loading dashboard data...').waitFor()
  if(role==='STUDENT')assert.match(await page.locator(indicator).first().innerText(),/Loading/)
  assert.equal(await page.evaluate(()=>dashboardReads),1)
  log.components=['loading state and single initial service request']
  if(role==='STUDENT'){
    const [studentId,academicYear,day]=await page.evaluate(()=>[
      authService.getCurrentUser().email,PAMS_CONFIG.ACADEMIC_YEAR,
      MasterTimetableService.getDayOfWeekString(new Date().toISOString().split('T')[0])
    ])
    for(const [i,status] of ['PRESENT','PRESENT','ABSENT'].entries())
      await seed('attendance/ui'+i,{studentId,subjectId:'SUB001',status,date:'2026-12-0'+(i+1)})
    for(const resourceType of ['ASSIGNMENT','QUIZ','MATERIAL'])
      await seed('learningResources/ui'+resourceType,{resourceType,title:'Demo '+resourceType,
        subjectId:'SUB001',status:'ACTIVE',uploadedAt:'2026-12-01',dueDate:'2026-12-27'})
    await seed('masterTimetables/ui',{sectionId:'CLS001',academicYear,slots:[
      {day,slotId:'T',startTime:'09:00',endTime:'10:00',subjectId:'SUB001',room:'B12',facultyId:'Test'}
    ]})
  }
  await page.evaluate(()=>window.reveal())
}

exports.check=async ({page,role,log,seed,capture})=>{
  const pass=text=>log.components.push(text)
  const home=role==='LIBRARIAN'?'library-dashboard':'dashboard'
  const view=page.locator('#view-container')
  const wait=async route=>page.waitForFunction(id=>App._renderedView===id && location.hash==='#/'+id,route)
  const visit=async route=>{await page.evaluate(route=>App.navigateTo(route),route);await wait(route)}
  const bell=page.locator('button[aria-label^="Notifications ("]')
  const dropdown=page.locator('#pams-notif-dropdown')
  const visible=async locator=>locator.waitFor({state:'visible'})
  const hidden=async locator=>locator.waitFor({state:'hidden'})
  const read=()=>page.evaluate(()=>dashboardReads)
  await wait(home)
  assert.deepEqual(await page.evaluate(()=>[
    [...document.scripts].filter(s=>s.src.includes('/views/dashboard')).length,
    document.querySelectorAll('#app [onclick],#app [oninput],#app [onkeydown]').length,
    document.querySelectorAll('#app #view-container').length,
    window.DashboardAdmin.render,window.DashboardStudent.render
  ]),[0,0,1,undefined,undefined])
  pass('single React dashboard, no old renderers or inline handlers')
  const active=await page.evaluate(()=>RealtimeSyncService.getDiagnostics().activeKeys.toSorted())
  for(let i=0;i<3;i++){
    await bell.click()
    await visible(dropdown)
    await dropdown.getByText("You're all caught up!").waitFor()
    if(i===1)await view.locator('h1').first().click()
    else await page.keyboard.press('Escape')
    await hidden(dropdown)
  }
  assert.deepEqual(await page.evaluate(()=>RealtimeSyncService.getDiagnostics().activeKeys.toSorted()),active)
  assert.equal(await read(),1)
  pass('dropdown dismissal, repeated opens, stable listeners and requests')

  if(role==='ADMIN'||role==='STUDENT'){
    const prefix=role==='ADMIN'?'admin':'stu'
    const profile=page.locator('#'+prefix+'-profile-btn')
    await profile.click()
    assert.equal(await profile.getAttribute('aria-expanded'),'true')
    await page.keyboard.press('Escape')
    assert.equal(await profile.getAttribute('aria-expanded'),'false')
    const input=page.locator('#'+(role==='ADMIN'?'admin-module':'stu-global')+'-search-input')
    const results=page.locator('#'+prefix+'-search-results')
    await input.fill('no-match-xyz')
    await visible(results)
    assert.match(await results.innerText(),/No matching/)
    await input.press('Escape')
    await hidden(results)
    assert.ok(await input.evaluate(e=>e!==document.activeElement))
    pass('profile state and keyboard search dismissal')
    if(role==='ADMIN'){
      assert.equal(await view.locator('.admin-stat-card').count(),6)
      assert.equal(await view.locator('.admin-stat-value').nth(2).innerText(),
        String(await page.evaluate(()=>DashboardAdmin.departments.length)))
      const first=view.locator('.admin-action-card-link').first()
      const route=(await first.getAttribute('href')).slice(2)
      await first.click()
      await wait(route)
      await view.locator('.admin-back-btn').click()
      await wait(home)
      await input.fill('Departments')
      await input.press('Enter')
      await wait('departments')
      await visible(page.locator('.admin-module-breadcrumb'))
      pass('category and breadcrumb routing, statistics, search activation')
      await page.waitForTimeout(600)
      await page.evaluate(()=>App.navigateTo('departments'))
      await page.locator('[data-action="DepartmentsView.openAddModal"],[onclick*="DepartmentsView.openAddModal"]').click()
      const field=page.locator('#m-dept-name')
      await field.fill('unsaved')
      await page.evaluate(()=>{window.oldBody=document.querySelector('#modal-body');UIService.showToast('draft','success',150)})
      assert.equal(await field.inputValue(),'unsaved')
      assert.ok(await page.evaluate(()=>oldBody===document.querySelector('#modal-body')))
      await page.locator('.btn-close-modal').click()
      await hidden(page.locator('#global-modal-backdrop.active'))
      await visit(home)
      pass('legacy modal host preserves unsaved fields across toast updates')
      await page.evaluate(()=>{
        window.confirmed=0
        window.ask=()=>UIService.showConfirm('Question','Check callback',()=>window.confirmed++)
        ask()
      })
      const footer=page.locator('#modal-footer')
      await footer.getByText('Cancel').click()
      assert.equal(await page.evaluate(()=>confirmed),0)
      await page.evaluate(()=>ask())
      await footer.getByText('Confirm').press('Enter')
      assert.equal(await page.evaluate(()=>confirmed),1)
      assert.equal(await page.locator('#global-modal-backdrop').count(),1)
      pass('cancel and confirm callbacks, keyboard activation, single backdrop')
      await page.waitForSelector('.toast',{state:'detached'})
      await page.evaluate(()=>{UIService.showToast('one','warning',450);UIService.showToast('two','info',550)})
      assert.deepEqual(await page.locator('.toast span').allInnerTexts(),['one','two'])
      await page.waitForSelector('.toast',{state:'detached'})
      pass('ordered toasts and timed cleanup')
    }else{
      const submenu=page.locator('#stu-trigger-examination')
      const was=await submenu.getAttribute('aria-expanded')
      await submenu.click()
      assert.notEqual(await submenu.getAttribute('aria-expanded'),was)
      await submenu.click()
      assert.equal(await submenu.getAttribute('aria-expanded'),was)
      assert.equal(await view.locator('.stu-stat-card').count(),4)
      assert.equal(await view.locator('.stu-stat-value').first().innerText(),
        '67%')
      assert.deepEqual(await page.evaluate(()=>[DashboardStudent.attendanceStats.present,DashboardStudent.attendanceStats.total]),[2,3])
      await view.getByText('Subject-Wise Attendance').click()
      await wait('attendance-history')
      await visible(page.locator('#sidebar a[aria-current="page"][href="#/attendance-history"]'))
      await page.goBack()
      await wait(home)
      await page.goForward()
      await wait('attendance-history')
      await visit(home)
      pass('ERP attendance, summary, submenu and back/forward state')
      for(let i=0;i<2;i++){
        await page.locator('.stu-ws-btn--lms').click()
        await page.waitForFunction(()=>DashboardStudent.lmsLoaded && !DashboardStudent.loading.lms && App.getStudentWorkspace()==='lms')
        await visible(view.locator('.stu-lms-hero'))
        const totals=await view.locator('.stu-stat-value').allInnerTexts()
        assert.deepEqual(totals,['1','1','1','1'],'LMS values '+JSON.stringify(totals))
        await view.locator('tbody td').filter({hasText:'B12'}).first().waitFor()
        await view.getByText('Demo MATERIAL',{exact:true}).first().waitFor()
        await view.getByText('Demo Subject',{exact:true}).first().waitFor()
        await page.locator('.stu-ws-btn--erp').click()
        await visible(view.locator('.stu-erp-banner'))
      }
      assert.equal(await page.evaluate(()=>courseReads),1)
      pass('LMS course count and subject, repeat switching with one resource request')
      await page.locator('.stu-ws-btn--lms').click()
      await view.getByText('View Assignments',{exact:true}).click()
      await wait('digital-learning')
      await page.waitForTimeout(600)
      // The module consumes and clears the input parameter in render().
      await visible(view.locator('.stu-lms-subtab[aria-pressed="true"]').filter({hasText:'Assignments'}))
      assert.deepEqual(await page.evaluate(()=>[App.viewParams.lmsSection,DigitalLearningView.lmsSection]),[null,'assignments'])
      await visible(page.locator('#sidebar [href="#/digital-learning"][aria-current="page"]').filter({hasText:'Assignments'}))
      await page.evaluate(()=>App.openStudentLmsSection('dashboard'))
      await wait(home)
      pass('LMS action to learning page and return')
    }
  }else{
    const nav=page.locator('#sidebar .nav-item')
    assert.deepEqual(await nav.evaluateAll(a=>a.map(x=>x.getAttribute('href').slice(2))),
      await page.evaluate(()=>App.getNavigationForRole(authService.getCurrentRole()).map(x=>x.id)))
    assert.equal(await page.locator('#sidebar .nav-item.active').getAttribute('href'),'#/'+home)
    await page.evaluate(()=>App.toggleSidebar())
    assert.ok(await page.evaluate(()=>document.body.classList.contains('sidebar-collapsed')))
    if(role==='FACULTY'){await page.waitForTimeout(650);await capture('collapsed',[[1440,900]])}
    await page.evaluate(()=>App.toggleSidebar())
    assert.ok(await page.evaluate(()=>!document.body.classList.contains('sidebar-collapsed')))
    pass('role menu order, active link and desktop collapse')
    if(role==='FACULTY'){
      const chart=()=>page.evaluate(()=> {
        const chart=Chart.getChart('facultyAttendanceChart')
        return [chart.config.type,chart.data.labels,chart.data.datasets[0].data,chart.width>0,Object.keys(Chart.instances).length]
      })
      await visible(view.locator('text=No attendance records recorded for your assigned subjects yet.'))
      assert.equal(await page.evaluate(()=>Chart.getChart('facultyAttendanceChart')),undefined)
      await page.setViewportSize({width:1024,height:768})
      await page.waitForTimeout(250)
      await page.evaluate(()=>App.renderCurrentView())
      await visible(view.locator('text=No attendance records recorded for your assigned subjects yet.'))
      await page.setViewportSize({width:1440,height:900})
      for(let i=0;i<3;i++){
        await view.getByText('Attendance History',{exact:true}).click()
        await wait('attendance-history')
        assert.equal(await page.evaluate(()=>Object.keys(Chart.instances).length),0)
        await page.locator('.nav-item[href="#/dashboard"]').click()
        await wait(home)
        await visible(view.locator('text=No attendance records recorded for your assigned subjects yet.'))
        assert.equal(await page.evaluate(()=>Object.keys(Chart.instances).length),0)
      }
      pass('empty authoritative attendance state, no hardcoded mock chart, cleanup across three remounts')
    }
    if(role==='LAB_ASSISTANT'){
      assert.equal(await view.locator('.stat-card').count(),4)
      await visible(view.locator('td[colspan="6"]'))
      await view.locator('.stat-card').first().click()
      await wait('my-lab-reports')
      await visit(home)
      pass('report statistics, empty table and action')
    }
    if(role==='LIBRARIAN'){
      await visible(view.locator('#seed-demo-btn'))
      assert.equal(await view.locator('#lib-dash-fines').innerText(),'₹0')
      await view.locator('.lib-stat-card--issued').click()
      await wait('library-circulation')
      await visit(home)
      pass('library totals and circulation shortcut without invoking seeder')
    }
  }
  if(role!=='ADMIN'){
    await page.setViewportSize({width:390,height:844})
    const toggle=page.locator(role==='STUDENT'?'.stu-mobile-menu-btn':'.staff-menu')
    await toggle.click()
    await visible(page.locator('#sidebar.mobile-open'))
    await page.locator('#sidebar-overlay.active').click({position:{x:375,y:630}})
    await hidden(page.locator('#sidebar.mobile-open'))
    await toggle.click()
    await page.locator('#sidebar a[href="#/profile"]').first().click()
    await wait('profile')
    assert.equal(await page.locator('.sidebar-overlay.active').count(),0)
    await page.setViewportSize({width:1440,height:900})
    await visit(home)
    pass('mobile drawer, overlay dismissal and link close')
  }
  log.readsByRoute=await page.evaluate(()=>readsByRoute)
  assert.equal(await read(),1,JSON.stringify(log.readsByRoute))
  pass('no repeat dashboard service call across visits')
  if(role==='ADMIN'){
    await seed('notifications/component',{recipientId:'ALL',recipientRole:role,title:'Read once',message:'Test',type:'INFO',createdAt:new Date().toISOString(),relatedModule:'departments'})
    await page.waitForFunction(()=>notificationService.getUnreadCount(authService.getCurrentUser())===1)
    await bell.click()
    await dropdown.getByText('Read once').click()
    await wait('departments')
    await page.waitForFunction(()=>notificationService.getUnreadCount(authService.getCurrentUser())===0)
    assert.equal(await page.evaluate(()=>readReceipts),1)
    pass('one notification read with authorized destination')
  }
  if(role==='ADMIN'){
    // A controlled failure exercises the existing retry surface without
    // changing rules, production data or backend configuration.
    await visit(home)
    if(process.env.CAMPUS_PHASE4){
      // Wait for the returning dashboard's mount effect before deliberately
      // invalidating its already loaded model. Leave the retry assertions intact.
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
      assert.deepEqual(await page.evaluate(()=>[DashboardAdmin._hasLoaded,DashboardAdmin._isFetching]),[true,false])
    }
    await page.evaluate(()=>{
      const read=studentService.getStudentsFromFirestore
      studentService.getStudentsFromFirestore=async()=>{
        studentService.getStudentsFromFirestore=read
        throw Error('Component test offline')
      }
      DashboardAdmin.retryFetch()
    })
    await view.getByText(/Component test offline/).waitFor()
    await view.getByText('Retry',{exact:true}).click()
    await page.waitForFunction(()=>DashboardAdmin._hasLoaded && !DashboardAdmin.error)
    assert.equal(await read(),2)
    assert.equal(Object.entries(log.events).filter(([e])=>e.includes('Admin Dashboard fetch error: Error: Component test offline')).reduce((n,[,c])=>n+c,0),1)
    pass('intentional service failure, retry and recovery')
  }
  assert.deepEqual(Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED') && !(role==='ADMIN' && e.includes('Admin Dashboard fetch error: Error: Component test offline'))),[])
}
