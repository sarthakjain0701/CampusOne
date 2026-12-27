const assert = require('node:assert/strict')

module.exports = async ({page,log,capture,role,seed}) => {
  assert.equal(await page.evaluate(()=>firebase.app().options.projectId),'demo-campusone')
  log.erp = []
  if(process.env.ERP_GROUP==='files' && role==='STUDENT')return require('./files34.cjs')(page,log)
  if(process.env.ERP_GROUP==='review'){
    // Supplemental comparison with the same pointer location, fixtures and
    // viewport after transitions. Keep both primary sweeps untouched.
    const extra={ADMIN:['mark-attendance','exam-results'],FACULTY:['leave-management'],STUDENT:['attendance-history','exam-results']}
    await page.mouse.move(0,0)
    for(const route of [...(extra[role]||[]),'notifications']){
      await page.evaluate(r=>App.navigateTo(r),route)
      await page.waitForTimeout(1100)
      assert.equal(await page.evaluate(()=>location.hash),'#/'+route)
      for(const [width,height] of [[1366,768],[390,844]]){
        await page.setViewportSize({width,height})
        await page.waitForTimeout(750)
        await capture(route+'-'+width,[[width,height]])
      }
      log.erp.push(route)
    }
    return
  }
  if(process.env.ERP_GROUP==="visual")return visual(page,log,capture,role)
  if(process.env.ERP_GROUP==="navigation")return navigation(page,log,role)
  if(process.env.ERP_GROUP==="writes")return writes(page,log)
  if(process.env.ERP_GROUP==="parity")return parity(page,log,role)
  if(process.env.ERP_GROUP==="files")return files(page,log,seed)
  if(process.env.ERP_GROUP==="schedule")return schedule(page,log,capture,seed)
  if(process.env.ERP_GROUP==="marks")return marks(page,log,capture,role)
  if(process.env.ERP_GROUP==="period")return period(page,log,capture)
  if(process.env.ERP_GROUP==="exam")return exam(page,log,capture,seed)
  if(process.env.ERP_GROUP==="calendar")return calendar(page,log,capture)
  if(process.env.ERP_GROUP==="admin")return admin(page,log,capture)
  if(process.env.ERP_GROUP==="lab")return lab(page,log,capture,role)
  if(process.env.ERP_GROUP==='leave')return leave(page,log,capture,role,seed)
  if(process.env.ERP_GROUP==="attendance")return attendance(page,log,capture)
  if(process.env.ERP_GROUP==='roster'){
    await page.evaluate(()=>{
      const provision=CloudFunctionsService.provisionUser
      window.provisionCount=0
      CloudFunctionsService.provisionUser=async function(data,role,options){
        const secondary=firebase.initializeApp(firebase.app().options,'erp-test-'+(++window.provisionCount))
        const auth=secondary.auth()
        auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true})
        try{return await provision.call(this,data,role,{...options,secondaryAuthOverride:auth})}
        finally{await secondary.delete()}
      }
    })
    await roster(page,log,capture)
    return users(page,log,capture)
  }
  const footer = page.locator('#modal-footer button')
  for (const [route, prefix, service, method] of [
    ['departments','dept','departmentService','addDepartment'],
    ['classes','cls','classService','addClass'],
    ['subjects','sub','subjectService','addSubject']
  ]) {
    const view = route[0].toUpperCase()+route.slice(1)+'View'
    const visit = async () => {
      await page.evaluate(r=>App.navigateTo(r),route)
      await page.waitForFunction(v=>window[v] && !window[v]._isLoading,view)
      await page.waitForTimeout(450)
    }
    const name = 'ERP33C'+prefix.toUpperCase()
    const stored = () => page.evaluate(async ([route,name])=>{
      const snap = await FirebaseService.db.collection(route).where('name','==',name).get({source:'server'})
      return snap.docs.map(d=>d.data())
    },[route,name])
    await visit()
    assert.equal(await page.locator('script[src*="/'+route+'View.js"]').count(),0)
    const open = page.locator('[data-action="'+view+'.openAddModal"]')
    await capture(route,[[1440,900],[390,844]])
    await open.click()
    await page.waitForTimeout(500)
    await capture(route+'-openAddModal',[[1440,900],[390,844]])
    assert.equal(await page.locator('#modal-body form').evaluate(f=>f.checkValidity()),false)
    await footer.first().click()
    assert.deepEqual(await stored(),[])
    await open.click()
    await page.fill('#m-'+prefix+'-name',name)
    if(prefix!=='cls') await page.fill('#m-'+prefix+'-code',prefix)
    if(prefix!=='dept') {
      await page.selectOption('#m-'+prefix+'-dept',{index:1})
      await page.selectOption('#m-'+prefix+'-sem','5')
    }
    if(prefix==='cls')await page.selectOption('#m-cls-sec','B')
    await page.evaluate(([service,method])=>{
      const add=window[service][method]
      window.attempts=0
      window[service][method]=function(...args){window.attempts++;return add.apply(this,args)}
      const button=document.querySelector('#modal-footer .btn-primary')
      button.click()
      button.click()
    },[service,method])
    const record=page.locator('#view-container tr, #view-container .stat-card-compact').filter({hasText:name})
    await record.waitFor()
    assert.equal(await page.evaluate(()=>window.attempts),1)
    const rows=await stored()
    assert.equal(rows.length,1)
    assert.equal(rows[0].status,'ACTIVE')
    if(prefix!=='dept')assert.equal(rows[0].semester,5)
    if(prefix==='sub')assert.equal(rows[0].credits,4)
    if(prefix==='cls')assert.equal(rows[0].academicYear,'2026-27')
    await page.evaluate(()=>App.navigateTo('profile'))
    await page.locator('#view-container [data-action="'+view+'.openAddModal"]').waitFor({state:'detached'})
    await visit()
    await record.locator('button').click()
    await footer.first().click()
    assert.deepEqual(await stored(),rows)
    await record.locator('button').click()
    await footer.last().click()
    await record.waitFor({state:'detached'})
    assert.deepEqual(await stored(),[])
    log.erp.push(route)
    await page.waitForTimeout(3300)
  }
  await assignments(page,log,capture)
}

