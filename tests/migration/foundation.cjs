const assert = require('node:assert/strict');

module.exports = async function({page,role,capture,log,starts}){
  const dashboard=role==='LIBRARIAN'?'library-dashboard':'dashboard';
  const matrix=[[1440,900],[390,844]];
  const checkStartup=async count=>{
    assert.equal(starts(),count,'Expected '+count+' bootstraps, saw '+starts());
    const services=await page.evaluate(()=>Array.from(document.scripts,s=>s.getAttribute('src'))
      .filter(path=>path?.startsWith('js/services/')));
    assert.equal(services.length,43,'Expected 43 service tags, saw '+services.length);
    assert.equal(new Set(services).size,43,'Duplicate tags');
    assert.deepEqual(services.slice().sort(),Object.keys(log.typedServices).sort());
    const startup=await page.evaluate(()=>{
      const scripts=Array.from(document.scripts,s=>s.getAttribute('src')).filter(Boolean);
      return {
        apps:firebase.apps.length,project:firebase.app().options.projectId,
        app:scripts.filter(s=>s==='js/app.js').length,
        utilities:scripts.filter(s=>s.startsWith('js/utils/')),
        valid:Validation.isValidEmail('test@example.invalid'),
        attendance:AttendanceCalculator.calculateAttendance('3',4).status,
        qr:QRGenerator._createQRMatrix('test').length,
        roots:document.querySelectorAll('#app').length,
        role:authService.getCurrentRole(),hash:location.hash,auth:!!firebase.auth().currentUser
      };
    });
    assert.deepEqual(startup,{apps:1,project:'demo-campusone',app:1,utilities:['js/utils/campusone.js'],
      valid:true,attendance:'GOOD',qr:25,roots:1,role,hash:'#/'+dashboard,auth:true});
    return startup;
  };
  log.checks.startup=await checkStartup(1);
  await capture(dashboard,matrix);
  if(role==='STUDENT'){
    assert.equal(await page.evaluate(()=>App.getStudentWorkspace()),'erp');
    await page.evaluate(()=>App.switchStudentWorkspace('lms'));
    await page.waitForTimeout(850);
    assert.equal(await page.evaluate(()=>App.getStudentWorkspace()),'lms');
    await capture('dashboard-lms',matrix);
    await page.evaluate(()=>App.switchStudentWorkspace('erp'));
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(()=>App.getStudentWorkspace()),'erp');
    await page.evaluate(()=>App.navigateTo('digital-id'));
    await page.waitForFunction(()=>location.hash==='#/digital-id' && App._renderedView==='digital-id');
    await page.waitForTimeout(900);
    await capture('digital-id',matrix);
    await page.goBack();
    await page.waitForFunction(()=>location.hash==='#/dashboard' && App._renderedView==='dashboard');
  }
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(id=>window.firebase?.auth().currentUser && App._renderedView===id,dashboard);
  log.checks.restored=await checkStartup(2);
  assert.ok(!log.widths,JSON.stringify(log.widths));
  assert.deepEqual(Object.keys(log.events).filter(key=>!key.includes('net::ERR_ABORTED')),[]);
};
