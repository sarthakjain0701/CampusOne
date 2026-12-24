"""Read-only evidence verification. Run from the repository root."""
from pathlib import Path
import collections, hashlib, json, re, struct, sys

root = Path(sys.argv[1] if len(sys.argv)>1 else 'migration-docs/baseline')
matrix = {(1920,1080),(1440,900),(1366,768),(1024,768),(768,1024),(390,844),(360,800)}

def dimensions(data):
    assert data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')
    i = 2
    while i < len(data):
        assert data[i]==255
        if data[i+1] in (192,193,194):
            h,w=struct.unpack('>HH',data[i+5:i+9])
            return (w,h)
        i+=2+int.from_bytes(data[i+2:i+4],'big')
    raise ValueError('No JPEG frame')

seen=set()
screens=collections.Counter()
routes=set()
blocked=set()
states=0
for path in sorted(root.glob('[A-Z]*.json')):
    result=json.loads(path.read_text())
    role=result['role']
    assert result['checks']['uat'] and result['checks']['signedIn']==role
    assert not any(' | harness | ' in k or ' | blocked | ' in k for k in result['events'])
    if path.stem==role:
        assert result['checks']['logout']==[True]*3
        assert result['checks']['refresh']==[role,'#/'+result['routes'][-1],True]
        if role=='STUDENT':
            assert result['checks']['lmsBack']==['dashboard','lms']
    for target,probe in result.get('probes',{}).items():
        assert probe['stop']=='render limit'
        blocked.add((role,target))
    for visit in result['visits']:
        states+=1
        if visit['name'] in (s.replace('/','-') for s in result['routes']):
            assert visit['route'][2:].replace('/','-')==visit['name']
            routes.add((role,visit['route'][2:]))
        sizes=set()
        for image in visit['images']:
            file=root/role.lower()/image['file']
            assert file not in seen
            seen.add(file)
            data=file.read_bytes()
            assert hashlib.sha256(data).hexdigest()==image['sha256'],file
            size=dimensions(data)
            assert file.name==visit['name']+'-%dx%d.jpg'%size
            sizes.add(size)
            screens[role]+=1
        assert sizes in (matrix,{(390,844),(1440,900)},{(360,800),(390,844)}),visit['name']
assert seen==set(root.rglob('*.jpg'))
assert len(screens)==5
for role in screens:
    expected=set(json.loads((root/(role+'.json')).read_text())['routes'])
    assert expected=={target for r,target in routes|blocked if r==role}
suites=json.loads((root/'suites.json').read_text())
assert len(suites)==3
for suite in suites:
    assert suite['exit']==0 and suite['total']==suite['passed']==len(suite['passes'])
    assert suite['total']==len(re.findall(r'^await (?:runScenario|test)\(',Path(suite['path']).read_text(),re.M))
for path in root.glob('*.json'):
    assert not re.search(r'@poornima|AIza|eyJ[\w-]{15}|PRIVATE KEY|Bearer ',path.read_text(),re.I),path
print(len(seen),'images,',states,'states,',len(routes),'role/route captures,',len(blocked),'bounded probes,',sum(s['passed'] for s in suites),'suite blocks')
print(dict(screens))