async function assignments(page,log,capture) {
  await page.mouse.move(0,0)
  await page.evaluate(()=>App.navigateTo('assignments'))
  const form=page.locator('#assign-faculty-form')
  await form.waitFor()
  assert.equal(await form.getAttribute('onsubmit'),null)
  await page.waitForTimeout(450)
  await capture('assignments',[[1440,900],[390,844]])
  const ids=await page.evaluate(()=>{
    const ids=['fac','sub','cls'].map(k=>document.getElementById('asgn-'+k+'-id').value)
    const form=document.getElementById('assign-faculty-form')
    form.requestSubmit()
    form.requestSubmit()
    return ids
  })
  assert.ok(ids.every(Boolean))
  const row=page.locator('#view-container tbody tr').filter({hasText:'2026-27'})
  await row.waitFor()
  const read=()=>page.evaluate(async ([facultyId,subjectId,classId])=>{
    const db=FirebaseService.db
    const assignments=await db.collection('assignments').where('facultyId','==',facultyId).where('classId','==',classId).where('subjectId','==',subjectId).get()
    const auth=await db.collection('facultySubjectAssignments').doc(facultyId+'_'+subjectId).get()
    return [assignments.size,auth.exists,auth.data()?.sourceAssignmentId===assignments.docs[0]?.id]
  },ids)
  assert.deepEqual(await read(),[1,true,true])
  await row.locator('.btn-icon').click()
  await row.locator('.action-menu-item').click()
  await page.locator('#modal-footer button').last().click()
  await row.waitFor({state:'detached'})
  assert.deepEqual(await read(),[0,false,true])
  log.erp.push('assignments')
}

async function roster(page,log,capture){
  const footer=page.locator('#modal-footer button')
  const close=()=>page.locator('.btn-close-modal').click()
  const action=name=>page.locator('[data-action="'+name+'"]')
  const shot=async name=>{
    await page.mouse.move(0,0)
    await page.waitForTimeout(500)
    await capture(name,[[1440,900],[390,844]])
  }
  await assignments(page,log,capture)
  await page.waitForTimeout(3450)
  for(const route of ['faculty','students']){
    const student=route==='students'
    const view=student?'StudentsView':'FacultyView'
    await page.evaluate(r=>App.navigateTo(r),route)
    const row=page.locator('#'+route+'-table-body tr').filter({hasText:student?'Demo STUDENT':'Demo FACULTY'})
    await row.waitFor()
    await shot(route)
    const search=page.locator(student?'#student-search':'#view-container .search-input')
    await search.fill('unmatched')
    await search.press('End')
    await row.waitFor({state:'detached'})
    await search.fill('')
    await search.press('End')
    await row.locator('.btn-icon').click()
    await row.locator('[data-action$="openDetailsDrawer"]').click()
    await page.locator('.drawer-overlay.active .drawer-footer button').click()
    await row.locator('.btn-icon').click()
    await row.locator('[data-action$="openEditModal"]').click()
    await footer.first().click()
    await action(view+'.openAddModal').click()
    await shot(route+'-openAddModal')
    if(!student){
      await page.fill('#m-fac-fname','Test')
      await page.fill('#m-fac-lname','Example')
      assert.match(await page.inputValue('#m-fac-email'),/@poornima.org$/)
      assert.equal(await page.locator('#m-fac-dept option').count(),1)
    }
    await close()
    if(student){
      await action(view+'.openPromotionModal').click()
      await shot('students-openPromotionModal')
      await page.selectOption('#promo-cur-sem','5')
      assert.equal(await page.inputValue('#promo-tgt-sem'),'6')
      await close()
    }
    await action('BulkImportModal.open').click()
    await shot(route+'-open')
    await page.locator('#excel-file-input').setInputFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('Name,Department,Roll No,Employee ID\nCase,,,' )})
    await footer.last().click()
    if(student)await page.getByText('Run 7-Category Validation').click()
    await page.locator('#modal-body tbody tr').first().waitFor()
    await page.fill('[placeholder="Search preview..."]','zzzzz')
    await page.getByText('No records match your filter.').waitFor()
    await close()
    log.erp.push(route+' forms and import')
  }
  await action('StudentsView.openAddModal').click()
  for (const [id,value] of Object.entries({firstname:'Test',name:'Test Enrollment',roll:'ERP123',reg:'ERP123'}))await page.fill('#m-stu-'+id,value)
  await page.selectOption('#m-stu-dept',{index:1})
  await page.selectOption('#m-stu-sem','3')
  await page.selectOption('#m-stu-sec','B')
  const email=await page.inputValue('#m-stu-preview-email')
  assert.match(email,/@poornima.org$/)
  await footer.last().evaluate(button=>{button.click();button.click()})
  const read=()=>page.evaluate(async email=>(await FirebaseService.db.collection('authorizedUsers').doc(email).get({source:'server'})).data(),email)
  const row=page.locator('#students-table-body tr').filter({hasText:'ERP123'})
  await row.waitFor()
  assert.equal(await page.evaluate(()=>window.provisionCount),1)
  assert.equal((await read()).semester,3)
  await row.locator('.btn-icon').click()
  await row.locator('[data-action$="openEditModal"]').click()
  await page.check('#m-edit-hold')
  await page.fill('#m-edit-hold-reason','Fixture')
  await footer.last().click()
  await page.locator('#global-modal-backdrop.active').waitFor({state:'hidden'})
  assert.equal((await read()).academicHoldReason,'Fixture')
  await row.locator('.btn-icon').click()
  await row.locator('[data-action$="deleteStudent"]').click()
  await footer.last().click()
  await row.waitFor({state:'detached'})
  assert.equal(await read(),undefined)
  log.erp.push('student provisioning, academic hold and removal')
}

