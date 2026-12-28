// Differential tests run the shipped classic bundle in a separate JS realm.
const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');

function load(files) {
  const context = vm.createContext({});
  context.window = context;
  for (const filename of files) vm.runInContext(filename.startsWith('js/') ? require('./reference.cjs').original(filename,'utf8') : fs.readFileSync(filename,'utf8'),context,{filename});
  return context;
}
const before = load(['validation','attendanceCalculator','qrGenerator'].map(f=>'js/utils/'+f+'.js'));
const after = load(['dist/js/utils/campusone.js']);
let cases = 0;
function compare(fn) {
  // Normalize realm-specific prototypes while preserving NaN and infinities.
  function evaluate(context) {
    try { return {value: structuredClone(fn(context))}; }
    catch (e) { return {error:e.name}; }
  }
  const expected = evaluate(before);
  assert.deepEqual(evaluate(after), expected);
  cases++;
}

for (const x of [undefined,null,'',' ',' A ',' abc ',false,true,0,1,{},'x@Y.org','x@','x @y.org','é@例子.测试']) {
  for(const method of ['isRequired','isValidEmail','isValidRollNumber'])compare(c=>c.Validation[method](x));
  compare(c=>c.Validation.validateForm({x,y:x},{x:{required:true,email:true,label:'Address'},y:{min:2},z:{required:true}}));
}
for (const [p,t] of [[0,0],[5,-1],[0,4],[3,4],[149,200],[148,200],[-1,5],[7,3],
  ['3','4'],['bad',2],[null,undefined],[Infinity,Infinity],[0.2222,0.3]]) {
  compare(c=>c.AttendanceCalculator.calculateAttendance(p,t));
}
function canvas(c,text,options,mode) {
  const events=[];
  const ctx={fillRect(...args){events.push([this.fillStyle,...args]);}};
  const element={getContext:()=>mode==='none'?null:ctx};
  c.QRCode=mode==='library'?{toCanvas(el,value,settings,callback){
    events.push([el===element,value,settings]);callback(null);
  }}:undefined;
  c.QRGenerator.renderCanvas(mode==='missing'?null:element,text,options);
  return [element.width,element.height,events];
}
for (const text of ['','PAMS|STUDENT|REG-001','PAMS|FACULTY|123','हिन्दी 🎓','x'.repeat(500)]) {
  compare(c=>c.QRGenerator._createQRMatrix(text));
  for(const options of [undefined,{size:160,padding:8},{size:0,padding:0},{size:129,padding:2.5,bg:'white',color:'red'}]){
    compare(c=>c.QRGenerator.generateSVG(text,options));
    for(const mode of ['fallback','none','library','missing'])compare(c=>canvas(c,text,options,mode));
  }
}
assert.equal(after.AttendanceCalculator.calculateAttendance(149,200).status,'GOOD');
assert.equal(after.Validation.validateForm({},{x:{required:true}}).errors.x,'x is required.');
assert.equal(after.QRGenerator._createQRMatrix('').length,25);
console.log(cases,'utility comparisons passed');
