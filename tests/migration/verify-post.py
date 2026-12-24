"""Validate the post-fix evidence and expose any failing checks separately."""
import json
from pathlib import Path
import subprocess
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'migration-docs/baseline-post-fixes')
subprocess.run([sys.executable, '-B', 'tests/migration/verify.py', str(root)], check=True)
roles = ['ADMIN', 'STUDENT', 'FACULTY', 'LAB_ASSISTANT', 'LIBRARIAN']
expected = {
    'ADMIN': ['quizzes', 'admin-leave-management'],
    'FACULTY': ['quizzes', 'leave-management', 'leave-approvals'],
    'STUDENT': ['quizzes']
}
stabilized = sys.argv[2:] == ['--stabilized']
assert stabilized or not sys.argv[2:]
checks = {}
extra = {}
routes = set()
for path in root.glob('[A-Z]*.json'):
    manifest = json.loads(path.read_text())
    assert not manifest.get('widths'), (path, manifest['widths'])
    assert not manifest['unavailable'], (path, manifest['unavailable'])
    role = manifest['role']
    if path.stem == role:
        original = json.loads((Path('migration-docs/baseline') / path.name).read_text())
        assert original['routes'] == manifest['routes']
        assert not manifest['probes']
        routes.update(manifest['routes'])
        assert all('Page Not Found' not in v['flags'] for v in manifest['visits'])
    if path.stem.endswith('-stabilize'):
        extra[role] = manifest['stabilization']
    if path.stem.endswith('-checks'):
        result = manifest['regressions']
        for route in expected.get(role, []):
            for kind in ('direct hash', 'lifecycle', 'data access'):
                assert route+' '+kind in result
        checks.update({role+' '+key: value for key, value in result.items()})
assert len(routes) == 50
detail = json.loads((root/'ADMIN-details.json').read_text())
for route in ('departments', 'classes', 'subjects'):
    assert detail['checks'][route+'ReplacementsIn750ms'] == 0
    assert 'ADMIN '+route+' lifecycle' in checks
for role in roles:
    assert any(key.startswith(role+' ') for key in checks)
comparison = json.loads((root/'comparison.json').read_text())
assert comparison['paired'] == len(comparison['rows']) == (865 if stabilized else 691)
assert {p.relative_to(root).as_posix() for p in root.rglob('*.jpg')} == (
    {r['file'] for r in comparison['rows']} | set(comparison['added']))
assert len(checks) == 35
if stabilized:
    assert {role: len(data) for role, data in extra.items()} == {'ADMIN': 5, 'FACULTY': 3, 'STUDENT': 6}
    assert len(comparison['added']) == 28
    for role, data in extra.items():
        for name, passed in data.items():
            assert passed is True, (role, name)
    print('14 of 14 stabilization checks passed')
failed = [key for key, result in checks.items() if not result['passed']]
print(len(routes), 'destinations,', len(checks)-len(failed), 'of', len(checks), 'additional checks passed')
for key in failed:
    print('FAIL', key, checks[key].get('reason'))
sys.exit(int(bool(failed)))
