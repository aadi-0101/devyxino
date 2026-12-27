"""Add Google Analytics to every page:  python3 tools/add-analytics.py G-XXXXXXXXXX"""
import re, sys, pathlib
if len(sys.argv) != 2 or not re.fullmatch(r"G-[A-Z0-9]{6,}", sys.argv[1]):
    sys.exit("Usage: python3 tools/add-analytics.py G-XXXXXXXXXX")
gid = sys.argv[1]
tag = f"""<!-- ga --><script async src="https://www.googletagmanager.com/gtag/js?id={gid}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag("js",new Date());gtag("config","{gid}")</script><!-- /ga -->
"""
note = "<!-- analytics-note --><p>We use Google Analytics, which sets cookies, to measure visits and improve the site.</p><!-- /analytics-note -->"
for f in pathlib.Path(__file__).resolve().parent.parent.glob("*.html"):
    if f.name == "404.html":
        continue
    s = re.sub(r"<!-- ga -->.*?<!-- /ga -->\n", "", f.read_text(encoding="utf-8"), flags=re.S)
    s = re.sub(r"<!-- analytics-note -->.*?<!-- /analytics-note -->", note, s, flags=re.S)
    f.write_text(s.replace("</head>", tag + "</head>", 1), encoding="utf-8")
    print("Updated", f.name)
