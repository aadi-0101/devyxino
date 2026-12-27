"""Run once after you change domain:  python3 tools/set-domain.py https://yourdomain.com"""
import re, sys, pathlib
if len(sys.argv) != 2 or not re.fullmatch(r"https://[\w.\-]+/?", sys.argv[1]):
    sys.exit("Usage: python3 tools/set-domain.py https://yourdomain.com")
url = sys.argv[1].rstrip("/") + "/"
root = pathlib.Path(__file__).resolve().parent.parent
old = re.search(r'rel="canonical" href="([^"]+)"', (root / "index.html").read_text(encoding="utf-8"))[1]
for f in [*root.glob("*.html"), root / "sitemap.xml", root / "robots.txt"]:
    f.write_text(f.read_text(encoding="utf-8").replace(old, url), encoding="utf-8")
print("Domain set:", url)
