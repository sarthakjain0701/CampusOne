// Read-only comparison of all Phase 2 pairs. Use the existing Playwright decoder.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {jpegjs}=require((process.env.PLAYWRIGHT_PATH || process.env.HOME+'/.cache/ms-playwright-go/1.57.0/package')+'/lib/utilsBundle.js');
const original=process.argv[3] || 'migration-docs/baseline';
const corrected=process.argv[2] || 'migration-docs/baseline-post-fixes';
function files(root){
  return fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.jpg')).sort();
}
const before=files(original);
const after=new Set(files(corrected));
const rows=[];
for(const file of before){
  assert.ok(after.delete(file),'Missing '+file);
  const a=fs.readFileSync(original+'/'+file), b=fs.readFileSync(corrected+'/'+file);
  if(a.equals(b)){rows.push({file,identical:true});continue;}
  const first=jpegjs.decode(a,{useTArray:true});
  const second=jpegjs.decode(b,{useTArray:true});
  assert.equal(first.width,second.width);
  assert.equal(first.height,second.height);
  let changed=0;
  for(let i=0;i<first.data.length;i+=4){
    if([0,1,2].some(c=>Math.abs(first.data[i+c]-second.data[i+c])>16))changed++;
  }
  const diagnostic=process.env.CAMPUS_PHASE4?{pixels:require('./pixels4.cjs')(first,second,changed)}:{}
  rows.push({file,identical:false,...diagnostic,pixelsOver16:changed,percent:+(100*changed/(first.width*first.height)).toFixed(4)});
}
console.log(JSON.stringify({paired:rows.length,byteIdentical:rows.filter(r=>r.identical).length,added:[...after],rows},null,2));
