const assert=require('node:assert/strict')
const fs=require('node:fs')
module.exports=async({page,role,log})=>{
  const prior=JSON.parse(fs.readFileSync('migration-docs/PHASE_3_2_VERIFICATION.json'))
  const aliases=prior.services.filter(e=>e.source).flatMap(entry=>entry.globals||[])
  const result=await page.evaluate(keys=>{
    const sdk=window.firebase
    return {
      roles:[getDashboardForRole('ADMIN'),getDashboardForRole('student'),getDashboardForRole('unknown')],
      identity:[FirebaseService.auth===sdk.auth(),FirebaseService.db===sdk.firestore(),
        sdk.apps.length===1,sdk.app().options.projectId==='demo-campusone',window.BackendSimulationService===CloudFunctionsService],
      version:sdk.SDK_VERSION,
      services:keys.filter(k=>!window[k]),
      globals:['DashboardAdmin','DashboardStudent','DigitalLearningView','QuizView','QRScannerModal','LogoComponent'].filter(k=>k in window),
      dependencies:['lucide','Chart','XLSX','html2pdf','docx'].map(k=>typeof window[k]),
      storage:typeof sdk.storage,messaging:typeof sdk.messaging,
      icons:document.querySelectorAll('svg.lucide').length,
      fonts:document.fonts.status,
      paths:performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(p=>/^\/(js|css|assets)\//.test(p))
    }
  },aliases)
  log.integration=result
  assert.equal(result.version,'10.8.1')
  assert.deepEqual(result.roles,['dashboard','dashboard',null])
  assert.deepEqual(result.identity,[true,true,true,true,true])
  assert.deepEqual(result.services,[])
  if(!log.observe)assert.deepEqual(result.globals,[])
  assert.deepEqual(result.dependencies,['object','function','object','function','object'])
  assert.ok(result.icons>0)
  if(role==='ADMIN'){
    await page.evaluate(()=>{
      window.modalCalls=0
      UIService.openModal('Boundary','<input id="synchronous-field">',[
        {text:'Close probe',onClick(){window.modalCalls++;UIService.closeModal()}}
      ])
      document.querySelector('#synchronous-field').value='kept'
      UIService.showToast('Boundary','info',100)
    })
    assert.equal(await page.locator('#synchronous-field').inputValue(),'kept')
    await page.getByText('Close probe',{exact:true}).click()
    assert.deepEqual(await page.evaluate(()=>[modalCalls,document.querySelectorAll('#global-modal-backdrop.active').length]),[1,0])
    await page.waitForTimeout(500)
    result.modal='synchronous field, retained state, single action and close'
  }
}
