const assert=require('node:assert/strict')
module.exports=async(page,log)=>{
  // Exercise the export formatter on a fixed synthetic row in the demo context.
  const pending=page.waitForEvent('download')
  await page.evaluate(()=>ReportService.exportReportCSV({
    rows:[{regNo:'R34',name:'Demo Row',department:'CSE',section:'A',semester:2,present:3,absent:1,total:4,percentage:75,status:'GOOD'}],
    summary:{totalStudents:1,avgPercentage:75,lowCount:0}
  },{subjectName:'Demo Subject',dateFrom:'2026-01-01',dateTo:'2026-12-01'}))
  const file=await pending
  assert.match(file.suggestedFilename(),/^PAMS_Report_\d{4}-\d\d-\d\d\.csv$/)
  const parts=[]
  for await(const chunk of await file.createReadStream())parts.push(chunk)
  const lines=Buffer.concat(parts).toString().split('\n')
  assert.match(lines[3],/^Generated: .+/)
  assert.deepEqual(lines.filter((_,i)=>i!==3),['PAMS Attendance Report','Subject: Demo Subject',
    'Period: 2026-01-01 to 2026-12-01','',
    'Registration No.,Student Name,Department,Section,Semester,Present,Absent,Total Classes,Attendance %,Status',
    '"R34","Demo Row","CSE","A",2,3,1,4,75%,GOOD','','Summary,,,,,,,,','Total Students,1','Average Attendance,75%','Low Attendance (<75%),0',''])
  log.erp.push({csv:file.suggestedFilename(),columns:10,verified:'header, values, period, percentage and summary'})
  await page.evaluate(()=>{
    window.printEvents=[]
    window.open=(...args)=>{
      const doc=document.implementation.createHTMLDocument()
      window.printDoc=doc
      window.printArgs=args
      return {document:doc,focus(){printEvents.push('focus')},print(){printEvents.push('print')},close(){printEvents.push('close')}}
    }
    App.navigateTo('digital-id')
  })
  await page.locator('[data-action="DigitalIdView.printCard"]').first().click()
  await page.waitForFunction(()=>printEvents.length===3)
  const print=await page.evaluate(()=>({
    same:printDoc.querySelector('#digital-id-card').isEqualNode(document.querySelector('#digital-id-card')),
    qr:printDoc.querySelectorAll('svg rect').length,events:printEvents,title:printDoc.title,args:printArgs
  }))
  assert.deepEqual(print.events,['focus','print','close'])
  assert.deepEqual(print.args,['','_blank','width=600,height=600'])
  assert.ok(print.same && print.qr>10)
  assert.equal(print.title,'PAMS Digital ID Card')
  log.erp.push(print)
}
