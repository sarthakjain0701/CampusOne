"""Assemble a fresh candidate directory from completed, isolated browser runs."""
from pathlib import Path
import json
import shutil
import subprocess
import sys

runtime = Path(__file__).resolve().parent/'node_modules/.runtime/results'
out = Path(sys.argv[1])
stabilized = sys.argv[2:] == ['--stabilized']
assert stabilized or not sys.argv[2:]
if stabilized:
    for role in ('ADMIN', 'STUDENT', 'FACULTY'):
        result = json.loads((runtime/'stabilize'/(role+'.json')).read_text())
        assert not result.get('widths') and not result['unavailable']
        assert result['stabilization'] and all(result['stabilization'].values())
if out.exists():
    raise SystemExit('Select an unused directory. No existing evidence will be replaced.')
for run in ('post', 'checks'):
    for role in ('ADMIN', 'STUDENT', 'FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN'):
        result = json.loads((runtime/run/(role+'.json')).read_text())
        assert not result.get('widths'), (role, result.get('widths'))
        assert not result['unavailable'], (role, result['unavailable'])
        if run == 'post':
            assert result['checks']['logout'] == [True, True, True]
        else:
            assert result['regressions']
assert (runtime/'post/ADMIN-details.json').exists()
shutil.copytree(runtime/'post', out)
shutil.copyfile(runtime/'suites.json', out/'suites.json')
runs = ['checks', 'stabilize'] if stabilized else ['checks']
for path in (file for run in runs for file in (runtime/run).glob('*.json')):
    result = json.loads(path.read_text())
    shutil.copyfile(path, out/(path.stem+'-'+path.parent.name+'.json'))
    if 'role' in result:
        role = result['role'].lower()
        for visit in result['visits']:
            for image in visit['images']:
                destination = out/role/image['file']
                assert not destination.exists()
                shutil.copyfile(path.parent/role/image['file'], destination)
subprocess.run([sys.executable, '-B', 'tests/migration/verify.py', str(out)], check=True)
with (out/'comparison.json').open('x') as report:
    subprocess.run(['node','tests/migration/compare.cjs',str(out)] + (['migration-docs/baseline-post-fixes'] if stabilized else []), stdout=report, check=True)
