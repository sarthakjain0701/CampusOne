// Byte lineage is also checked by build31. Independently exercise the actual
// classic globals and data-store initialization in two isolated contexts.
const vm=require('node:vm')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {original}=require('./reference.cjs')
const {createHash}=require('node:crypto')
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const time=Date.UTC(2026,11,24,3)
class Clock extends Date {
  constructor(...args){super(...(args.length?args:[time]))}
  static now(){return time}
}
function sample(typed,initial){
  const storage=new Map(initial)
  const ctx=vm.createContext({Date:Clock,localStorage:{
    getItem:key=>storage.get(key)??null, setItem:(key,value)=>storage.set(key,String(value)),
    removeItem:key=>storage.delete(key)
  }})
  ctx.window=ctx
  const load=path=>vm.runInContext(typed?fs.readFileSync('dist/'+path,'utf8'):original(path,'utf8'),ctx,{filename:path})
  load('js/config.js')
  const config=ctx.PAMS_CONFIG
  assert.equal(vm.runInContext('PAMS_CONFIG === window.PAMS_CONFIG',ctx),true)
  load('js/mock/mockData.js')
  const data=ctx.MOCK_DATA
  assert.equal(vm.runInContext('MOCK_DATA === window.MOCK_DATA',ctx),true)
  assert.equal(Object.keys(data).length,18)
  const n=data.faculty.length
  vm.runInContext('MOCK_DATA.faculty.unshift({id:"fixture"})',ctx)
  assert.equal(data.faculty.length,n+1)
  assert.equal(data.faculty.shift().id,'fixture')
  const before=structuredClone(data)
  load('js/services/dataStore.js')
  assert.equal(ctx.MOCK_DATA,data)
  assert.equal(ctx.PAMS_CONFIG,config)
  return {config:structuredClone(config),before,after:structuredClone(data),storage:[...storage]}
}
module.exports=function compare(){
  const result=[]
  for(const initial of [[],[['pams_departments','[]'],['pams_notifications','[{"id":"existing"}]']]]){
    const old=sample(false,initial),actual=sample(true,initial)
    assert.deepEqual(actual,old)
    assert.equal(digest(actual),digest(old))
    result.push({records:Object.values(actual.before).reduce((n,rows)=>n+rows.length,0),keys:actual.storage.length,digest:digest(actual)})
  }
  return result
}
if(require.main===module)console.log(JSON.stringify(module.exports()))
