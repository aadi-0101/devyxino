"""Scroll must never stay locked.  Run: python3 tests/test_loader.py [site_folder]"""
import sys, pathlib, threading, functools, http.server
from playwright.sync_api import sync_playwright
from helpers import FAKE_GPU
root = sys.argv[1] if len(sys.argv) > 1 else str(pathlib.Path(__file__).resolve().parent.parent)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/"
STATE = """()=>({locked:document.documentElement.classList.contains('loading'),
  loader:!!document.getElementById('loader')&&getComputedStyle(document.getElementById('loader')).display!=='none'})"""
NO_STORAGE = "Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked')}})"
BREAK_GLASS = "window.Path2D = function(){ throw new Error('boom') }"
failed = 0
def run(name, b, block=(), init=None, edit=None, wait=8000, click=False, reload=False, **ctx):
    global failed
    if edit and edit[0] not in pathlib.Path(root, "index.html").read_text(encoding="utf-8"):
        failed += 1; print("FAIL", name, "(edit target missing, so nothing was tested)"); return
    c = b.new_context(**ctx); pg = c.new_page()
    def route(r, q):
        if not q.url.startswith(URL) or any(q.url.split('?')[0].endswith(x) for x in block): return r.abort()
        if edit and q.url == URL:
            body = r.fetch().text(); assert edit[0] in body, "edit target missing"
            return r.fulfill(body=body.replace(*edit), content_type="text/html")
        r.continue_()
    pg.route("**/*", route)
    if init: pg.add_init_script(init)
    pg.goto(URL, wait_until="domcontentloaded")
    if reload: pg.wait_for_timeout(8000); pg.reload(wait_until="domcontentloaded")
    if click: pg.wait_for_timeout(400); pg.mouse.click(200, 200)
    pg.wait_for_timeout(wait)
    s = pg.evaluate(STATE)
    pg.mouse.move(300, 300); pg.mouse.wheel(0, 900); pg.wait_for_timeout(700)
    y = pg.evaluate("scrollY")
    ok = not s["locked"] and not s["loader"] and y > 0
    failed += not ok
    print("PASS" if ok else "FAIL", name, s, "scrollY", y)
    c.close()
with sync_playwright() as p:
    b = p.chromium.launch()
    run("bg.js missing", b, block=("bg.js",))
    run("all external JS blocked", b, block=(".js",))
    run("normal first visit", b)
    run("second visit, same tab", b, reload=True, wait=500)
    run("reduced motion", b, wait=500, reduced_motion="reduce")
    run("click to skip", b, click=True, wait=1200)
    run("sessionStorage blocked", b, init=NO_STORAGE, wait=500)
    run("glass break works", b, init=FAKE_GPU)
    run("glass break throws", b, init=FAKE_GPU + BREAK_GLASS)
    run("loader setup throws", b, edit=('const num = box.querySelector', 'null.x; const num = box.querySelector'))
    c = b.new_context(java_script_enabled=False); pg = c.new_page(); pg.goto(URL); pg.mouse.wheel(0, 900); pg.wait_for_timeout(700)
    pg.mouse.wheel(0, 900); pg.wait_for_timeout(700)
    hidden = not pg.is_visible("#loader"); failed += not hidden
    print("PASS" if hidden else "FAIL", "JavaScript off: no loader")
    b.close()
print("failed:", failed); sys.exit(1 if failed else 0)