async function users(page,log,capture) {
  const footer=page.locator('#modal-footer button')
  await page.waitForTimeout(3500)
  await page.evaluate(()=>App.navigateTo('admin-management'))
  await page.locator('#admin-table-body .btn-icon').first().waitFor()
  await page.mouse.move(0,0)
  await page.waitForTimeout(450)
  await capture('admin-management',[[1440,900],[390,844]])
  await page.selectOption('#admin-role-filter','STUDENT')
  assert.equal(await page.locator('#admin-table-body .btn-icon').count(),1)
  await page.selectOption('#admin-status-filter','INACTIVE')
  await page.getByText('No users found',{exact:true}).waitFor()
  await page.selectOption('#admin-status-filter','ALL')
  await page.selectOption('#admin-role-filter','ALL')
  await page.locator('[data-action="AdminManagementView.openAddModal"]').click()
  await page.waitForTimeout(550)
  await capture('admin-management-openAddModal',[[1440,900],[390,844]])
  const email='adminfixture@poornima.org'
  await page.fill('#m-admin-name','Admin Fixture')
  await page.fill('#m-admin-email',email)
  await page.selectOption('#m-admin-role','faculty')
  await footer.last().evaluate(button=>{button.click();button.click()})
  const row=page.locator('#admin-table-body tr').filter({hasText:email})
  await row.waitFor()
  if(await page.locator('#global-modal-backdrop.active').count())await page.locator('.btn-close-modal').click()
  assert.equal(await page.evaluate(()=>window.provisionCount),2)
  const read=()=>page.evaluate(async email=>(await FirebaseService.db.collection('faculties').doc(email).get({source:'server'})).data(),email)
  assert.equal((await read()).role,'FACULTY')
  for(const action of ['openEditModal','toggleStatus','confirmDeleteUser']){
    await row.locator('.btn-icon').click()
    await row.locator('[data-action$="'+action+'"]').click()
    if(action==='openEditModal')await page.fill('#m-edit-admin-name','Edited Fixture')
    await footer.last().click()
    if(action==='confirmDeleteUser'){
      await row.waitFor({state:'detached'})
      assert.equal(await read(),undefined)
    } else {
      await row.getByText(action==='openEditModal'?'Edited Fixture':'INACTIVE',{exact:true}).waitFor()
      assert.equal((await read()).name,'Edited Fixture')
    }
  }
  log.erp.push('admin role/status filtering, provisioning, update, deactivation and deletion')
}

async function attendance(page,log,capture) {
  await page.evaluate(()=>{
    const save=attendanceService.saveAttendance
    window.saveCount=0
    attendanceService.saveAttendance=function(...args){window.saveCount++;return save.apply(this,args)}
    App.navigateTo('attendance-history')
  })
  const action=name=>page.locator('[data-action="MarkAttendanceView.'+name+'"]')
  await page.locator('#history-table').waitFor()
  await page.waitForTimeout(500)
  await capture('attendance-history',[[1440,900],[390,844]])
  await page.evaluate(()=>App.navigateTo('mark-attendance'))
  await action('promptSave').waitFor()
  await page.waitForTimeout(550)
  await capture('mark-attendance',[[1440,900],[390,844]])
  // Pin readbacks to the actual selections before save switches the form mode.
  const selection=await page.evaluate(()=>['class','subject','date'].map(
    field=>document.getElementById('sel-att-'+field).value))
  assert.ok(selection.every(Boolean))
  const read=()=>page.evaluate(args=>attendanceService.getSessionAttendance(...args),selection)
  const footer=page.locator('#modal-footer button')
  await page.locator('.switch-btn.present').first().waitFor()
  await action('promptSave').click()
  assert.match(await page.innerText('#modal-body'),/automatically marked ABSENT/)
  assert.doesNotMatch(await page.innerText('#modal-body'),/<strong>/)
  await footer.first().click()
  assert.deepEqual(await read(),[])
  await action('markAll').first().click()
  await action('promptSave').evaluate(button=>{button.click();button.click()})
  await page.locator("#global-modal-backdrop.active").waitFor()
  await footer.last().evaluate(button=>{button.click();button.click()})
  await action('editAttendance').waitFor()
  assert.equal(await page.evaluate(()=>window.saveCount),1)
  const records=await read()
  assert.ok(records.length && records.every(record=>record.status==='PRESENT'))
  await action('editAttendance').click()
  await action('markAll').last().click()
  await action('cancelEdit').click()
  assert.equal(await page.locator('#view-container .status-badge.present').count(),records.length)
  await action('editAttendance').click()
  await action('markAll').last().click()
  await action('promptSave').click()
  await footer.last().click()
  await action('editAttendance').waitFor()
  assert.equal(await page.evaluate(()=>window.saveCount),2)
  const updated=await read()
  assert.equal(updated.length,records.length)
  assert.ok(updated.every(record=>record.status==='ABSENT'))
  await page.evaluate(()=>App.navigateTo('attendance-history'))
  await page.locator('#history-table tbody').getByText('0%',{exact:true}).waitFor()
  await page.locator('#history-table tbody .btn-secondary').click()
  await action('editAttendance').waitFor()
  await page.evaluate(()=>App.navigateTo('attendance-history'))
  await page.locator('#history-table tbody .btn-primary').click()
  await action('cancelEdit').waitFor()
  assert.equal(await page.locator('.switch-btn.absent.active').count(),records.length)
  await action('cancelEdit').click()
  assert.equal(await page.locator('#view-container .status-badge.absent').count(),records.length)
  assert.equal(await page.evaluate(()=>window.saveCount),2)
  log.erp.push('attendance submit, edit cancellation and update')
}

