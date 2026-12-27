// White-box tests observe the same local models as before. Only the isolated
// browser harness requests this in-memory build. No production test hooks.
import {build} from 'vite'
import react from '@vitejs/plugin-react'
import assert from 'node:assert/strict'

export async function instrumentedShell(){
  const seen=new Set()
  const hooks={
    AdminDashboard:'Object.defineProperty(window,"DashboardAdmin",{get:()=>adminDashboard})',
    StudentData:'Object.defineProperty(window,"DashboardStudent",{get:()=>studentDashboard})',
    DigitalLearningView:'window.DigitalLearningView=learning',
    QuizView:`window.QuizView={
      get state(){
        const {loading,error,mode,quizzes,activeSubmission,submissionsMap}=session
        return {loading,error,mode,quizzes,activeSubmission,submissionsMap}
      },
      async loadData(){await current?.loadData()}
    }`,
    MidTermMarksView:'window.MidTermMarksView={afterRender:()=>preloadStudentMarks?.()}'
  }
  const locals={AdminLeaveView:'{state,loadData}',FacultyLeaveView:'{state,loadData}',LeaveApprovalView:'{state,loadData}',
    MarkAttendanceView:'model',ReportsView:'{state}',DepartmentsView:'model',SubjectsView:'model',ClassesView:'model'}
  const expose={
    name:'observe-models',enforce:'pre',
    transform(source,id){
      const name=id.match(/\/src\/(?:dashboards|erp|modules)\/(\w+)\.tsx?$/)?.[1]
      if(Object.hasOwn(hooks,name)){
        seen.add(name)
        return source+'\n'+hooks[name]
      }
      if(!Object.hasOwn(locals,name))return
      seen.add(name)
      const anchor=source.includes('useCatalog(')?'const model = useCatalog(':'useLayoutEffect('
      const start=source.indexOf(anchor)
      assert.ok(start>=0,name)
      const point=source.lastIndexOf('\n',start)
      const probe=`
  ReactProbeEffect(()=>{
    window.${name}=${locals[name]}
    return ()=>{delete window.${name}}
  },[])`
      return "import {useLayoutEffect as ReactProbeEffect} from 'react'\n"+source.slice(0,point)+probe+source.slice(point)
    }
  }
  const result=await build({configFile:false,root:process.cwd()+'/src',publicDir:false,logLevel:'silent',
    plugins:[expose,react()],define:{'process.env.NODE_ENV':'"production"'},
    build:{write:false,minify:true,lib:{entry:process.cwd()+'/src/main.tsx',formats:['iife'],name:'CampusOneShell'}}})
  assert.equal(seen.size,Object.keys(locals).length+Object.keys(hooks).length)
  return (Array.isArray(result)?result[0]:result).output[0].code
}
