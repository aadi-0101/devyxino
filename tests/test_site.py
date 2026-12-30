"""Checks for the build and the fixes:  python3 tests/test_site.py"""
import pathlib, re, shutil, subprocess, sys, tempfile, threading, functools, http.server, json
from playwright.sync_api import sync_playwright
from helpers import FAKE_GPU
ROOT = pathlib.Path(__file__).resolve().parent.parent
failed = 0
def check(name, ok):
    global failed; failed += not ok; print("PASS" if ok else "FAIL", name)
def build(folder):
    subprocess.run([sys.executable, str(folder / "build.py")], check=True, capture_output=True)
def copy():
    d = pathlib.Path(tempfile.mkdtemp()) / "site"; shutil.copytree(ROOT, d, ignore=shutil.ignore_patterns(".git")); return d
head = lambda n: re.sub(r'href="[^"]*"', "", re.search(r"<header.*?</header>", (ROOT / n).read_text(encoding="utf-8"), re.S)[0])
check("all pages share one header", len({head(f"{n}.html") for n in ("index", "about", "contact", "privacy")}) == 1)
gen = ["css/style.css", "assets/icons/favicon.svg"] + [p.name for p in (ROOT / "src/pages").iterdir()]
d = copy(); build(d)
check("built files are up to date", all((ROOT / f).read_bytes() == (d / f).read_bytes() for f in gen))
s = json.loads((d / "site.json").read_text()); old = [s["url"], s["phone"], s["phoneText"]]; s.update(url="https://example.com/", phone="911111111111", phoneText="+91 11111 11111", email="a@b.co",
    projects=[{"title": "T<1>", "summary": "S", "images": ["assets/img/3d-web.webp", "assets/img/3d-logo.webp"]}], testimonials=[{"quote": "Q", "name": "N"}])
s["social"]["instagram"] = "https://instagram.com/changed"
(d / "site.json").write_text(json.dumps(s)); build(d)
out = "".join((d / f).read_text(encoding="utf-8") for f in gen)
check("domain and phone change everywhere", not any(x in out for x in old))
check("social link reaches all 4 pages", all("instagram.com/changed" in (d / f"{n}.html").read_text() for n in ("index", "about", "contact", "privacy")))
check("gallery images are versioned", "3d-logo.webp?v=" in out)
check("email, project, review rendered and escaped", all(x in out for x in ("mailto:a@b.co", "T&lt;1&gt;", "<blockquote>Q</blockquote>")))
before = (d / "index.html").read_text(); (d / "js/scene.js").write_text((d / "js/scene.js").read_text() + "\n//x"); build(d)
ver = lambda h: re.search(r'data-scene="js/scene\.js\?v=(\w+)', h)[1]
check("changed scene.js gets a new version", ver(before) != ver((d / "index.html").read_text()))
src = [p for p in ROOT.rglob("*") if p.suffix in (".js", ".html") and "vendor" not in p.parts and ".git" not in p.parts]
check("no silent catch blocks", not any(re.search(r"catch\s*(\(\w*\))?\s*(=>)?\s*\{\s*(return;)?\s*\}|catch\(\(\) => \{\}\)", p.read_text()) for p in src))
check("logo drawing is written only in site.json", not any(json.loads((ROOT / "site.json").read_text())["logo"]["d"] in p.read_text() for p in [*(ROOT / "src").rglob("*.*"), *(ROOT / "js").glob("*.js")]))
def build_fails(image):
    c = copy(); j = json.loads((c / "site.json").read_text(encoding="utf-8"))
    shutil.copy(c / "assets/img/og.jpg", c / image); j["projects"] = [{"title": "T", "summary": "S", "image": image}]
    (c / "site.json").write_text(json.dumps(j), encoding="utf-8")
    return subprocess.run([sys.executable, str(c / "build.py")], capture_output=True).returncode != 0