async function leave(page,log,capture,role,seed){
  const visit=async (route,view)=>{
    await page.evaluate(route=>App.navigateTo(route),route)
    await page.waitForFunction(v=>window[v]?.state.loading===false,view)
    await page.waitForTimeout(600)
    await capture(route,[[1440,900],[390,844]])
  }
  const button=name=>page.getByRole('button',{name,exact:true})
  const uid=await page.evaluate(()=>firebase.auth().currentUser.uid)
  if(role==='FACULTY'){
    await visit('leave-management','FacultyLeaveView')
    await button('Leave Balance').click()
    await page.getByText(/No leave balance initialized/).waitFor()
    assert.equal(await page.evaluate(()=>FacultyLeaveView.state.balance),null)
    await visit('leave-approvals','LeaveApprovalView')
    assert.equal(await page.locator('[data-action="handlerName"]').count(),0)
    await seed('leaveWorkflowConfig/default',{weeklyHolidayDays:[0],finalApproverRole:'ADMIN'})
    await seed('leavePolicies/CL',{code:'CL',name:'Casual Leave',allowHalfDay:true,isPaid:true,status:'ACTIVE'})
    await seed('leaveApproverAssignments/'+uid+'_PRINCIPAL',{facultyUid:uid,type:'PRINCIPAL',status:'ACTIVE'})
    await page.evaluate(()=>{
      const submit=LeaveService.submitLeaveApplication
      window.leaveCalls=0
      LeaveService.submitLeaveApplication=function(...args){window.leaveCalls++;return submit.apply(this,args)}
      App.navigateTo('leave-management')
    })
    const form=page.locator('form[data-action="FacultyLeaveView.handleSubmit"]')
    await form.locator('input[type=date]').first().fill('2026-12-28')
    await form.locator('select').last().selectOption('FIRST_HALF')
    await form.locator('textarea').fill('Fixture leave')
    assert.equal(await form.locator('input[type=date]').last().inputValue(),'2026-12-28')
    assert.equal(await page.evaluate(()=>FacultyLeaveView.state.previewDuration.chargeableDays),0.5)
    await form.evaluate(f=>{f.requestSubmit();f.requestSubmit()})
    await page.waitForFunction(()=>FacultyLeaveView.state.error)
    assert.equal(await page.evaluate(()=>window.leaveCalls),1)
    log.leaveError=await page.evaluate(()=>FacultyLeaveView.state.error)
    assert.match(log.leaveError,/Insufficient CL balance|Authoritative department/)
    log.erp.push('missing balance, no approval roles, half-day duration, duplicate submit and policy rejection')
    await seed('leaveApplications/level2fixture',{applicationId:'level2fixture',applicantUid:'other',applicantEmail:'fixture@poornima.org',department:'CSE',leaveType:'CL',fromDate:'2026-12-28',toDate:'2026-12-28',dayMode:'FIRST_HALF',chargeableDays:0.5,status:'PENDING_PRINCIPAL_DEAN_APPROVAL',balanceDeducted:false,finalApproverRole:'ADMIN'})
    await page.evaluate(()=>App.navigateTo('leave-approvals'))
    const reject=button('Reject')
    await reject.click()
    await page.waitForFunction(()=>LeaveApprovalView.state.error)
    assert.match(await page.evaluate(()=>LeaveApprovalView.state.error),/remark|reason/i)
    await page.locator('input[placeholder*="Remarks"]').fill('Fixture rejection')
    await reject.evaluate(b=>{b.click();b.click()})
    await page.waitForFunction(()=>LeaveApprovalView.state.error || !LeaveApprovalView.state.level2Queue.length)
    assert.equal(await page.evaluate(()=>LeaveApprovalView.state.error),null)
    log.erp.push('principal rejection after required remarks')
  } else {
    await visit('admin-leave-management','AdminLeaveView')
    await button('Working Days & Workflow').click()
    const form=page.locator('form[data-action="AdminLeaveView.saveWorkingDays"]')
    await form.locator('input[type=checkbox]').last().check()
    await form.locator('button').click()
    await page.waitForFunction(()=>AdminLeaveView.state.config?.weeklyHolidayDays.includes(6))
    const config=await page.evaluate(()=>LeaveService.getWorkflowConfig())
    assert.deepEqual(config.weeklyHolidayDays,[0,6])
    log.erp.push('working-day configuration persisted')
  }
}

async function lab(page,log,capture,role) {
  const assistant=role==='LAB_ASSISTANT'
  const visit=async route=>{
    await page.evaluate(r=>App.navigateTo(r),route)
    await page.waitForFunction(r=>App._renderedView===r,route)
    await page.waitForTimeout(700)
    await capture(route,[[1440,900],[390,844]])
  }
  const active=()=>page.waitForFunction(()=>typeof LabProblemService._unsubscribe==='function')
  if (assistant) {
    await visit('laboratory')
    await page.getByText('No Laboratories Assigned',{exact:true}).waitFor()
    await visit('my-lab-reports')
    await active()
    await visit('lab-problem-report')
    assert.equal(await page.evaluate(()=>LabProblemService._unsubscribe),null)
    const form=page.locator('#labProblemForm')
    assert.equal(await form.evaluate(f=>f.checkValidity()),false)
    await form.locator('[name=laboratoryName]').fill('Synthetic lab')
    await form.locator('[name=category]').selectOption('ELECTRICAL')
    await form.locator('[name=title]').fill('Test ticket')
    await form.locator('[name=description]').fill('Synthetic description')
    await form.evaluate(f=>{f.requestSubmit();f.requestSubmit()})
  } else await page.evaluate(()=>App.navigateTo('admin-lab-reports'))
  const row=page.locator('#view-container tbody tr').filter({hasText:'Test ticket'})
  await row.waitFor()
  await active()
  assert.equal(await row.count(),1)
  await row.locator('button').click()
  await page.getByText('Synthetic description',{exact:true}).waitFor()
  await page.locator('[data-action$="ReportsView.closeModal"]').click()
  await page.waitForTimeout(280)
  await page.evaluate(()=>App.navigateTo('profile'))
  await page.waitForFunction(()=>App._renderedView==='profile' && LabProblemService._unsubscribe===null)
  log.erp.push('lab ticket visibility, detail and listener cleanup')
}

