// Test-only adapter. Compile the actual router and React modules once per suite.
// Fresh VM state per scenario, with server rendering sharing React's dispatcher.
import {build} from 'vite'
import react from '@vitejs/plugin-react'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {runInContext} from 'node:vm'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import reference from './reference.cjs'

const require=createRequire(import.meta.url)
const toPosix=p=>p.replaceAll('\\','/')
const srcRoot=toPosix(resolve(process.cwd(),'src'))
const entry=toPosix(resolve(srcRoot,'phase5-vm.tsx'))
const expose={
  StudentDashboard:'export {LearningDashboard, CampusDashboard}',
  DigitalLearningView:'export {workspace}',
  QuizView:'export {createPage}'
}
const hooks={
  AttendanceHistoryView:'Object.assign(state,window.AttendanceHistoryView.state)',
  ExamFormView:'window.ExamFormView=Object.assign(state,{renderDashboard,startApplication})'
}
const testEntry=`
import {router} from './routing/router'
import {StudentSidebar} from './ui/Sidebars'
import {LearningDashboard,CampusDashboard} from './dashboards/StudentDashboard'
import {studentDashboard} from './dashboards/StudentData'
import {AttendanceHistoryView} from './erp/AttendanceHistoryView'
import {ExamFormView} from './erp/ExamFormView'
import {workspace} from './modules/DigitalLearningView'
import {createPage} from './modules/QuizView'
import {renderToStaticMarkup} from 'react-dom/server'

const render=node=>renderToStaticMarkup(node).replaceAll('&#x27;',"'")
const user=authService.getCurrentUser()
window.FirebaseService??={}
window.FirebaseService.auth={currentUser:user}
Object.assign(router,{session:{...user,active:true},connected:true})
window.App=router
router.renderStudentSidebar=(ws,unreadCount,badgeText)=>render(<StudentSidebar {...{ws,unreadCount,badgeText}}/>)
const findLink=node=>Array.isArray(node)?node.map(findLink).find(Boolean):
  node?.props?.href==='#/attendance-history'?node:node?.props?findLink(node.props.children):null
window.DashboardStudent=Object.assign(studentDashboard,{
  renderLmsDashboard(user){
    const tree=LearningDashboard({user,data:studentDashboard})
    const link=findLink(tree)
    window.attendanceLink=link
    return render(tree)
  },
  renderErpDashboard:user=>render(<CampusDashboard user={user} data={studentDashboard}/>)
})
window.AttendanceHistoryView={state:{},render:()=>render(<AttendanceHistoryView/>)}
window.mountExam=()=>{
  render(<ExamFormView/>)
  const dashboard=window.ExamFormView.renderDashboard
  window.ExamFormView.renderDashboard=student=>render(dashboard(student))
}
window.DigitalLearningView=workspace
window.QuizView=createPage({refresh(){},active:()=>true})
for(const model of [workspace,window.QuizView]){
  const view=model.renderStudentView.bind(model)
  model.renderStudentView=(...args)=>render(view(...args))
}
`
async function compile(){
  const seen=new Set()
  const result=await build({root:srcRoot,configFile:false,publicDir:false,logLevel:'silent',
    plugins:[{
      name:'vm-only',enforce:'pre',
      resolveId(id){if(toPosix(id)===entry)return entry},
      load(id){if(toPosix(id)===entry)return testEntry},
      transform(code,id){
        const name=toPosix(id).match(/\/src\/(?:erp|modules|dashboards)\/(\w+)\.tsx$/)?.[1]
        if(Object.hasOwn(expose,name)){seen.add(name);return code+'\n'+expose[name]}
        if(Object.hasOwn(hooks,name)){
          assert.ok(code.includes('useLayoutEffect('),name)
          seen.add(name)
          return code.replace('useLayoutEffect(',hooks[name]+'\n  useLayoutEffect(')
        }
      }
    },react()],
    define:{'process.env.NODE_ENV':'"production"'},
    build:{write:false,minify:false,lib:{entry,formats:['cjs']},
      rolldownOptions:{external:[/^react(?:-dom)?(?:\/|$)/]}}})
  assert.equal(seen.size,5)
  const chunks=(Array.isArray(result)?result[0]:result).output.filter(item=>item.type==='chunk')
  assert.equal(chunks.length,1)
  return chunks[0].code
}
const typed=require('./mode.cjs')
const bundle=typed ? await compile() : null
const loaded=new WeakSet()
export function loadVM(ctx,file){
  if(!typed)return runInContext(reference.original(file,'utf8'),ctx,{filename:'pinned/'+file})
  if(file.startsWith('js/services/')||file==='dist/js/utils/campusone.js'){
    const output=file.startsWith('dist/')?file:'dist/'+file
    return runInContext(readFileSync(output,'utf8'),ctx,{filename:output})
  }
  assert.ok(['js/app.js','js/views/dashboardStudent.js','js/views/attendanceHistoryView.js',
    'js/views/examFormView.js','js/views/digitalLearningView.js','js/views/quizView.js'].includes(file),file)
  if(!loaded.has(ctx)){
    ctx.require=name=>{
      assert.match(name,/^react(?:-dom)?(?:\/|$)/)
      return require(name)
    }
    runInContext('(function(){'+bundle+'\n})()',ctx,{filename:'typed-react-vm.cjs'})
    loaded.add(ctx)
  }
  if(file==='js/views/examFormView.js')ctx.mountExam()
}
