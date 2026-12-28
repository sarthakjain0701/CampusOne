// Immutable, in-memory comparison only. No working-tree or network fallback.
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const revision='c582e5dee6a13710b80fe101607cd6f0317d3b48'
const git=path=>execFileSync('git',['--no-optional-locks','--no-replace-objects','show',revision+':'+path],
  {cwd:__dirname,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},maxBuffer:4000000})
const cache=new Map()
let entries
function original(path,encoding){
  if (!entries) entries=new Map(JSON.parse(git('migration-docs/CLEANUP_MANIFEST.json')).entries.map(e=>[e.path,e]))
  if(!cache.has(path)){
    const record=entries.get(path)
    assert.ok(record?.sha256 && (path==='index.html'||/^(js|assets|css)\//.test(path)),path)
    const bytes=git(path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,path)
    cache.set(path,bytes)
  }
  return encoding?cache.get(path).toString(encoding):Buffer.from(cache.get(path))
}
function browserFiles(){
  const html=original('index.html','utf8')
  const files=new Map()
  let scripts=0, dormant=0
  // Verify the full document, but never execute the inactive registrations.
  const entry=html.replace(/<script src="(js\/[^"]+)"><\/script>/g,(tag,file)=>{
    scripts++
    const bytes=original(file)
    if(entries.get(file).javascriptClass==='G'){dormant++;return ''}
    files.set(file,bytes)
    return tag
  })
  assert.deepEqual([scripts,dormant],[105,10])
  for(const path of entries.keys())if(/^(assets|css)\//.test(path))files.set(path,original(path))
  files.set('index.html',Buffer.from(entry))
  return files
}
module.exports={original,browserFiles,revision}
if(require.main===module){
  const files=browserFiles()
  if(process.argv.includes('--json')){
    process.stdout.write(JSON.stringify(Object.fromEntries([...files].map(([k,v])=>[k,v.toString('base64')]))))
  }else console.log('Pinned reference verified',revision,files.size,'browser files')
}
