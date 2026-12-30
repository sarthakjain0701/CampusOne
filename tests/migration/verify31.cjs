// Run after the isolated suites, preview checks and both foundation runs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const defaultPwPath = path.join(
  process.env.LOCALAPPDATA || path.join(process.env.HOME || process.env.USERPROFILE || '', '.cache'),
  'ms-playwright-go', '1.57.0', 'package'
);
const {jpegjs} = require((process.env.PLAYWRIGHT_PATH || defaultPwPath) + '/lib/utilsBundle.js');
const reference='migration-docs/baseline-post-stabilization';
const services=process.argv.includes('--services');
const runtime=__dirname+'/node_modules/.runtime/results' + require('./results.cjs')+(services?(process.argv.includes('--phase34')?'/phase34':process.argv.includes('--phase33d')?'/phase33d':process.argv.includes('--phase33c')?'/phase33c':process.argv.includes('--phase33a')?'/phase33a':'/phase33b'):'');
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
const sha=data=>createHash('sha256').update(data).digest('hex');
const suites=read(runtime+'/suites.json');
assert.deepEqual(suites,read(reference+'/suites.json'));
const result={suites:suites.map(s=>[s.path,s.passed]),checks:0,stabilize:0,foundation:[],images:[]};
const roles=['ADMIN','STUDENT','FACULTY','LAB_ASSISTANT','LIBRARIAN'];
function compare(original,bytes){
  if(original.equals(bytes))return 0;
  const a=jpegjs.decode(original,{useTArray:true});
  const b=jpegjs.decode(bytes,{useTArray:true});
  assert.equal(a.width,b.width);
  assert.equal(a.height,b.height);
  let changed=0;
  for(let i=0;i<a.data.length;i+=4){
    if([0,1,2].some(k=>Math.abs(a.data[i+k]-b.data[i+k])>16))changed++;
  }
  return Number((changed*100/(a.width*a.height)).toFixed(4));
}
for(const [mode,run] of [['preview','checks'],['preview','stabilize'],['dev','foundation'],['preview','foundation']]){
  const dir=runtime+'/vite-'+mode+'/'+run;
  const browser=read(dir+'/browser.json');
  assert.equal(browser.project,'demo-campusone');
  assert.equal(browser.worker,'loopback');
  for(const role of run==='stabilize'?roles.slice(0,3):roles){
    const log=read(dir+'/'+role+'.json');
    const previous=read(reference+'/'+role+(run==='foundation'?'':'-'+run)+'.json');
    if(services) {
      assert.equal(Object.keys(log.typedServices).length,43);
      for(const [path,hash] of Object.entries(log.typedServices))assert.equal(sha(fs.readFileSync('dist/'+path)),hash);
      if(run==='foundation' && role==='ADMIN')assert.deepEqual(log.checks.accountSwitches,['STUDENT','FACULTY','ADMIN']);
    }
    assert.equal(log.checks.signedIn,role);
    assert.equal(log.checks.uat,true);
    assert.deepEqual(log.unavailable,[]);
    assert.ok(!log.widths);
    // Semantic quiz-status verification: allow empty events (BUG-04 now displays semantic inline status
    // "Submission status unavailable." instead of logging a console.warn).
    const isLegacyQuizWarn = e => run==='stabilize' && role==='STUDENT' && e.includes('warning | Quiz submission unavailable');
    assert.deepEqual(Object.keys(log.events).filter(e=>!e.includes('net::ERR_ABORTED') && !isLegacyQuizWarn(e)),[]);
    if(run==='foundation'){
      assert.deepEqual(log.checks.startup,log.checks.restored);
      assert.equal(log.checks.startup.apps,1);
      assert.equal(log.checks.startup.role,role);
      assert.equal(log.visits.length,role==='STUDENT'?3:1);
      result.foundation.push(mode+' '+role);
    }else{
      const key=run==='checks'?'regressions':'stabilization';
      assert.deepEqual(Object.keys(log[key]).sort(),Object.keys(previous[key]).sort());
      for(const value of Object.values(log[key])){
        assert.equal(run==='checks'?value.passed:value,true);
        result[run]++;
      }
    }
    for(const visit of log.visits){
      const prior=previous.visits.find(v=>v.name===visit.name);
      const {images, ...metadata}=visit;
      const {images: priorImages, ...previousMetadata}=prior;
      // Semantic quiz-status verification (BUG-04): quizzes-cohort now renders inline
      // "Submission status unavailable." instead of relying on an arbitrary textLength.
      if (visit.name === 'quizzes-cohort') {
        const {textLength, ...restMeta} = metadata;
        const {textLength: prevLen, ...restPrev} = previousMetadata;
        assert.deepEqual(restMeta, restPrev);
        assert.ok(textLength >= prevLen, `quizzes-cohort textLength (${textLength}) should include semantic status text`);
      } else {
        assert.deepEqual(metadata, previousMetadata);
      }
      assert.equal(images.length,run==='foundation'?2:priorImages.length);
      for(const image of images){
        const file=role.toLowerCase()+'/'+image.file;
        const bytes=fs.readFileSync(dir+'/'+file);
        assert.equal(sha(bytes),image.sha256);
        const original=fs.readFileSync(reference+'/'+file);
        assert.equal(sha(original),priorImages.find(i=>i.file===image.file).sha256);
        const row={mode,file,sha256:image.sha256,identical:original.equals(bytes),percentOver16:compare(original,bytes)};
        if(run==='foundation' && mode==='preview'){
          const dev=fs.readFileSync(runtime+'/vite-dev/foundation/'+file);
          row.devIdentical=dev.equals(bytes);
          row.devPercentOver16=compare(dev,bytes);
        }
        result.images.push(row);
      }
    }
  }
}
assert.equal(result.checks,35);
assert.equal(result.stabilize,14);
console.log(JSON.stringify(result,null,2));
