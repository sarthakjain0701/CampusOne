// Authenticated readbacks use the application's own SDK and actual rules.
// Only synthetic initial fixtures go through the isolated harness seeder.
const assert=require('node:assert/strict')
module.exports=async function({page,role,log,seed,account,flush}){
  const results=log.records={passed:[]}
  function pass(test){results.passed.push(test);flush()}
  const student=account('STUDENT')
  if(role==='ADMIN'){
    const input={studentId:'fixture4',subjectId:'SUB001',examName:'Mid-Term 1',semester:2,maxMarks:20,obtainedMarks:0,academicSession:'2026-27'}
    for(const invalid of [{maxMarks:0},{obtainedMarks:-1},{obtainedMarks:21},{subjectId:''}]){
      await assert.rejects(page.evaluate(data=>midTermMarksService.addMarkRecord(data),{...input,...invalid}),
        /positive number|cannot be negative|cannot exceed|selection is required/)
    }
    const read=()=>page.evaluate(async()=>{
      const docs=await FirebaseService.db.collection('midTermMarks').where('studentId','==','fixture4').get({source:'server'})
      return docs.docs.map(doc=>[doc.data().obtainedMarks,doc.data().status,doc.data().auditHistory.length])
    })
    assert.deepEqual(await read(),[])
    pass('Zero maximum, negative, over maximum and missing subject rejected without write')
    const id=await page.evaluate(async data=>(await midTermMarksService.addMarkRecord(data)).id,input)
    assert.deepEqual(await read(),[[0,'PUBLISHED',0]])
    assert.equal(await page.evaluate(async data=>(await midTermMarksService.addMarkRecord(data)).id,{...input,obtainedMarks:17}),id)
    assert.deepEqual(await read(),[[17,'PUBLISHED',1]])
    pass('Zero mark published and duplicate upsert retains ID with audit entry')
    await page.evaluate(id=>midTermMarksService.updateMarkRecord(id,'20'),id)
    await page.reload({waitUntil:'domcontentloaded'})
    await page.waitForSelector('#view-container',{timeout:10000})
    assert.deepEqual(await read(),[[20,'PUBLISHED',2]])
    await page.evaluate(id=>midTermMarksService.deleteMarkRecord(id),id)
    assert.deepEqual(await read(),[[20,'DELETED',3]])
    pass('Full mark survives reload and soft deletion retains correction history')
    await seed('examResults/case4',{studentId:'fixture4',subjectId:'SUB001',semester:2,marks:40,maxMarks:100,status:'DRAFT'})
    results.exam=await page.evaluate(async()=>{
      const service=ExamResultService
      const ref=FirebaseService.db.doc('examResults/case4')
      const read=async()=>(await ref.get({source:'server'})).data()
      const lookup=service.getResultById('case4')
      const asynchronous=typeof lookup.then==='function'
      await lookup
      await service.updateResult('case4',{marks:85})
      const {grade}=await read()
      await service.publishResult('case4')
      const published=(await read()).status
      const {percentage,sgpa,status}=await service.calculateStudentSummary('fixture4',2)
      await service.unpublishResult('case4')
      const removed=(await read()).status
      return {asynchronous,grade,published,percentage,sgpa,status,removed}
    })
    assert.deepEqual(results.exam,{asynchronous:true,grade:'A+',published:'PUBLISHED',percentage:85,sgpa:9,status:'PASS',removed:'UNPUBLISHED'})
    pass('Seeded result grade correction, publication, weighted summary and withdrawal')
    results.catalog=await page.evaluate(()=>Object.fromEntries(['students','subjects','classes','departments','learningResources','holidays']
      .map(k=>[k,window.MOCK_DATA?.[k]?.length??null])))
    return
  }
  const other='other@poornima.org'
  const times=await page.evaluate(()=>{
    const day=offset=>{
      const d=new Date()
      d.setDate(d.getDate()+offset)
      return d.toISOString()
    }
    return {issueDate:day(-18),dueDate:day(-3)}
  })
  for(const [key,email] of [['own',student],['other',other]]){
    await seed('libraryTransactions/loan4-'+key,{userId:email,memberEmail:email,bookTitle:'Loan4 '+key,status:'ISSUED',...times})
  }
  await page.evaluate(()=>App.navigateTo('library'))
  await page.getByText('Loan4 own',{exact:true}).waitFor({timeout:10000})
  assert.equal(await page.getByText('Loan4 other',{exact:true}).count(),0)
  results.borrower=await page.locator('.library-stat-value').allTextContents()
  assert.deepEqual(results.borrower,['1','1','₹6'])
  pass('Borrower sees only own overdue loan and three-day computed fine')
  results.access={}
  for(const name of ['students','attendance','examResults','midTermMarks','libraryTransactions']){
    for(const [key,email] of [['own',student],['other',other]]){
      const path=name+'/boundary4-'+key
      await seed(path,{studentId:email,email,uid:'fixture4',userId:email,memberEmail:email,status:'PUBLISHED'})
      const value=await page.evaluate(async path=>{
        try{return (await FirebaseService.db.doc(path).get({source:'server'})).exists}
        catch(error){return error.code}
      },path)
      results.access[path]=value
      assert.equal(value,key==='own'?true:'permission-denied')
    }
    pass('Authenticated student own versus unrelated '+name+' read')
  }
  for(const name of ['examResults','midTermMarks']){
    const path=name+'/draft4'
    await seed(path,{studentId:student,studentEmail:student,status:'DRAFT'})
    await assert.rejects(page.evaluate(p=>FirebaseService.db.doc(p).get({source:'server'}),path),/permission|evaluation error/i)
    pass('Unpublished '+name+' hidden from student')
  }
  // Deliberately drop the chart script before the cached asset handler.
  const chart='https://cdn.jsdelivr.net/npm/chart.js'
  await page.route(chart,route=>route.abort('failed'),{times:1})
  for(const expected of ['undefined','function']){
    await page.reload({waitUntil:'domcontentloaded'})
    await page.waitForSelector('#view-container',{timeout:10000})
    assert.deepEqual(await page.evaluate(()=>[typeof window.Chart,authService.getCurrentRole(),!!document.querySelector('#view-container').innerText.trim()]),
      [expected,role,true])
    await page.waitForFunction(() => !!firebase.auth().currentUser?.uid, null, {timeout:10000})
    // Do not start the second hard reload while the first listener is
    // negotiating its transport. Require a server round trip in each state.
    assert.equal(await page.evaluate(async()=>{
      const uid=firebase.auth().currentUser.uid
      return (await FirebaseService.db.doc('users/'+uid).get({source:'server'})).exists
    }),true)
    await page.waitForFunction(()=>RealtimeSyncService.getDiagnostics().activeCount>0)
    await page.waitForTimeout(650)
  }
  pass('Missing chart resource keeps session usable and recovers on reload')
}