async function admin(page,log,capture){
  const action=name=>page.locator('[data-action="'+name+'"]')
  const footer=page.locator('#global-modal-backdrop.active #modal-footer button')
  for(const name of ['settings','digital-id','notifications']){
    await page.evaluate(name=>App.navigateTo(name),name)
    await page.mouse.move(0,0)
    await page.waitForTimeout(800)
    await capture(name,[[1440,900],[390,844]])
    if(name==='settings'){
      for(const id of ['runReferenceMigration','resetData']){
        await action('SettingsView.'+id).click()
        await footer.first().click()
      }
      assert.deepEqual(await page.locator('#view-container input[type=number]').evaluateAll(inputs=>inputs.map(x=>x.value)),['75','65'])
    }else if(name==='digital-id'){
      const card=page.locator('#digital-id-card')
      await card.waitFor()
      assert.ok(await card.locator('svg rect').count()>50)
      const text=await card.innerText()
      await action('DigitalIdView.switchTab').last().click()
      await card.waitFor()
      assert.notEqual(await card.innerText(),text)
      assert.ok(await card.locator('svg rect').count()>50)
    }else{
      await action('NotificationsView.openPublishAnnouncementModal').click()
      await footer.last().click()
      await page.getByText('Title and message are required.').waitFor()
      await footer.first().click()
      await action('NotificationsView.setTab').last().click()
      assert.match(await page.innerText('.role-tab.active'),/^READ/)
    }
    log.erp.push(name)
  }
}

async function calendar(page,log,capture){
  await page.evaluate(()=>App.navigateTo('holiday-calendar'))
  const action=name=>page.locator('[data-action="HolidayCalendarView.'+name+'"]')
  const save=()=>page.locator('#modal-footer button').last().click()
  await action('openAddModal').waitFor()
  await capture('holiday-calendar',[[1440,900],[390,844]])
  await action('changeMonth').last().click()
  await action('setToday').click()
  await action('setViewMode').last().click()
  await action('openAddModal').click()
  await page.fill('#hol-name','Calendar fixture')
  await page.fill('#hol-date','2026-12-22')
  await page.selectOption('#hol-type','COLLEGE')
  await page.fill('#hol-desc','Event notes')
  await save()
  const row=page.locator('tr').filter({hasText:'Calendar fixture'})
  await row.waitFor()
  const read=()=>page.evaluate(async()=> (await FirebaseService.db.collection('holidays').get({source:'server'})).docs.map(d=>d.data()).filter(x=>x.name.startsWith('Calendar fixture')))
  assert.equal((await read())[0].type,'COLLEGE')
  await row.locator('[title="Edit"]').click()
  assert.equal(await page.inputValue('#edit-hol-desc'),'Event notes')
  await page.fill('#edit-hol-name','Calendar fixture edited')
  await save()
  await row.getByText('Calendar fixture edited').waitFor()
  assert.deepEqual((await read()).map(x=>x.name),['Calendar fixture edited'])
  await row.locator('[title="Delete"]').click()
  await save()
  await row.waitFor({state:'detached'})
  assert.equal((await read()).length,0)
  log.erp.push('Calendar navigation and persistent holiday create, edit, delete')
}

async function exam(page,log,capture,seed){
  const email=await page.evaluate(()=>authService.getCurrentUser().email)
  const go=r=>page.evaluate(route=>App.navigateTo(route),r)
  const period={id:'period33',name:'Semester assessment',semester:2,status:'OPEN',startDate:'2020-01-01',endDate:'2099-12-31'}
  await seed('examPeriods/period33',period)
  await seed('examPeriods/expired33',{...period,id:'expired33',endDate:'2021-01-01'})
  await go('exam-form')
  const action=name=>page.locator('[data-action="ExamFormView.'+name+'"]')
  await action('startApplication').waitFor()
  assert.equal(await action('startApplication').count(),1)
  await page.getByText('Form Expired',{exact:true}).first().waitFor()
  await capture('exam-form',[[1440,900],[390,844]])
  await action('startApplication').click()
  const box=action('toggleSubjectSelection').first()
  assert.ok(await box.isChecked())
  await box.uncheck()
  await action('proceedToReview').click()
  assert.equal(await page.locator('#declaration-check').count(),0)
  await box.check()
  await action('proceedToReview').click()
  await action('submitFormPrompt').click()
  assert.equal(await page.locator('#global-modal-backdrop.active').count(),0)
  await page.check('#declaration-check')
  await action('submitFormPrompt').click()
  await page.locator('#modal-footer button').first().click()
  await action('backToFill').first().click()
  assert.ok(await box.isChecked())
  const ticket={studentEmail:email,studentId:email,examId:'period33',semester:2,status:'DRAFT',feePaid:false,adminApproved:false}
  await seed('hallTickets/t33',ticket)
  await seed('hallTicketSchedules/t33',{hallTicketNo:'RESTRICTED33',subjects:[{name:'Restricted paper',code:'PRIVATE33'}]})
  await go('hall-ticket')
  const hidden=async()=>{
    assert.doesNotMatch(await page.innerText('body'),/RESTRICTED33|PRIVATE33/)
    assert.equal(await page.locator('[data-action="window.print"]').count(),0)
  }
  await page.getByText(/No published hall ticket/).waitFor()
  await hidden()
  await capture('hall-ticket',[[1440,900],[390,844]])
  ticket.status='PUBLISHED'
  await seed('hallTickets/t33',ticket)
  await page.getByText(/Hall Ticket Locked/).waitFor()
  await hidden()
  for(const key of ['feePaid','adminApproved']){
    await seed('hallTickets/t33',{...ticket,[key]:true})
    await page.getByText(/PRIVATE33/).waitFor()
    assert.match(await page.innerText('body'),/RESTRICTED33/)
    assert.equal(await page.locator('[data-action="window.print"]').count(),2)
    await seed('hallTickets/t33',ticket)
    await page.getByText(/Hall Ticket Locked/).waitFor()
    await hidden()
  }
  log.erp.push('Exam expiry, subject and declaration gates, review and cancel, draft, locked, fee, approval and relock')
}

