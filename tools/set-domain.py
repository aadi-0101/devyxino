"""Run once after you know your domain:  python3 tools/set-domain.py https://yourdomain.com"""
import re, sys, pathlib
if len(sys.argv) != 2 or not re.fullmatch(r"https://[\w.\-/]+", sys.argv[1]):
    sys.exit("Usage: python3 tools/set-domain.py https://yourdomain.com")
url = sys.argv[1].rstrip("/") + "/"
root = pathlib.Path(__file__).resolve().parent.parent
page = root / "index.html"
html = page.read_text(encoding="utf-8")
tags = f'<!-- domain-tags -->\n<link rel="canonical" href="{url}">\n<meta property="og:url" content="{url}">\n<!-- /domain-tags -->'
html = re.sub(r"<!-- domain-tags -->(.*?<!-- /domain-tags -->)?", lambda m: tags, html, flags=re.S)
html = re.sub(r'(property="og:image" content=")[^"]*', lambda m: m[1] + url + "assets/img/og.jpg", html)
page.write_text(html, encoding="utf-8")
(root / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {url}sitemap.xml\n")
(root / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{url}</loc></url></urlset>\n')
print("Domain set:", url)
