// Exercise the three dashboard consumers of asynchronous shell updates.
const assert=require('node:assert/strict')
module.exports=async function({page,role,log,seed}) {
  const results=log.updates=[]
  const content=page.locator('#view-container')
  const keys=await page.evaluate(()=>RealtimeSyncService.getDiagnostics().activeKeys.toSorted())
  if(role==='LIBRARIAN') {
    assert.equal(await content.locator('#seed-demo-btn').count(),1)
    assert.equal((await content.locator('#lib-dash-books').innerText()).trim(),'0')
    assert.equal(await content.locator('.lib-skeleton').count(),0)
    results.push('empty library action after statistics, no seeding')
  }
  const publish=index=>seed('notifications/shell-'+role+index,{
    recipientId:'ALL',recipientRole:role,title:'UAT notice '+index,message:'Local update',
    type:'INFO',createdAt:new Date().toISOString()
  })
  await publish(1)
  await page.waitForFunction(()=>notificationService.getUnreadCount(authService.getCurrentUser())===1)
  if(role==='ADMIN')await content.getByText('1 total alerts').waitFor()
  if(role==='STUDENT')await content.getByText('UAT notice 1').waitFor()
  if(role==='LIBRARIAN')await page.locator('[aria-label="Notifications (1 unread)"]').waitFor()
  assert.deepEqual(await page.evaluate(()=>RealtimeSyncService.getDiagnostics().activeKeys.toSorted()),keys)
  results.push('live notification and stable subscription keys')
  await page.evaluate(()=>App.navigateTo('notifications'))
  await content.getByText('UAT notice 1').first().waitFor()
  await publish(2)
  await content.getByText('UAT notice 2').first().waitFor()
  results.push('notification center receives later update')
  await page.evaluate(()=>App.navigateTo('profile'))
  await page.waitForFunction(()=>App._renderedView==='profile')
  await page.waitForTimeout(650)
  await page.evaluate(()=>{window.profileRoot=document.querySelector('#view-container').firstElementChild})
  await publish(3)
  await page.waitForFunction(()=>notificationService.getUnreadCount(authService.getCurrentUser())===3)
  assert.ok(await page.evaluate(()=>window.profileRoot && window.profileRoot===document.querySelector('#view-container').firstElementChild))
  results.push('unrelated profile content retained')
  assert.deepEqual(Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED')),[])
}
