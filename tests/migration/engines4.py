"""Offline login smoke for the installed Firefox and WebKitGTK engines.

Use /usr/bin/python3 on Linux. Only serve files referenced by each entry
point. Map remote scripts to the same local cache as browser.cjs, disallow
network resources via CSP, and stop at a pending local login promise.
"""
import base64
import hashlib
import json
import mimetypes
import os
import re
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

runtime = Path(__file__).parent / 'node_modules/.runtime'
folder = subprocess.check_output(['node','-p',"require('./tests/migration/results.cjs')"],text=True).strip()
out = runtime / 'results' / folder.lstrip('/') / 'phase34/engines.json'
out.parent.mkdir(parents=True, exist_ok=True)
stub = b"""
if(!PAMS_CONFIG.LOCAL_UAT_MODE)throw Error('UAT required')
FirebaseService.init=()=>Promise.resolve(null)
authService.login=()=>new Promise(()=>{});
"""
probe = """
<script>
addEventListener('DOMContentLoaded', async () => {
  const pause = () => new Promise(r => setTimeout(r,100))
  const get = id => document.getElementById(id)
  for(let i=0;i<60 && !get('login-email');i++) await pause()
  const state = {login:!!get('login-email'),uat:!!window.PAMS_CONFIG?.LOCAL_UAT_MODE}
  try { if (state.login && state.uat){
    const form=get('login-form'),secret=get('login-password')
    state.required=!form.checkValidity()
    get('toggle-pw-btn').click()
    await pause()
    state.visible=secret.type==='text'
    get('toggle-pw-btn').click()
    await pause()
    state.hidden=secret.type==='password'
    get('login-email').value='fixture@poornima.org'
    secret.value='synthetic'
    get('btn-login-submit').click()
    await pause()
    state.locked=get('btn-login-submit').disabled && !get('view-container')
    state.fits=document.documentElement.scrollWidth<=innerWidth
  }} catch {state.probeFailed=true}
  fetch('/report',{method:'POST',body:JSON.stringify(state)})
})
</script>
"""


def webkit(url):
    os.environ['WEBKIT_DISABLE_COMPOSITING_MODE']='1'
    os.environ['WEBKIT_DISABLE_DMABUF_RENDERER']='1'
    import gi
    gi.require_version('WebKit2', '4.1')
    gi.require_version('Gtk', '3.0')
    from gi.repository import WebKit2, Gtk
    context = WebKit2.WebContext.new_ephemeral()
    view = WebKit2.WebView.new_with_context(context)
    view.get_settings().set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
    win = Gtk.OffscreenWindow()
    win.set_default_size(1366, 768)
    win.add(view)
    win.show_all()
    view.load_uri(url)
    Gtk.main()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != '/report':
            return self.send_error(404)
        data = json.loads(self.rfile.read(min(512, int(self.headers['Content-Length']))))
        if all(isinstance(v, bool) for v in data.values()):
            self.server.state.update(data)
        self.send_response(204)
        self.end_headers()
        self.server.done.set()

    def do_GET(self):
        key = self.path.split('?')[0]
        self.server.served.add(key)
        if key not in self.server.assets:
            return self.send_error(404)
        mime, data = self.server.assets[key]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; "
                         "style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(data)


def smoke(engine, root):
    if root == Path('.'):
        files = json.loads(subprocess.check_output(['node','tests/migration/reference.cjs','--json']))
        read = lambda path: base64.b64decode(files[path])
    else:
        read = lambda path: (root/path).read_bytes()
    html = read('index.html').decode()
    assets = {}
    for src in re.findall(r'(?:src|href)="([^"]+)"', html):
        if src.startswith('https://'):
            cache = runtime/'assets'/hashlib.sha256(src.encode()).hexdigest()
            if not cache.is_file():
                continue
            key = '/vendor/' + cache.name
            html = html.replace(src, key)
            mime = 'text/css' if 'fonts.googleapis' in src else 'application/javascript'
            assets[key] = mime, cache.read_bytes()
        elif src.startswith(('assets/', 'js/', 'css/')):
            data = read(src)
            assets['/'+src] = mimetypes.guess_type(src)[0], (stub if src == 'js/app.js' else b'') + data
    assets['/'] = 'text/html; charset=utf-8', html.replace('</body>', probe+'</body>').encode()
    ThreadingHTTPServer.request_queue_size = 128
    with tempfile.TemporaryDirectory() as profile, ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
        server.served = set()
        server.assets, server.state, server.done = assets, {}, threading.Event()
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = 'http://127.0.0.1:%d/?uat=1' % server.server_port
        if engine == 'Firefox':
            prefs = {'network.proxy.type':1, 'network.proxy.http':'127.0.0.1', 'network.proxy.http_port':1,
                     'network.proxy.ssl':'127.0.0.1', 'network.proxy.ssl_port':1, 'network.proxy.no_proxies_on':'127.0.0.1',
                     'network.captive-portal-service.enabled':False, 'network.connectivity-service.enabled':False,
                     'network.dns.disablePrefetch':True, 'toolkit.telemetry.enabled':False, 'browser.shell.checkDefaultBrowser':False}
            Path(profile,'user.js').write_text(''.join(f'user_pref("{k}", {json.dumps(v)});\n' for k,v in prefs.items()))
            cmd = [os.getenv('FIREFOX_PATH','/snap/firefox/current/usr/lib/firefox/firefox'),
                   '--headless','--no-remote','--profile',profile,url]
        else:
            cmd = [sys.executable,__file__,'webkit',url]
        process = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            for _ in range(300):
                if server.done.wait(.1) or process.poll() is not None:
                    break
        finally:
            server.shutdown()
            process.terminate()
            _, err = process.communicate(timeout=10)
        if not server.state:
            print('Missed scripts', [k for k in assets if k.endswith('.js') and k not in server.served][:8],file=sys.stderr)
            print(engine, 'blocked', err.decode(errors='replace')[:250], file=sys.stderr)
        return server.state


if __name__ == '__main__':
    if len(sys.argv)>1 and sys.argv[1]=='webkit':
        webkit(sys.argv[2])
    else:
        results = json.loads(out.read_text()) if out.exists() else {}
        for engine in sys.argv[1:] or ['Firefox','WebKitGTK']:
            results.setdefault(engine, {})
            for mode, folder in [('original','.'),('preview','dist')]:
                if os.getenv('RETRY_MISSING') and results[engine].get(mode):
                    continue
                results[engine][mode] = smoke(engine, Path(folder))
                out.write_text(json.dumps(results,indent=2))
                print(engine,mode,results[engine][mode])
        assert all(len(row)==7 and all(row.values()) for run in results.values() for row in run.values())
