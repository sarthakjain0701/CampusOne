const assert = require('node:assert/strict');

module.exports = async function({page,account,password,log,starts}){
  const roles=[];
  for (const role of ['STUDENT','FACULTY','ADMIN']) {
    await page.evaluate(()=>App.logout());
    await page.locator('#modal-footer button').last().click();
    await page.waitForSelector('#login-email');
    await page.waitForFunction(()=>!firebase.auth().currentUser && !authService.getCurrentUser());
    assert.deepEqual(await page.evaluate(()=>[
      localStorage.getItem('pas_session_user'),localStorage.getItem('pams_current_user'),
      RealtimeSyncService.getDiagnostics().activeCount,firebase.apps.length
    ]),[null,null,0,1]);
    await page.fill('#login-email',account(role));
    await page.fill('#login-password',password);
    await page.click('#btn-login-submit');
    await page.waitForFunction(role=>App._renderedView==='dashboard' && authService.getCurrentRole()===role,role,{timeout:10000});
    await page.waitForTimeout(650);
    const result=await page.evaluate(async email=>{
      const uid=firebase.auth().currentUser.uid;
      const first=FirebaseService.init();
      const same=first===FirebaseService.init();
      await first;
      const stats=RealtimeSyncService.getDiagnostics();
      return {same,apps:firebase.apps.length,role:authService.getCurrentRole(),
        session:[authService.getCurrentUser(),DataStore.getCurrentUser(),JSON.parse(localStorage.getItem('pas_session_user'))]
          .every(u=>u?.uid===uid && u.email===email),
        balanced:stats.totalAttached-stats.totalDetached===stats.activeCount,
        unique:stats.activeCount===new Set(stats.activeKeys).size};
    },account(role));
    assert.deepEqual(result,{same:true,apps:1,role,session:true,balanced:true,unique:true});
    assert.equal(starts(),2);
    roles.push(role);
  }
  log.checks.accountSwitches=roles;
};
