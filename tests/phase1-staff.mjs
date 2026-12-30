// Install playwright-core under node_modules/phase1-tools or set PLAYWRIGHT_PATH.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { build } from 'vite'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || '../node_modules/phase1-tools/node_modules/playwright-core')
const output = await build({
  configFile: false, logLevel: 'error',
  plugins: [{
    name: 'staff-test',
    resolveId: id => id === 'staff-test' ? '\0staff-test' : null,
    load: id => id === '\0staff-test' ? `
      import {createElement as h, StrictMode} from 'react'
      import {createRoot} from 'react-dom/client'
      import {ExamResultsView} from '/src/erp/ExamResultsView.tsx'
      import {FacultyView} from '/src/erp/FacultyView.tsx'
      import {installOverlayBridge, SharedOverlays} from '/src/ui/Overlays.tsx'
      installOverlayBridge()
      createRoot(document.getElementById('app')).render(h(StrictMode,null,h(FacultyView),h(ExamResultsView),h(SharedOverlays)))
    ` : null
  }],
  build: { write: false, rollupOptions: { input: 'staff-test', output: { format: 'iife' } } }
})
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
try {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block' })
  page.setDefaultTimeout(4000)
  const errors = []
  page.on('pageerror', err => { errors.push(err.message); console.error(err.message) })
  await page.setContent('<div id="app"></div>')
  await page.evaluate(() => {
    window.UIService = {}
    window.authService = { getCurrentUser: () => ({ role: 'ADMIN' }) }
    window.studentService = { getStudentsFromFirestore: async () => [{ id: 'demo@poornima.org', name: 'Demo' }] }
    window.subjectService = { getSubjectsFromFirestore: async () => [{ id: 'math', name: 'Math' }] }
    window.classService = { getClassesFromFirestore: async () => [] }
    window.ExamResultService = { createResult: async data => { window.result = data } }
    window.AuthorizationService = { isAcademicStaff: () => false, getRoleDisplayName: role => role }
    window.facultyService = {
      loadFaculty: async () => ({ facultyList: [] }),
      generateOfficialEmail: () => 'staff@poornima.org',
      addFaculty: async data => { window.saved = data; return data }
    }
    window.departmentService = { getDepartmentsFromFirestore: () => !window.staffTest ? Promise.resolve([]) : new Promise((resolve, reject) => {
      window.resolveDepartments = resolve
      window.failDepartments = () => reject(Error('offline'))
    }) }
  })
  await page.addScriptTag({ content: output.output[0].code })
  await page.locator('[data-action="ExamResultsView.openAddModal"]').click()
  await page.selectOption('#res-student', 'demo@poornima.org')
  await page.selectOption('#res-sem', '2')
  await page.selectOption('#res-subject', 'math')
  await page.fill('#res-marks', '80')
  await page.getByRole('button', { name: 'Add Result', exact: true }).last().click()
  const result = await page.evaluate(() => window.result)
  assert.equal(result.studentId, 'demo@poornima.org')
  assert.equal(result.subjectId, 'math')
  console.log('BUG-01 offline result dialog passed')
  await page.evaluate(() => { window.staffTest = true })
  const open = () => page.locator('[data-action="FacultyView.openAddModal"]').click()
  const dept = page.locator('#m-fac-dept')
  await open()
  assert.ok(await dept.isDisabled())
  await page.evaluate(() => window.failDepartments())
  await page.getByText('Unable to load departments.').waitFor()
  await page.getByText('Retry').click()
  await page.evaluate(() => window.resolveDepartments([]))
  await page.getByText('No active departments available.').waitFor()
  await page.getByText('Retry').click()
  await page.evaluate(() => { window.late = window.resolveDepartments })
  await page.getByText('Cancel', { exact: true }).click()
  await open()
  await page.evaluate(() => {
    window.resolveDepartments([{ id: 'a', name: 'Math', status: 'ACTIVE' }, { id: 'b', name: 'Old', status: 'INACTIVE' }])
    window.late([{ id: 'c', name: 'Stale', status: 'ACTIVE' }])
  })
  await dept.selectOption('Math')
  assert.equal(await dept.locator('option').count(), 2)
  await page.fill('#m-fac-fname', 'Demo')
  await page.fill('#m-fac-lname', 'Staff')
  await page.fill('#m-fac-empid', 'TEST')
  await page.selectOption('#m-fac-designation', 'Professor')
  await page.selectOption('#m-fac-role-val', 'LIBRARIAN')
  await page.getByRole('button', { name: 'Add Staff', exact: true }).last().click()
  const saved = await page.evaluate(() => window.saved)
  assert.equal(saved.department, 'Math')
  assert.equal(saved.staffRole, 'LIBRARIAN')
  assert.deepEqual(errors, [])
  console.log('BUG-02 offline staff dialog passed')
} finally {
  await browser.close()
}
