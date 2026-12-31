// Standalone checks against the built application. No historical source,
// browser permissions, network, real service worker or Firebase connection.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = path => fs.readFileSync('dist/' + path)
const html = read('index.html').toString()
const local = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1])
assert.equal(local.length, 49)
assert.equal(new Set(local).size, 49)
assert.deepEqual(local.slice(0, 6), [
  'js/config.js', 'js/config/localUatBootstrap.js', 'js/config/roleConfig.js',
  'js/utils/campusone.js', 'js/mock/mockData.js', 'js/services/dataStore.js'
])
assert.ok(local.slice(5,-1).every(path => /^js\/services\/\w+\.js$/.test(path)))
assert.equal(local.at(-1),'js/app.js')
assert.ok(!fs.existsSync('js'))
assert.ok(!fs.existsSync('js_backup_syntax_fix'))
const toPosix = p => p.replaceAll('\\', '/')
const files = fs.readdirSync('dist',{recursive:true,withFileTypes:true})
  .filter(f => f.isFile()).map(f => toPosix(f.parentPath + '/' + f.name).replace(/^dist\//,''))
assert.deepEqual(files.sort(), [...local, 'index.html','firebase-messaging-sw.js',
  ...fs.readdirSync('css').map(path => 'css/' + path),
  ...fs.readdirSync('assets',{recursive:true,withFileTypes:true})
    .filter(f => f.isFile()).map(f => toPosix(f.parentPath + '/' + f.name))].sort())
const worker = 'firebase-messaging-sw.js'
assert.ok(read(worker).equals(fs.readFileSync(worker)))
const routes = new Map(), imports = []
vm.runInNewContext(read(worker).toString(), {
  self:{addEventListener:(type,callback)=>routes.set(type,callback)},
  importScripts:url=>imports.push(url)
})
assert.deepEqual(imports,['app','messaging'].map(name=>'https://www.gstatic.com/firebasejs/10.8.1/firebase-'+name+'-compat.js'))
assert.equal(typeof routes.get('push'),'function')
assert.equal(typeof routes.get('notificationclick'),'function')

async function registration(){
  const calls=[], registration={}
  const messaging={
    async getToken(options){
      assert.equal(options.serviceWorkerRegistration,registration)
      assert.equal(options.vapidKey,'local-fixture')
      calls.push('token')
      return 'test-only'
    },
    onMessage(){return ()=>{}}
  }
  const ctx=vm.createContext({
    navigator:{serviceWorker:{register:async path=>{calls.push(path);return registration}}},
    firebase:{messaging:()=>messaging},
    Notification:{requestPermission:async()=>'granted'},
    PAMS_CONFIG:{FCM_VAPID_PUBLIC_KEY:null},
    localStorage:{setItem(){}}
  })
  ctx.window=ctx
  vm.runInContext(read('js/services/pushNotificationService.js').toString(),ctx)
  const request=()=>ctx.PushNotificationService.requestPermissionAndRegister({uid:'fixture',email:'test@example.invalid'})
  assert.equal((await request()).registered,false)
  assert.deepEqual(calls,[])
  ctx.PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY='local-fixture'
  assert.equal((await request()).registered,true)
  assert.deepEqual(calls,['/'+worker,'token'])
  console.log('Output inventory, startup order and isolated worker registration passed')
}
registration().catch(error=>{console.error(error);process.exitCode=1})
