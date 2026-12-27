// Only called by the guarded browser runner after UAT and emulator checks.
const assert = require('node:assert/strict')

module.exports = async function shell({page,role,account,password,log,flush,starts}) {
  const passed = log.shell = []
  const pass = name => {passed.push(name); flush()}
  const email = account(role)
  const input = page.locator('#login-email')
  const secret = page.locator('#login-password')
  const button = page.locator('#btn-login-submit')
  let requests = 0
  page.on('request',r=>{
    if(r.method()==='POST' && r.url().includes('accounts:signInWithPassword')) requests++
  })
  const wait = async (route,ws) => {
    await page.waitForFunction(([route,ws])=>App._renderedView===route &&
      location.hash==='#/'+route && (!ws || document.getElementById('app').dataset.workspace===ws),[route,ws],{timeout:10000})
    const state=await page.evaluate(()=>{
      const stats=RealtimeSyncService.getDiagnostics()
      return [document.querySelectorAll('#app').length,document.querySelectorAll('#view-container').length,
        firebase.apps.length,FirebaseService._authSubscribers.size,
        stats.activeCount===new Set(stats.activeKeys).size,
        stats.activeCount===stats.totalAttached-stats.totalDetached,
        document.querySelector('#app').dataset.role,location.search]
    })
    assert.deepEqual(state,[1,1,1,1,true,true,role,'?uat=1'])
  }
  const reload = async (route,ws) => {
    await page.reload({waitUntil:'domcontentloaded'})
    await wait(route,ws)
    assert.deepEqual(await page.evaluate(()=>window.transitions),[route])
  }
  assert.deepEqual(await page.evaluate(()=>[window.startupChildren,window.transitions,
    document.querySelectorAll('#login-form').length,!!window.LoginView,
    !!document.querySelector('script[src="js/views/loginView.js"]'),document.querySelectorAll('#app svg').length,
    FirebaseService._authSubscribers.size]),[0,['login'],1,false,false,8,1])
  assert.equal(starts(),1)
  pass('single startup, React login, icons and observer')
  await button.click()
  assert.equal(await input.evaluate(el=>el.validity.valueMissing),true)
  await input.fill('bad')
  await secret.fill(password)
  await button.click()
  assert.ok(await input.evaluate(el=>el.validity.typeMismatch))
  await page.click('#toggle-pw-btn')
  assert.equal(await secret.getAttribute('type'),'text')
  assert.equal(await page.locator('#toggle-pw-btn').getAttribute('aria-label'),'Hide password')
  await page.click('#toggle-pw-btn')
  assert.equal(await secret.getAttribute('type'),'password')
  await input.fill('invalid@example.invalid')
  await secret.press('Enter')
  await page.getByText(/Access restricted: Please use your official/).waitFor()
  assert.equal(requests,0)
  pass('required, email, visibility, keyboard and domain validation')
  if (role==='ADMIN') {
    const dialog=page.waitForEvent('dialog').then(async prompt=>{
      assert.equal(prompt.type(),'prompt')
      await prompt.accept(email)
    })
    await page.getByText('Forgot Password?').click()
    await dialog
    await page.getByText('Password reset email sent! Check your inbox.').waitFor()
    pass('password reset via emulator')
    await input.fill(email)
    await secret.fill(password+'invalid')
    await secret.press('Enter')
    await page.getByText('Invalid email or password.').waitFor()
    assert.equal(await button.isEnabled(),true)
    assert.equal(requests,1)
    pass('invalid emulator credentials and retry')
  }

  await page.evaluate(()=>{location.hash='#/digital-id'})
  await page.waitForTimeout(120)
  assert.equal(await page.locator('#view-container').count(),0)
  await input.fill(email)
  await secret.fill(password)
  const before=requests
  await page.evaluate(()=>{
    const original=authService.login.bind(authService)
    window.calls=0
    const gate=new Promise(resolve=>{window.resumeLogin=resolve})
    authService.login=async(...args)=>{window.calls++;await gate;return original(...args)}
    const form=document.getElementById('login-form')
    form.requestSubmit()
    form.requestSubmit()
  })
  assert.ok(await button.isDisabled())
  assert.equal((await button.innerText()).trim(),'LOGGING IN...')
  assert.equal(await page.evaluate(()=>window.calls),1)
  await page.evaluate(()=>window.resumeLogin())
  await wait(role==='ADMIN'?'change-password':'digital-id')
  assert.equal(requests,before+1)
  assert.deepEqual(await page.evaluate(()=>window.transitions),['login',role==='ADMIN'?'change-password':'digital-id'])
  pass('protected deep link, pending state and duplicate submit lock')
  if(role==='ADMIN'){
    await reload('change-password')
    await page.fill('#new-password',password+'new')
    await page.fill('#confirm-password',password+'new')
    await page.click('#btn-pwd-submit')
    await wait('dashboard')
    await page.waitForFunction(()=>DashboardAdmin._hasLoaded)
    assert.equal(await page.evaluate(()=>authService.getCurrentUser().mustChangePassword),false)
    pass('forced password change, refresh and success redirect')
    await page.evaluate(()=>{location.hash='#/invalid-route'})
    await wait('dashboard')
    pass('invalid hash redirect')
    // Complete a stale render after the next transition. It cannot replace
    // the newer page, run its hooks, or change its document title.
    await page.evaluate(()=>{
      const render=App.prepareRoute
      App.prepareRoute=function(...args){
        if(this.currentView!=='digital-learning')return render.apply(this,args)
        return new Promise(resolve=>{
          window.releaseView=()=>{App.prepareRoute=render;resolve('obsolete view')}
        })
      }
      App.navigateTo('digital-learning')
      App.navigateTo('digital-id')
    })
    await wait('digital-id')
    await page.evaluate(()=>window.releaseView())
    await page.waitForTimeout(120)
    assert.ok(!await page.getByText('obsolete view').count())
    await wait('digital-id')
    pass('obsolete legacy render discarded')
  } else {
    await page.evaluate(()=>App.navigateTo('settings'))
    await wait('__access_denied_settings__','erp')
    await page.getByText('Access Denied',{exact:true}).waitFor()
    await page.evaluate(()=>{location.hash='#/admin-management'})
    await wait('dashboard','erp')
    await reload('dashboard','erp')
    pass('settings denial, unauthorized hash and ERP refresh')
    for(const ws of ['lms','erp','lms']){
      await page.evaluate(ws=>App.switchStudentWorkspace(ws),ws)
      await wait('dashboard',ws)
    }
    await reload('dashboard','lms')
    pass('repeated ERP/LMS switching and LMS restoration')
    await page.evaluate(()=>App.openAttendanceFromLms())
    await wait('attendance-history','erp')
    await page.goBack()
    await wait('dashboard','lms')
    await page.goForward()
    await wait('attendance-history','erp')
    await page.goBack()
    await wait('dashboard','lms')
    pass('attendance quick link, back and forward')
    await page.evaluate(()=>{location.hash='#/digital-learning'})
    await wait('digital-learning','lms')
    await reload('digital-learning','lms')
    pass('direct LMS link and refresh')
    await page.waitForTimeout(900)
    await page.evaluate(()=>App.logout())
    await page.locator('#modal-footer button').last().click()
    await input.waitFor()
    assert.deepEqual(await page.evaluate(()=>[sessionStorage.getItem('campusone_student_ws_pref'),
      localStorage.getItem('pas_session_user'),RealtimeSyncService.getDiagnostics().activeCount]),[null,null,0])
    await input.fill(email)
    await secret.fill(password)
    await secret.press('Enter')
    await wait('dashboard','erp')
    pass('logout clears workspace and login restores default ERP')
  }
  await page.waitForTimeout(800)
  await page.evaluate(()=>firebase.auth().signOut())
  await input.waitFor()
  assert.equal(await page.locator('#view-container').count(),0)
  assert.equal(await page.evaluate(()=>RealtimeSyncService.getDiagnostics().activeCount),0)
  pass('SDK session loss removes protected content and listeners')
  const unexpected=Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED') &&
    !(role==='ADMIN' && (e.includes('http | local:9099 400') ||
      e.includes('Failed to load resource: the server responded with a status of 400'))))
  assert.deepEqual(unexpected,[])
}
