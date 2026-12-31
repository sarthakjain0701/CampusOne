// Two independent, sequential VMs. Neither exposes fetch, a real SDK or Node APIs.
const vm=require('node:vm');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const batch=Number(process.argv[2]||0);
const read=file=>(file==='index.html'||file.startsWith('js/') ? require('./reference.cjs').original(file,'utf8') : fs.readFileSync(file,'utf8'));
const files=[...read('index.html').matchAll(/src="(js\/services\/[^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(files).size,43);
assert.equal(files.length,43);
assert.ok(Number.isInteger(batch) && batch>=0 && batch<=9);
const clock=Date.UTC(2026,11,24,3);
const admin={email:'admin@example.invalid',uid:'a1',name:'Test',role:'ADMIN',status:'ACTIVE'};
function runtime(dist){
  const storage=new Map(),ops=[],observers=[];
  const record=(...args)=>ops.push(args);
  const faults={commit:false,rollback:false};
  const db={
    useEmulator:(...a)=>record('dbEmulator',...a),
    collection(name){
      record('collection',name);
      const chain={
        doc(id='generated'){
          const path=name+'/'+id;
          return {id,path,async get(){
            record('get',path);
            const data=path==='users/'+admin.uid?faults.profile:path==='admins/'+admin.email?admin:name==='classes'?{name:'Old',semester:3}:null;
            return {exists:!!data,id,data:()=>data};
          },async set(...a){record('set',path,...a)},async update(...a){record('update',path,...a)}};
        },
        async add(data){record('add',name,data);return this.doc()},
        async get(){record('query',name);return {empty:true,docs:[],size:0,forEach(){}}}
      };
      for(const op of ['where','orderBy','limit','startAfter'])chain[op]=(...args)=>{record(op,...args);return chain};
      return chain;
    },
    batch(){record('batch');return {
      set:(ref,...args)=>record('batch.set',ref.path,...args),
      update:(ref,...args)=>record('batch.update',ref.path,...args),
      commit:async()=>{record('commit');if(faults.commit)throw new Error('write failed')}
    }},
    async runTransaction(fn){
      record('transaction');
      const value=await fn({get:ref=>ref.get(),update:(ref,...args)=>record('tx.update',ref.path,...args)});
      record('endTransaction');return value;
    }
  };
  const primary={currentUser:{...admin},useEmulator:(...args)=>record('authEmulator',...args),
    async setPersistence(mode){record('persistence',mode)},
    onAuthStateChanged(cb){observers.push(cb);return ()=>{}},
    async signInWithEmailAndPassword(email){
      record('login',email);
      if(faults.login)throw {code:faults.login};
      return {user:primary.currentUser};
    },
    async signOut(){record('signOut')},
    async sendPasswordResetEmail(email){record('reset',email)}
  };
  const secondary={async createUserWithEmailAndPassword(email){record('secondaryCreate',email);return {user:{
      uid:'provisioned',async updateProfile(data){record('profile',data)},
      async delete(){record('rollback');if(faults.rollback)throw new Error('rollback failed')}
    }}},
    useEmulator:(...args)=>record('secondaryAuthEmulator',...args),
    async signOut(){record('secondarySignOut')}};
  const firebase={apps:[],auth:Object.assign(()=>primary,{Auth:{Persistence:{LOCAL:'local'}}}),
    firestore:Object.assign(()=>db,{FieldValue:{serverTimestamp:()=>({sentinel:'serverTime'})}}),
    initializeApp(_,name){
      record('initialize',name);
      const app={auth:()=>name?secondary:primary,async delete(){record('secondaryDelete');firebase.apps.splice(firebase.apps.indexOf(app),1)}};
      firebase.apps.push(app);return app;
    }};
  const ctx=vm.createContext({
    console:{info(){},log(){},warn(){},error(){}},firebase,
    location:{hostname:'127.0.0.1'},crypto:{getRandomValues:bytes=>bytes.fill(1)},
    PAMS_CONFIG:{LOCAL_UAT_MODE:true,AUTH_EMULATOR_URL:'http://127.0.0.1:9099',FIREBASE_CONFIG:{projectId:'demo-campusone'},ACADEMIC_YEAR:'2026-27'},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
    Date:class extends Date{constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}}
  });
  ctx.window=ctx;
  vm.runInContext('Math.random=()=>0.125',ctx);
  const load=file=>vm.runInContext(read(file),ctx,{filename:file});
  if(dist) load('dist/js/utils/campusone.js');
  else for(const name of ['validation','attendanceCalculator','qrGenerator']) load('js/utils/'+name+'.js');
  load((dist?'dist/':'')+'js/config/roleConfig.js');
  load((dist?'dist/':'')+'js/mock/mockData.js');
  const api={};
  for(const file of files){
    if(dist)assert.ok(read('dist/'+file).startsWith('// CampusOne typed service'));
    load((dist?'dist/':'')+file);
    for(const [,key] of read(file).matchAll(/^window\.(\w+) =/gm)){
      const service=ctx[key];
      assert.ok(service,key);
      api[key]=[service,...(Object.getPrototypeOf(service).constructor.name==='Object'?[]:[Object.getPrototypeOf(service)])].flatMap(obj=>Object.entries(Object.getOwnPropertyDescriptors(obj))
        .filter(([k,d])=>k!=='constructor'&&(typeof d.value==='function'||d.get))
        .map(([k,d])=>[k,d.get?'get':d.value.length]));
    }
  }
  assert.equal(ctx.StudentDataSeeder,undefined);
  assert.equal(ctx.CloudFunctionsService,ctx.BackendSimulationService);
  assert.equal(ops.length,0);
  return {ctx,api,storage,ops,observers,primary,faults};
}
async function exercise(dist){
  const {ctx:c,api,storage,ops,observers,primary,faults}=runtime(dist);
  const checked=[];
  const fb=c.FirebaseService;
  const start=fb.init();
  assert.equal(fb.init(),start);
  assert.equal(observers.length,1);
  await observers[0](null);
  assert.equal(await start,null);
  assert.equal(c.firebase.apps.length,1);
  assert.equal(ops.filter(a=>a[0]==='initialize').length,1);
  assert.deepEqual(ops.map(a=>a[0]),['initialize','authEmulator','dbEmulator','persistence']);
  const cases=[
    async()=>{
      let calls=0;
      const detach=fb.subscribeAuthState(()=>calls++);
      await observers[0](null);
      detach();await observers[0](null);
      assert.equal(calls,2);
      c.DataStore.setCurrentUser({...admin});
      assert.equal(c.DataStore.getCurrentUser().uid,admin.uid);
      await assert.rejects(c.authService.login('a@b.com','test'),/official/);
      await c.authService.resetPassword('  Test@poornima.org ');
      assert.deepEqual(ops.at(-1),['reset','test@poornima.org']);
      const login=()=>c.authService.login('  Test@poornima.org  ','test');
      faults.login='auth/invalid-credential';
      await assert.rejects(login,/Invalid email or password/);
      assert.deepEqual(ops.at(-1),['login','test@poornima.org']);
      faults.login=null;
      faults.profile={...admin,status:'INACTIVE'};
      await assert.rejects(login,/account is inactive/);
      assert.deepEqual(ops.at(-1),['signOut']);
      faults.profile={...admin,role:'unknown'};
      await assert.rejects(login,/role is not configured/);
      faults.profile={...admin,mustChangePassword:true};
      primary.currentUser.email='Test@poornima.org';
      const forced=await login();
      assert.equal(forced.mustChangePassword,true);
      assert.equal(JSON.parse(storage.get('pas_session_user')).uid,admin.uid);
      primary.currentUser.email=admin.email;
      faults.profile=null;
      const fallback=await login();
      assert.equal(fallback.role,'ADMIN');
      assert.ok(ops.some(x=>x[0]==='set' && x[1]==='users/'+admin.uid));
      await observers[0](null);
      assert.equal(storage.has('pas_session_user'),false);
      let removed=0,received=0;
      const attach=({onNext})=>{c.next=onNext;return ()=>removed++};
      const listener=c.RealtimeSyncService;
      listener.registerListener('a',attach,{onData:()=>received++});
      c.next([1,2]);listener.registerListener('a',attach);listener.unsubscribeAll();
      assert.deepEqual([received,removed,listener.getDiagnostics().activeCount],[1,2,0]);
      return [c.AuthorizationService.canAccessLibrary(admin),c.AuthorizationService.canAccessLibrary({role:'FACULTY'}),c.UIService.getSkeletonLoader().length];
    },
    async()=>{
      const account=await c.CloudFunctionsService.provisionUser({name:'Test',email:'test@poornima.org'},'STUDENT',{sendActivationEmail:false});
      assert.equal(primary.currentUser.uid,admin.uid);
      assert.equal(c.firebase.apps.length,1);
      assert.ok(ops.some(x=>x[0]==='secondaryDelete'));
      faults.commit=true;
      const provision=()=>c.CloudFunctionsService.provisionUser({name:'Test',email:'test@poornima.org'},'STUDENT',{sendActivationEmail:false});
      await assert.rejects(provision,/Auth account rolled back/);
      assert.ok(ops.some(x=>x[0]==='rollback'));
      faults.rollback=true;
      await assert.rejects(provision,{code:'PARTIAL_PROVISIONING_RECONCILIATION_REQUIRED'});
      assert.ok(ops.some(x=>x[0]==='set' && x[1]==='provisioningFailures/test@poornima.org'));
      assert.equal(c.firebase.apps.length,1);
      assert.equal(primary.currentUser.uid,admin.uid);
      faults.commit=faults.rollback=false;
      if(dist){
        // P6-007: verify secondary Auth ALWAYS connected to loopback emulator and bad config fails closed
        const secEmuOps=ops.filter(x=>x[0]==='secondaryAuthEmulator');
        assert.equal(secEmuOps.length,3,'Every secondary Auth provisioning must attach emulator');
        for(const op of secEmuOps) assert.equal(op[1],'http://127.0.0.1:9099');
        const opsBeforeNeg=ops.length;
        const createsBefore=ops.filter(x=>x[0]==='secondaryCreate').length;
        const origUrl=c.PAMS_CONFIG.AUTH_EMULATOR_URL;
        for(const badUrl of [undefined,'','https://identitytoolkit.googleapis.com','http://evil.example:9099']){
          c.PAMS_CONFIG.AUTH_EMULATOR_URL=badUrl;
          await assert.rejects(
            c.CloudFunctionsService.provisionUser({name:'Bad',email:'bad@poornima.org'},'STUDENT',{sendActivationEmail:false}),
            /Local UAT isolation error/
          );
        }
        c.PAMS_CONFIG.AUTH_EMULATOR_URL=origUrl;
        assert.equal(ops.filter(x=>x[0]==='secondaryCreate').length,createsBefore,'Fail-closed must never call createUser');
        // Trim only the negative-case guard probe ops so core batch-2 equality stays exact
        ops.length=opsBeforeNeg;
      }
      return [account,c.PushNotificationService.sanitizeLockScreenPayload({category:'test'}),
        c.notificationService.filterForUser([{recipientRole:'ADMIN'}],admin),
        c.LearningResourceService.getCachedSubjectResources('s')];
    },
    async()=>{
      await assert.rejects(c.subjectService.addSubject({}),/required/i);
      await c.departmentService.addDepartment({name:'Test',code:'cse'});
      const cls=await c.classService.updateClass('x',{name:'New'});
      assert.equal(cls.semester,3);
      await c.assignmentService.addAssignment('f','s','c');
      assert.equal(ops.filter(x=>x[0]==='batch.set').length,2);
      await c.AttendanceAssignmentService.getFacultyAssignments('f');
      return [cls,await c.attendanceService.getStudentAttendance('u')];
    },
    async()=>[c.studentService.generateOfficialEmail('Demo',2025,'CSE','AB001'),
      c.facultyService.generateOfficialEmail('Demo','User'),c.ExcelImportService.parseCsvText('Name,Id\n"One, Two",01'),
      c.BulkImportValidationService.getMaxSemesterForProgramme('B.Tech'),await c.adminService.getAdminById(admin.email)],
    async()=>[c.AcademicCalendarService.formatDate('2024-02-29','full'),c.GoogleCalendarService.getEvents(),
      c.HolidayService.getHolidays('ALL'),c.MasterTimetableService.detectConflicts([]),
      await c.TimetableService.getAllTimetables(),c.CampusIntelligenceService.calculateWhatIfScenario(8,5,1,2)],
    async()=>{
      if(dist){
        // Corrected Phase 1 behaviour: createResult awaits permission & duplicate checks;
        // searchResults awaits repository and returns a list.
        await assert.rejects(c.ExamResultService.createResult({studentId:'a',subjectId:'b',semester:1,marks:5}),/Access Denied/i);
        const found=await c.ExamResultService.searchResults({semester:1});
        assert.ok(Array.isArray(found),'searchResults must resolve to an array');
        // Verify DataStore preserves intentionally empty lists across re-initialization
        c.localStorage.setItem(c.DataStore.STORAGE_KEYS.STUDENTS,'[]');
        c.DataStore.syncMockData();
        assert.equal(c.localStorage.getItem(c.DataStore.STORAGE_KEYS.STUDENTS),'[]','DataStore must preserve existing empty records');
      }else{
        // Historical reference evidence: original defect throws synchronously on a Promise.
        await assert.rejects(c.ExamResultService.createResult({studentId:'a',subjectId:'b',semester:1,marks:5}),/find is not a function/);
        await assert.rejects(c.ExamResultService.searchResults({semester:1}),/filter is not a function/);
      }
      return [await c.examResultRepository.getByStudent('s',2),c.ExamResultService.calculateGrade(75,100),
        c.ExamFormService.getDeadlineCutoffMs('2026-12-31'),c.hallTicketService.buildTicketId('exam','a@b.org'),
        await c.midTermMarksService.getAuditHistory('m')];
    },
    async()=>[c.QuizService.buildDeadlineMetadata('2026-12-31T15:30'),
      c.LeaveService.calculateLeaveDuration({fromDate:'2026-12-21',toDate:'2026-12-23',weeklyHolidayDays:[0]}),
      c.QRService.validateQRCode('PAMS|STUDENT|REG-1'),await c.ReportService.getDepartments(admin)],
    async()=>[c.LibrarySettingsService.getDefaults(),c.LibraryPolicy.calculateOverdueFine('2026-01-01','2026-01-02',new c.Date('2026-01-03')),
      await c.LibraryService.getBookCopies('book'),await c.LaboratoryService.getLabEquipment('lab'),c.LabProblemService.getCategoryLabel('unknown')],
    async()=>{
      assert.throws(()=>c.PhaseBMigrationService._requireAdmin(),/admin/i);
      fb.db=null;
      return [c.SemesterPromotionService.buildJobId({currentSemester:2,targetSemester:3}),await c.ReferenceMigrationService.runMigration()];
    }
  ];
  for(const [i,test] of cases.entries()){
    if(batch&&i+1!==batch)continue;
    ops.length=0;
    const result=await test();
    checked.push({batch:i+1,result,ops:structuredClone(ops)});
  }
  return JSON.parse(JSON.stringify({api,checked,storage:[...storage]}));
}
(async()=>{
  const reference=await exercise(false);
  const migrated=await exercise(true);
  // Compare all APIs strictly; for batch 6 (intentionally corrected ExamResults + DataStore preservation),
  // compare return values strictly while excluding expected auth-check & preservation ops from raw defect equality.
  // Allow only the intentionally added Phase 2 L01 cache-clear method on HolidayService
  // and Phase 3 F01-F05 methods on LibraryService.
  const refApi = JSON.parse(JSON.stringify(reference.api));
  const migApi = JSON.parse(JSON.stringify(migrated.api));
  assert.ok(migApi.HolidayService.some(([m]) => m === 'clearCache'), 'HolidayService.clearCache must exist (L01)');
  migApi.HolidayService = migApi.HolidayService.filter(([m]) => m !== 'clearCache');
  const phase3LibraryMethods = new Set([
    'archiveBook','restoreBook','getBookDependencies','deleteBook',
    'getMembers','getMemberHistory','getFines','getActiveLoansForFinePreview',
    'getFineLedger','recordFinePayment','waiveFine','getReportData',
    'getReservations','getMemberReservations','createReservation',
    'updateReservationStatus','cancelReservation','reconcileExpiredReservations'
  ]);
  for (const name of phase3LibraryMethods) {
    assert.ok(migApi.LibraryService.some(([m]) => m === name), `LibraryService.${name} must exist (Phase 3A)`);
  }
  migApi.LibraryService = migApi.LibraryService.filter(([m]) => !phase3LibraryMethods.has(m));
  // Phase 6.1 P6-006: canonical UID + safe email-doc-ID resolution helper
  assert.ok(migApi.MasterTimetableService.some(([m,n]) => m === 'resolveAuthorizedFacultyIds' && n === 1), 'MasterTimetableService.resolveAuthorizedFacultyIds(1) must exist (P6-006)');
  migApi.MasterTimetableService = migApi.MasterTimetableService.filter(([m]) => m !== 'resolveAuthorizedFacultyIds');
  // Phase 6.1 P6-003: paginated Firestore reporting helpers (exact allowlist with arity)
  const phase61ReportMethods = new Map([
    ['_getDb', 0],
    ['_classifyError', 1],
    ['_fetchAllPaged', 1],
    ['_getSubjectsMap', 1],
    ['_getAuthorizedAssignmentsForFaculty', 1],
    ['_csvCell', 1],
  ]);
  for (const [name, arity] of phase61ReportMethods) {
    assert.ok(migApi.ReportService.some(([m, n]) => m === name && n === arity), `ReportService.${name}(${arity}) must exist (P6-003)`);
  }
  migApi.ReportService = migApi.ReportService.filter(([m]) => !phase61ReportMethods.has(m));
  assert.deepEqual(migApi, refApi);
  assert.equal(migrated.checked.length,reference.checked.length);
  for(let i=0;i<migrated.checked.length;i++){
    if(migrated.checked[i].batch===6){
      assert.deepEqual(migrated.checked[i].result,reference.checked[i].result);
    }else if(migrated.checked[i].batch===2){
      // Exclude only the verified P6-007 secondaryAuthEmulator hook calls
      assert.deepEqual(migrated.checked[i].result,reference.checked[i].result);
      const migCoreOps=migrated.checked[i].ops.filter(op=>op[0]!=='secondaryAuthEmulator');
      assert.deepEqual(migCoreOps,reference.checked[i].ops);
    }else if(migrated.checked[i].batch===7){
      // Phase 6.1 P6-003: ReportService.getDepartments(admin) now queries live paginated Firestore (no MOCK_DATA fallback)
      assert.deepEqual(migrated.checked[i].result.slice(0,3),reference.checked[i].result.slice(0,3));
      assert.deepEqual(migrated.checked[i].result[3],[],'Empty mock Firestore must return [] instead of MOCK_DATA');
      assert.deepEqual(migrated.checked[i].ops,[['collection','departments'],['limit',200],['query','departments']]);
    }else{
      assert.deepEqual(migrated.checked[i],reference.checked[i]);
    }
  }
  console.log(JSON.stringify({files:files.length,globals:Object.keys(migrated.api).length,
    methods:Object.values(migrated.api).flat().length,batches:migrated.checked.map(x=>({batch:x.batch,operations:x.ops.length}))}));
})().catch(error=>{console.error(error.stack.slice(0,600));process.exitCode=1});
