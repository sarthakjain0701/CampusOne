import reference from './reference.cjs'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { build, transformWithOxc } from 'vite'
import react from '@vitejs/plugin-react'
import { renderToStaticMarkup } from 'react-dom/server'

// Verify real TSX compilation
// with the plugin and React rendering separately, without touching #app.
const entry = process.cwd() + '/src/campusone-jsx-check.tsx'
const result = await build({
  configFile: false, publicDir: false, logLevel: 'silent',
  plugins: [react(), {
    name: 'jsx-check',
    resolveId(id) { if (id === entry) return id },
    load(id) { if (id === entry) return 'const value: string = "ok"; export default <span>{value}</span>' },
  }],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: { entry, formats: ['es'] } },
})
const code = (Array.isArray(result) ? result[0] : result).output[0].code
const element = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default
assert.equal(renderToStaticMarkup(element), '<span>ok</span>')

const original = reference.original('index.html','utf8')
const actual = readFileSync('dist/index.html','utf8')
const block = original.match(/<script src="js\/utils\/validation.js"><\/script>\s*<script src="js\/utils\/attendanceCalculator.js"><\/script>\s*<script src="js\/utils\/qrGenerator.js"><\/script>/)[0]
const login = '<script src="js/views/loginView.js"></script>'
let expected = original.replace(block,'<script src="js/utils/campusone.js"></script>').replace(login,'')
const dashboards = ['Admin', 'LabAssistant', 'Librarian', 'Faculty', 'Student'].map(role=>'js/views/dashboard'+role+'.js')
dashboards.push(...['departmentsView','classesView','assignmentsView','studentsView','facultyView','bulkImportModal','adminManagementView','profileView','changePasswordView','markAttendanceView','attendanceHistoryView','facultyLeaveView','leaveApprovalView','adminLeaveView','laboratoryView','labProblemReportView','myLabReportsView','adminLabReportsView','notificationsView','settingsView','digitalIdView','holidayCalendarView','hallTicketView','examFormView','examFormManagementView','examResultsView','midTermMarksView','reportsView','timetableView','subjectsView','digitalLearningView','digitalLearningLabAssistantView','quizView','libraryView','libraryBooksView','libraryCirculationView','libraryPlaceholderViews','librarian/librarySettingsView'].map(name=>'js/views/'+name+'.js'))
dashboards.push(...JSON.parse(readFileSync('migration-docs/PHASE_3_3D_VERIFICATION.json')).views.inactiveLegacy,
  'js/components/logoComponent.js','js/components/qrScannerModal.js')
for (const file of dashboards) {
  expected = expected.replace(`<script src="${file}"></script>`,'')
  assert.ok(!actual.includes(file))
}
// Only two obsolete section comments and tag-removal whitespace were retired.
expected=expected.replace('  <!-- View Controllers -->\n','').replace('  <!-- Librarian Views -->\n','').replace(/\n(?:[ \t]*\n)+/g,'\n\n')
assert.equal(actual,expected)
assert.equal(actual,readFileSync('index.html','utf8'))
assert.equal(actual.split('src="js/app.js"').length,2)
assert.ok(!actual.includes('loginView.js'))
const paths = new Set(['firebase-messaging-sw.js','CampusOne_Mobile_UI_reference.html',
  ...readdirSync('assets',{recursive:true,withFileTypes:true})
    .filter(d=>d.isFile()).map(d=>d.parentPath+'/'+d.name)])
for (const [,file] of original.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) {
  if(!file.startsWith('js/utils/')) paths.add(file)
}
assert.equal(paths.size,116)
assert.ok(paths.delete('CampusOne_Mobile_UI_reference.html'))
assert.ok(paths.delete('js/views/loginView.js'))
for (const file of dashboards) assert.ok(paths.delete(file))
const shell = await build({
  configFile:false, root:process.cwd()+'/src', publicDir:false, logLevel:'silent', plugins:[react()],
  define:{'process.env.NODE_ENV':'"production"'},
  build:{write:false, minify:true, lib:{entry:process.cwd()+'/src/main.tsx',formats:['iife'],name:'CampusOneShell'}}
})
const bundle=(Array.isArray(shell)?shell[0]:shell).output[0].code
assert.ok(bundle.includes('react.transitional.element') && bundle.includes('login-form'))
let services=0
for(const file of paths) {
  if (file==='js/app.js') assert.equal(readFileSync('dist/'+file,'utf8'),bundle)
  else if (file==='js/config.js'||file==='js/mock/mockData.js') {
    const input=file==='js/config.js'?'src/config/public.ts':'src/data/catalog.ts'
    const options={target:'esnext',sourcemap:false}
    const typed=await transformWithOxc(readFileSync(input,'utf8'),input,{...options,lang:'ts'})
    const prior=await transformWithOxc(reference.original(file,'utf8'),file,{...options,lang:'js'})
    assert.equal(typed.code,prior.code,file)
    assert.equal(readFileSync('dist/'+file,'utf8'),typed.code,file)
  } else if (file.startsWith('js/config/')) {
    const path = process.cwd()+'/src/'+file.slice(3,-3)+'.ts'
    const transformed=await transformWithOxc(readFileSync(path,'utf8'),path,{lang:'ts',target:'esnext',sourcemap:false})
    assert.equal(readFileSync('dist/'+file,'utf8'),transformed.code)
  } else if (file.startsWith('js/services/')) {
    const ts = process.cwd()+'/src/'+file.slice(3,-3)+'.ts'
    const output = await transformWithOxc(readFileSync(ts,'utf8'),ts,{lang:'ts',target:'esnext',sourcemap:false})
    assert.equal(readFileSync('dist/'+file,'utf8'),'// CampusOne typed service\n'+output.code,file)
    services++
  } else assert.deepEqual(readFileSync('dist/'+file),readFileSync(file),file)
}
assert.equal(services,43)
const emitted = readdirSync('dist',{recursive:true,withFileTypes:true}).filter(d=>d.isFile())
  .map(d=>(d.parentPath+'/'+d.name).slice('dist/'.length))
assert.deepEqual(emitted.sort(),[...paths,'index.html','js/utils/campusone.js'].sort())
console.log('React TSX render passed. Verified all',emitted.length,'frontend outputs and the exact HTML substitution.')
