"""Run after editing css/style.css:  python3 tools/inline-css.py  (puts the CSS inside index.html)"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
css = (root / "css/style.css").read_text(encoding="utf-8").replace("../assets/", "assets/")
page = root / "index.html"
tag = "<style>/* inline-css */\n" + css + "</style>"
html, n = re.subn(r'<link rel="stylesheet" href="css/style\.css[^"]*">|<style>/\* inline-css \*/.*?</style>',
                  lambda m: tag, page.read_text(encoding="utf-8"), flags=re.S)
if n != 1:
    raise SystemExit("Stylesheet tag not found in index.html")
page.write_text(html, encoding="utf-8")
print("CSS inlined")
