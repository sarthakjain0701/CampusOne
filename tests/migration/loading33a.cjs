// Supplemental original vs production loading captures. No HTTP requests
// leave the browser. Firebase readiness and login use isolated pending promises.
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const fs = require('node:fs')
const { resolvePlaywrightPath } = require('./playwrightPath.cjs');
const {chromium} = require(resolvePlaywrightPath())
const runtime=__dirname+'/node_modules/.runtime'
const out=runtime+'/results' + require('./results.cjs') + '/phase34/loading'
const origin='http://127.0.0.1:52749'
const matrix=[[1440,900],[1920,1080],[1366,768],[1024,768],[768,1024],[390,844],[360,800]]
async function run(browser,mode) {
  const context=await browser.newContext({timezoneId:'Asia/Kolkata',locale:'en-US',serviceWorkers:'block'})
  const page=await context.newPage()
  const dir=out+'/'+mode
  const files=mode==='original'?require('./reference.cjs').browserFiles():null
  fs.mkdirSync(dir,{recursive:true})
  const events=[]
  page.on('pageerror',e=>events.push(e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type()))events.push(m.text().slice(0,120))})
  await context.routeWebSocket('**/*',socket=>socket.close())
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url())
    const path=url.pathname.slice(1)||'index.html'
    if(url.origin===origin && /^(index\.html|(?:assets|css|js)\/[\w./-]+)$/.test(path) && !path.includes('..')){
      if(path==='js/app.js'){
        const body=`
          if (!PAMS_CONFIG.LOCAL_UAT_MODE) throw Error('UAT required');
          FirebaseService.init=()=>Promise.resolve(null);
          authService.login=()=>new Promise(()=>{});
        ` + (files?files.get(path).toString():fs.readFileSync('dist/'+path,'utf8'))
        return route.fulfill({contentType:'text/javascript',body})
      }
      if(!files)return route.fulfill({path:'dist/'+path})
      assert.ok(files.has(path),path)
      return route.fulfill({body:files.get(path),contentType:path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':path.endsWith('.png')?'image/png':'image/jpeg'})
    }
    const asset=runtime+'/assets/'+createHash('sha256').update(url.href).digest('hex')
    if(url.protocol==='https:' && fs.existsSync(asset)){
      const type=url.hostname==='fonts.gstatic.com'?'font/woff2':url.hostname==='fonts.googleapis.com'?'text/css':'application/javascript'
      return route.fulfill({path:asset,contentType:type,headers:{'access-control-allow-origin':'*'}})
    }
    events.push('unexpected '+url.host)
    await route.abort()
  })
  // Hold DOMContentLoaded until the original empty entry is captured.
  await page.addInitScript(()=>{
    document.addEventListener('DOMContentLoaded',e=>{
      e.stopImmediatePropagation()
      window.begin=()=>document.dispatchEvent(new Event('DOMContentLoaded'))
    },{once:true})
  })
  async function capture(label) {
    for (const [width,height] of matrix) {
      await page.setViewportSize({width,height})
      await page.evaluate(()=>document.fonts.ready.then(()=>true))
      if(width===1024 || width===390)await page.waitForTimeout(260)
      await page.screenshot({type:'jpeg',quality:87,path:dir+'/'+label+'-'+width+'x'+height+'.jpg'})
    }
  }
  await page.goto(origin+'/?uat=1',{waitUntil:'load'})
  assert.equal(await page.locator('#app > *').count(),0)
  await capture('initial')
  await page.evaluate(()=>window.begin())
  await page.fill('#login-email','synthetic@poornima.org')
  await page.fill('#login-password','test-only')
  await page.press('#login-password','Enter')
  await page.waitForSelector('#btn-login-submit:disabled')
  assert.equal(await page.locator('#view-container').count(),0)
  await capture('pending')
  assert.deepEqual(events,[])
  await context.close()
}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']})
  try{
    for(const mode of ['original','preview']) await run(browser,mode)
  } finally {await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,530));process.exitCode=1})