async function period(page,log,capture){
  await page.evaluate(()=>App.navigateTo('exam-form-management'))
  const create=page.locator('[data-action="ExamFormManagementView.openCreatePeriodModal"]')
  const confirm=()=>page.locator('#modal-footer button').last().click()
  await create.waitFor()
  await capture('exam-form-management',[[1440,900],[390,844]])
  await create.click()
  await page.fill('#p-name','Registration 33')
  assert.equal(await page.inputValue('#p-sem'),'2')
  await page.fill('#p-start','2027-01-01')
  await page.fill('#p-end','2026-01-01')
  await confirm()
  const read=()=>page.evaluate(async()=> (await FirebaseService.db.collection('examPeriods').get({source:'server'})).docs.map(d=>d.data()))
  assert.equal((await read()).length,0)
  await page.fill('#p-end','2099-01-01')
  await confirm()
  const card=page.locator('.exam-period-card').filter({hasText:'Registration 33'})
  await card.waitFor()
  assert.deepEqual((await read()).map(x=>x.status),['OPEN'])
  await card.getByText('Close Period').click()
  await confirm()
  await card.getByText('CLOSED',{exact:true}).waitFor()
  assert.deepEqual((await read()).map(x=>x.status),['CLOSED'])
  log.erp.push('Exam period validation, creation and closure')
}

async function marks(page,log,capture,role){
  if(role!=='FACULTY'){
    await page.evaluate(()=>App.navigateTo('exam-results'))
    if(role==='ADMIN'){
      await page.waitForSelector('#admin-reg-search')
      await capture('exam-results',[[1440,900],[390,844]])
      const filters=page.locator('select[data-action="ExamResultsView.updateAdminFilter"]')
      assert.equal(await filters.first().inputValue(),'2026')
      assert.ok(await filters.nth(2).isDisabled())
      await filters.nth(1).selectOption('CSE')
      assert.ok(await filters.nth(2).isEnabled())
      await page.click('[data-action="ExamResultsView.clearFilters"]')
      assert.equal(await filters.first().inputValue(),'')
    }else{
      const sem=page.locator('select[data-action="ExamResultsView.selectSemester"]')
      await sem.waitFor()
      await capture('exam-results',[[1440,900],[390,844]])
      await sem.selectOption('1')
      await page.getByText(/SEMESTER 1 — EXAMINATION RESULT/).waitFor()
    }
  }
  await page.evaluate(()=>App.navigateTo('mid-term-marks'))
  if(role==='STUDENT'){
    const sem=page.locator('select[data-action="MidTermMarksView.selectStudentSemester"]')
    await sem.waitFor()
    await capture('mid-term-marks',[[1440,900],[390,844]])
    assert.equal(await sem.locator('option').count(),1)
    await page.evaluate(()=>MidTermMarksView.afterRender())
    await sem.locator('option[value="2"]').waitFor({state:'attached'})
    await sem.selectOption('ALL')
    assert.equal(await sem.inputValue(),'ALL')
    assert.equal(await page.locator('#mtm-quick-reg-input').count(),0)
  }else{
    await page.waitForSelector('#mtm-quick-reg-input')
    await capture('mid-term-marks',[[1440,900],[390,844]])
    await page.fill('#mtm-quick-reg-input','Unknown33')
    await page.press('#mtm-quick-reg-input','Enter')
    await page.getByText('No Student Found',{exact:true}).waitFor()
    await page.click('[data-action="MidTermMarksView.clearAllFilters"]')
    assert.equal(await page.inputValue('#mtm-quick-reg-input'),'')
  }
  log.erp.push('Marks role controls and filters '+role)
}

async function parity(page,log,role){
  const compare=async name=>{
    await page.waitForTimeout(780)
    const text=await page.locator('#view-container').innerText()
    log.erp.push({name,text:text.replace(/[\w.+-]+@[\w.-]+/g,'[fixture]')})
  }
  const routes=role==='ADMIN'?['assignments','mark-attendance','notifications','reports','exam-results','exam-form-management','mid-term-marks','holiday-calendar','timetable','leave-approvals','admin-leave-management','settings','profile','digital-id','change-password']:role==='STUDENT'?['mid-term-marks','mark-attendance','exam-form','hall-ticket']:['leave-management','notifications']
  for(const route of routes){
    await page.evaluate(r=>App.navigateTo(r),route)
    await compare(route)
  }
  if(role==='ADMIN'){
    await page.evaluate(()=>{
      DataStore.set('STUDENTS',[{id:'One',name:'One',registrationNumber:'DemoOne',department:'Demo',section:'A',semester:2,classId:'R1'}])
      DataStore.set('SUBJECTS',[{id:'S1',code:'D101',name:'Demo subject'}])
      DataStore.set('ATTENDANCE',[{studentId:'One',subjectId:'S1',classId:'R1',date:'2026-03-01',status:'PRESENT'}])
      App.navigateTo('reports')
    })
    await page.fill('#rpt-reg-search','DemoOne')
    await page.press('#rpt-reg-search','Enter')
    await compare('reports-individual')
  }
}