check("unversionable asset names stop the build", all(build_fails(f"assets/img/{n}") for n in ("my shot.jpg", "a.jpeg", "a (1).jpg")))
c = copy(); j = json.loads((c / "site.json").read_text(encoding="utf-8"))
for x in j["services"]: x["soon"] = False
(c / "site.json").write_text(json.dumps(j), encoding="utf-8"); build(c)
text = "".join((c / f).read_text(encoding="utf-8") for f in ("index.html", "about.html", "llms.txt"))
check("no 'coming soon' once every service is open", not re.search(r'class="soon">|coming soon\.|will follow|not open for orders', text))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(folder):
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(folder)))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return f"http://127.0.0.1:{srv.server_port}/"
with sync_playwright() as p:
    b = p.chromium.launch()
    def open_page(url, block=None, wait=5000):
        pg = b.new_page(viewport={"width": 1280, "height": 800}); log = []; errors = []
        pg.on("console", lambda m: log.append(m.text)); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.route("**/*", lambda r, q: r.abort() if not q.url.startswith(url[:22]) or (block and block in q.url) else r.continue_())
        pg.goto(url); pg.wait_for_timeout(wait); return pg, log, errors
    url = serve(ROOT)
    pg, log, errors = open_page(url, wait=1500); check("a skipped or failed 3D is logged", any("3D off" in m for m in log) or pg.locator(".model.live").count() > 0); pg.close()
    for page in ("", "about.html", "contact.html", "privacy.html"):
        pg, log, errors = open_page(url + page, wait=1000); check(f"no script errors: /{page}", not errors); pg.close()
    def open_3d(block=""):          # test browsers have no GPU, so pretend there is one
        pg = b.new_page(); log = []; pg.add_init_script(FAKE_GPU); pg.add_init_script("Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 8})"); pg.on("console", lambda m: log.append(m.text))
        pg.route("**/*", lambda r, q: r.abort() if not q.url.startswith(url) or (block and block in q.url) else r.continue_())
        pg.goto(url); pg.wait_for_timeout(8000); return pg, log
    pg, log = open_3d("scene.js"); check("3D load failure is reported", any("3D off: files failed" in m for m in log)); pg.close()
    pg, log = open_3d(); check("3D still starts", pg.locator(".hero .model.live").count() == 1); pg.close()
    pg, log, errors = open_page(url); pg.fill("#n", "Ali")
    check("WhatsApp link built from the form", pg.get_attribute("#wa", "href").startswith("https://wa.me/" + json.loads((ROOT / "site.json").read_text())["phone"] + "?text=Hi%20DEVYXINO")); pg.close()
    pg, log, errors = open_page(serve(d)); img = pg.locator("img[data-images]"); first = img.get_attribute("src"); img.dispatch_event("click")   # image floats, so no mouse click
    check("project screenshots still switch on click", img.get_attribute("src") != first); pg.close()
    def soft_gpu(fast, any_gl, renderer="Real GPU"):
        pg = b.new_page(); pg.route("**/*.js*", lambda r: r.abort())     # only the inline device script runs
        pg.add_init_script(f"""HTMLCanvasElement.prototype.getContext = function(type, o) {{
            if (!({json.dumps(any_gl)}) || (o && o.failIfMajorPerformanceCaveat && !({json.dumps(fast)}))) return null;
            return {{ RENDERER: 1, getExtension: () => null, getParameter: () => {json.dumps(renderer)} }}; }};""")
        pg.goto(url + "about.html"); result = pg.evaluate("device.softGPU"); pg.close(); return result
    check("GPU detection: hardware", soft_gpu(True, True) is False)
    check("GPU detection: no WebGL", soft_gpu(False, False) is True)
    check("GPU detection: only slow WebGL", soft_gpu(False, True) is True)
    check("GPU detection: software renderer", soft_gpu(True, True, "Google SwiftShader") is True)
    b.close()
print("failed:", failed); sys.exit(1 if failed else 0)
