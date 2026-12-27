require('./guard.cjs');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const results = [];
for (const file of ['phase_b_emulator_and_unit_tests','req5_quiz_emulator_and_unit_tests','faculty_leave_emulator_tests']) {
  const path = 'tests/'+file+'.mjs';
  const total = fs.readFileSync(path,'utf8').match(/^await (?:runScenario|test)\(/gm).length;
  const run = spawnSync(process.execPath,['--require','./tests/migration/guard.cjs',path],{encoding:'utf8',timeout:180000});
  const passes = run.stdout.split('\n').filter(line => line.startsWith('PASS: '));
  const failed = run.status !== 0 && /AssertionError|FAIL:/.test(run.stderr + run.stdout) ? 1 : 0;
  const blocked = total - passes.length - failed;
  console.log(file,run.status,passes.length,failed,blocked);
  if (run.status !== 0 || blocked) {
    console.log(run.stderr.split('\n').filter(l=>/AssertionError|^Error:|^TypeError:|^FAIL:| at .*tests\//.test(l)).slice(0,5).join('\n').replaceAll(process.cwd(),'').slice(0,450));
    process.exitCode = 1;
  }
  results.push({path,exit:run.status,total,passed:passes.length,failed,blocked,skipped:0,passes});
}
const output=__dirname+'/node_modules/.runtime/results' + (process.env.CAMPUS_PHASE4 ? '/phase4' : '')+(process.env.CAMPUS_VITE?'/phase34':'');
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(output+'/suites.json',JSON.stringify(results,null,2)+'\n');