async function schedule(page,log,capture){
  const action=name=>page.locator('[data-action="TimetableView.'+name+'"]').first()
  const confirm=()=>page.locator('#modal-footer button').last().click()
  const closed=()=>page.locator('#global-modal-backdrop.active').waitFor({state:'detached'})
  const read=name=>page.evaluate(async name=>(await FirebaseService.db.collection(name).get({source:'server'})).docs.map(d=>d.data()),name)
  await page.evaluate(()=>App.navigateTo('timetable'))
  await action('openAddModal').click()
  await page.fill('#add-tt-date','2026-12-28')
  assert.equal(await page.inputValue('#add-tt-day'),'Monday')
  for(const key of ['department','section','subject','faculty'])await page.selectOption('#add-tt-'+key,{index:1})
  await page.fill('#add-tt-room','ROOM33')
  await confirm()
  await closed()
  await action('openEditModal').click()
  assert.equal(await page.inputValue('#edit-tt-room'),'ROOM33')
  assert.deepEqual((await read('timetables')).map(x=>x.date),['2026-12-28'])
  await page.fill('#edit-tt-room','EDIT33')
  await confirm()
  await closed()
  await page.getByText(/EDIT33/).first().waitFor()
  assert.deepEqual((await read('timetables')).map(x=>x.room),['EDIT33'])
  await action('confirmDeleteModal').click()
  await confirm()
  await closed()
  assert.equal((await read('timetables')).length,0)
  await action('openAddExceptionModal').click()
  await page.selectOption('#exc-section',{index:1})
  await page.selectOption('#exc-type','CANCEL')
  assert.ok(await page.locator('#exc-details-panel').isHidden())
  await confirm()
  await closed()
  assert.deepEqual((await read('timetableExceptions')).map(x=>x.type),['CANCEL'])
  await page.click('#tab-btn-weekly')
  await action('openAddMasterModal').click()
  await page.fill('#master-tt-room','MASTER33')
  await confirm()
  await closed()
  await page.getByText(/MASTER33/).first().waitFor()
  assert.deepEqual((await read('masterTimetables')).map(x=>x.slots.length),[1])
  assert.deepEqual((await read('timetables')).map(x=>x.room),['MASTER33'])
  await capture('timetable-populated',[[1440,900],[390,844]])
  await timetableDownloads(page,log)
  log.erp.push('Scheduled slot CRUD, calendar, cancellation, master and weekly grid')
}

// Recapture only states changed after the full sweep. The verifier retains
// the original run and checks every replacement against the same baseline.
async function visual(page,log,capture,role){
  const routes=role==='ADMIN'?['mark-attendance','exam-results','assignments']:role==='FACULTY'?['leave-management']:role==='STUDENT'?['mid-term-marks','mark-attendance']:[]
  for(const route of [...routes,'notifications']){
    // The baseline counts forms in closed shared dialogs too. Replay the
    // preceding modal interactions so the DOM is in the same state.
    if(role==='ADMIN' && ['assignments','exam-results'].includes(route)){
      const exams=route==='exam-results'
      await page.evaluate(r=>App.navigateTo(r),exams?'timetable':'classes')
      if(exams)await page.click('#tab-btn-weekly')
      const action=exams?'TimetableView.openAddMasterModal':'ClassesView.openAddModal'
      await page.click('[data-action="'+action+'"]')
      await page.locator('#global-modal-backdrop.active .btn-close-modal').click()
      await page.waitForTimeout(300)
    }
    await page.evaluate(r=>App.navigateTo(r),route)
    await page.waitForTimeout(750)
    assert.equal(await page.evaluate(()=>location.hash),'#/'+route)
    await capture(route)
    log.erp.push(route)
  }
}

async function navigation(page,log,role){
  const entries=require('node:fs').readFileSync('src/erp/routes.ts','utf8').split('] as const')[0].match(/'[a-z-]+'/g).map(s=>s.slice(1,-1))
  assert.equal(entries.length,29)
  const other={
    STUDENT:['exam-form','hall-ticket'],
    LAB_ASSISTANT:['laboratory','lab-problem-report','my-lab-reports'],
    FACULTY:['leave-management','leave-approvals']
  }
  const routes=other[role]||entries.filter(r=>!Object.values(other).flat().includes(r))
  const ready=async route=>{
    await page.waitForFunction(r=>window.App?.currentView===r && App._renderedView===r && location.hash==='#/'+r && document.querySelector('#view-container')?.innerText.length>0,route,{timeout:12000})
    await page.waitForTimeout(300)
    assert.doesNotMatch(await page.innerText('#view-container'),/Page Not Found|Access Denied: You are not authorized/)
    assert.equal(await page.locator('#view-container [onclick],#view-container [onsubmit],#view-container [onchange]').count(),0)
  }
  for(const route of routes){
    await page.evaluate(r=>{location.hash='#/'+r},route)
    await ready(route)
    await page.reload({waitUntil:'domcontentloaded'})
    await ready(route)
    await page.evaluate(()=>{location.hash='#/dashboard'})
    await ready('dashboard')
    await page.goBack()
    await ready(route)
    await page.goForward()
    await ready('dashboard')
    log.erp.push(route)
  }
}

