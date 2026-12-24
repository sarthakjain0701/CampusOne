"""Fetch only the public assets declared by the original entry point and CSS."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json, re, subprocess
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[2]
cache = Path(__file__).parent / 'node_modules/.runtime/assets'
cache.mkdir(exist_ok=True,parents=True)
urls = set(re.findall(r'(?:src|href)="(https://[^"]+)"', (root/'index.html').read_text()))
urls = {s for s in urls if urlsplit(s).path}
for css in (root/'css').glob('*.css'):
    urls.update(re.findall(r"""url\(['"]?(https://[^'")]+)""",css.read_text()))

def download(url):
    assert urlsplit(url).hostname in {'www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com','cdnjs.cloudflare.com','cdn.jsdelivr.net','unpkg.com','encrypted-tbn0.gstatic.com'}
    path = cache / sha256(url.encode()).hexdigest()
    if not path.exists():
        result = subprocess.run(['curl','-fsSL','--proto','=https','--max-time','25','--retry','1','--compressed','-A','Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',url],capture_output=True)
        if result.returncode:
            print('missing',urlsplit(url).hostname,urlsplit(url).path,result.returncode)
            return
        path.write_bytes(result.stdout)
    if urlsplit(url).hostname == 'fonts.googleapis.com':
        return set(re.findall(r'url\((https://fonts.gstatic.com/[^)]+)\)',path.read_text()))

with ThreadPoolExecutor(8) as pool:
    fonts=set().union(*(s for s in pool.map(download,urls) if s))
    list(pool.map(download,fonts))
print('Cached',len(list(cache.iterdir())),'of',len(urls | fonts),'public resources')