async function writes(page,log){
  const go=r=>page.evaluate(r=>App.navigateTo(r),r)
  const confirm=()=>page.locator('#modal-footer button').last().evaluate(button=>{button.click();button.click()})
  await go('notifications')
  await page.click('[data-action="NotificationsView.openPublishAnnouncementModal"]')
  await page.fill('#ann-title','Isolated publication')
  await page.fill('#ann-message','ERP announcement fixture')
  await page.selectOption('#ann-priority','HIGH')
  await confirm()
  await page.locator('#global-modal-backdrop.active').waitFor({state:'detached'})
  const ids=await page.evaluate(async()=> (await FirebaseService.db.collection('notifications').where('title','==','Isolated publication').get({source:'server'})).docs.map(d=>[d.id,d.data().type]))
  assert.equal(ids.length,1)
  assert.equal(ids[0][1],'WARNING')
  await page.reload({waitUntil:'domcontentloaded'})
  const item=page.locator('.notification-item').filter({hasText:'Isolated publication'})
  const read=item.locator('[data-action="NotificationsView.markSingleRead"]')
  await read.click({timeout:12000})
  await read.waitFor({state:'detached'})
  const receipt=await page.evaluate(async id=>(await FirebaseService.db.collection('notificationReads').doc(firebase.auth().currentUser.uid+'_'+id).get({source:'server'})).data(),ids[0][0])
  assert.equal(receipt.notificationId,ids[0][0])
  log.erp.push('Single announcement after double activation, reload, receipt persisted')
  await go('exam-results')
  await page.click('[data-action="ExamResultsView.openAddModal"]')
  for(const name of ['student','subject','sem'])await page.selectOption('#res-'+name,{index:1})
  await page.fill('#res-marks','101')
  await confirm()
  await page.getByText('Marks cannot exceed maximum marks (100).',{exact:true}).waitFor()
  await page.fill('#res-marks','85')
  await confirm()
  await page.getByText('this.getAllResults(...).find is not a function').waitFor()
  assert.equal(await page.evaluate(async()=> (await FirebaseService.db.collection('examResults').get({source:'server'})).size),0)
  assert.deepEqual(await page.evaluate(()=>[39,40,45,55,65,75,85,90].map(n=>ExamResultService.calculateGrade(n))),['F','P','C','B','B+','A','A+','O'])
  await page.locator('#modal-footer button').first().click()
  log.erp.push('Grade boundaries, invalid marks and existing create failure without unintended writes')
  await go('change-password')
  const next=require('node:crypto').randomBytes(18).toString('hex')
  await page.fill('#new-password',next)
  await page.fill('#confirm-password',next+'a')
  await page.click('#btn-pwd-submit')
  await page.getByText('Passwords do not match.').waitFor()
  await page.fill('#confirm-password',next)
  await page.click('#btn-pwd-submit')
  await page.waitForFunction(()=>App.currentView==='dashboard')
  assert.deepEqual(await page.evaluate(async()=>{
    const {uid,email}=firebase.auth().currentUser
    return Promise.all(['admins/'+email,'users/'+uid].map(async path=>{
      const doc=(await FirebaseService.db.doc(path).get({source:'server'})).data()
      return doc.mustChangePassword===false&&!!doc.updatedAt
    }))
  }),[true,true])
  log.erp.push('Password mismatch, emulator update and both timestamped profile writes')
}


async function timetableDownloads(page,log){
  const action=name=>page.locator('[data-action="TimetableView.'+name+'"]').first()
  for(const [kind,suffix,magic] of [['Word','.docx','PK'],['PDF','.pdf','%PDF']]){
    const pending=page.waitForEvent('download',{timeout:15000})
    await action('exportTo'+kind).click()
    const download=await pending
    assert.ok(download.suggestedFilename().startsWith('CampusOne_Timetable_'))
    assert.ok(download.suggestedFilename().endsWith(suffix))
    const chunks=[]
    for await(const chunk of await download.createReadStream())chunks.push(chunk)
    const bytes=Buffer.concat(chunks)
    assert.equal(bytes.subarray(0,magic.length).toString(),magic)
    assert.ok(bytes.length>1000)
    const path=process.env.TEST_RESULTS+'/phase34/timetable'+suffix
    require('fs').writeFileSync(path,bytes)
    if(kind==='Word'){
      const xml=require('child_process').execFileSync('unzip',['-p',path,'word/document.xml'],{encoding:'utf8'})
      for(const label of ['WEEKLY CLASS TIMETABLE','MASTER33','DEMO101','Demo Subject','2025-26'])assert.ok(xml.includes(label),label)
    }else{
      assert.ok(bytes.includes(Buffer.from('/Subtype /Image')))
      require('child_process').execFileSync('pdftoppm',['-singlefile','-scale-to','1024','-png',path,process.env.TEST_RESULTS+'/phase34/timetable'])
    }
    log.erp.push({kind,bytes:bytes.length,sha256:require('crypto').createHash('sha256').update(bytes).digest('hex')})
  }
}

async function files(page,log,seed){
  for(const route of ['faculty','students']){
    const student=route==='students'
    await page.evaluate(r=>App.navigateTo(r),route)
    await page.click('[data-action="BulkImportModal.open"]')
    const pending=page.waitForEvent('download')
    await page.click('[data-action="template"]')
    const download=await pending
    const name=download.suggestedFilename()
    assert.equal(name,student?'CampusOne_Student_7Cat_Template.xlsx':'Faculty_Import_Template.xlsx')
    const chunks=[]
    for await(const chunk of await download.createReadStream())chunks.push(chunk)
    const buffer=Buffer.concat(chunks)
    const [sheets,data]=await page.evaluate(bytes=>{
      const book=XLSX.read(Uint8Array.from(bytes),{type:'array'})
      return [book.SheetNames,XLSX.utils.sheet_to_json(book.Sheets.Data,{header:1})]
    },[...buffer])
    assert.deepEqual(sheets,['Data','Instructions'])
    assert.deepEqual(data[0],student?
      ['Full Name','First Name','Date of Birth','Gender','Student Mobile','Email Address','Father Name','Mother Name','Father Mobile','Mother Mobile','Permanent Address','Residential Address','City','State','PIN Code','Enrollment No','Registration No','Roll No','Programme','Department','Branch','Semester','Section','Admission No','Admission Date','Academic Year','Blood Group']:
      ['Employee ID','Name','First Name','Last Name','Department','Designation','Qualification','Specialization','Phone','Status'])
    assert.ok(data.length>=2)
    await page.locator('#excel-file-input').setInputFiles({name,mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer})
    await page.locator('#modal-footer button').last().click()
    if(student)await page.getByText('Run 7-Category Validation').click()
    await page.locator('#modal-body tbody tr').first().waitFor()
    assert.match(await page.innerText('#modal-body tbody'),student?/Shivansh/:/Rajesh/)
    await page.locator('.btn-close-modal').click()
    log.erp.push({name,columns:data[0].length,records:data.length-1})
  }
  await seed('timetables/file',{status:'ACTIVE',sectionId:'CLS001',departmentId:'CSE',subjectId:'SUB001',room:'MASTER33',facultyId:'baseline.faculty@poornima.org',day:'Monday',startTime:'09:00',endTime:'10:00'})
  await page.evaluate(()=>App.navigateTo('timetable'))
  await page.click('#tab-btn-weekly')
  await page.getByText(/MASTER33/).first().waitFor()
  await timetableDownloads(page,log)
}
