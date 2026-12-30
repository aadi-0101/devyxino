"""Generate the site from src/ and site.json:  python3 build.py"""
import hashlib, html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent
read = lambda p: (ROOT / p).read_text(encoding="utf-8")
esc = html.escape
SITE = json.loads(read("site.json"))
ASSET = re.compile(r'(?<=["\'(])((?:\.\./|/)?(?:css|js|assets)/[\w./-]+\.(?:css|js|webp|jpg|svg|png|woff2))(?=["\')])')

LOCAL = re.compile(r'(?<=["\'(])(?:\.\./|/)?(?:css|js|assets)/[^"\'<>)\n]*')   # every local asset reference

def version(text):
    """Add ?v=<content hash> to local files, so a changed file is never served from an old cache."""
    def stamp(m):
        data = (ROOT / m[1].lstrip("./")).read_bytes().replace(b"\r\n", b"\n")
        return f"{m[1]}?v={hashlib.sha256(data).hexdigest()[:8]}"
    out = ASSET.sub(stamp, text)
    missed = [x for x in LOCAL.findall(out) if "?v=" not in x]
    if missed:
        raise SystemExit(f"Cannot add a version to: {missed}. Use letters, numbers, - and _ in the name, "
                         "and one of: css js webp jpg svg png woff2")
    return out

def render(text, values):
    def fill(m):
        key = m[1]
        if key.startswith(">"):
            name = key[1:]
            if name == "analytics.html" and not SITE["gaId"]:
                return ""
            path = f"src/{name}" if name.endswith((".css", ".js")) else f"src/partials/{name}"
            body = read(path)
            if name == "style.css":
                body = body.replace("../assets/", "assets/")
            return render(body, values)
        return values[key]          # unknown name: fail loudly
    return re.sub(r"\{\{(>?[\w.\-]+)\}\}", fill, text)

def values_for(page):
    v = {k: esc(SITE[k]) for k in ("url", "phone", "phoneText", "gaId", "email")}
    v["logoD"], v["logoArrow"] = esc(SITE["logo"]["d"]), esc(SITE["logo"]["arrow"])
    home = page == "index.html"
    v["home"], v["homeTop"] = ("", "#home") if home else ("./", "./")
    v["bp"], v["bpUp"] = str(SITE["breakpoint"]), str(SITE["breakpoint"] + 1)
    v["aboutHref"] = "#about" if home else "about.html"
    for s in SITE["services"]:
        v["svc_" + s["id"]], v["lc_" + s["id"]] = esc(s["name"]), esc(s["name"].lower())
    v["serviceLinks"] = "".join(f'<a href="{v["home"]}#{s["id"]}">{esc(s["name"])}{" (soon)" if s["soon"] else ""}</a>' for s in SITE["services"])
    v["serviceOptions"] = "".join(f'<option{" disabled" if s["soon"] else ""}>{esc(s["name"])}{" (coming soon)" if s["soon"] else ""}</option>' for s in SITE["services"])
    for s in SITE["services"]:
        v["badge_" + s["id"]] = '<span class="soon">Coming soon</span>' if s["soon"] else ""
        v["tag_" + s["id"]] = ' <span class="soon">Soon</span>' if s["soon"] else ""
    def names(soon):                      # "A, b and c"
        n = [s["name"] if i == 0 else s["name"].lower() for i, s in enumerate(x for x in SITE["services"] if x["soon"] == soon)]
        return esc(" and ".join(x for x in (", ".join(n[:-1]), n[-1]) if x)) if n else ""
    later, now = names(True), names(False)
    many, open_many = (sum(s["soon"] == x for s in SITE["services"]) > 1 for x in (True, False))
    v["soonSection"] = (f'<h3>What is coming soon</h3>\n<p>{later} {"are" if many else "is"} not open for orders yet. '
        f'We will announce {"them when they are" if many else "it when it is"} ready.</p>\n') if later else ""
    v["soonLine"] = f' {later} {"are" if many else "is"} coming soon.' if later else ""
    opening = f'{now} {"are" if open_many else "is"} available now. ' if now else ""
    v["soonFaq"] = (f'  <details class="card faq"><summary>Do you offer {later[0].lower() + later[1:]} too?</summary>'
        f'<p>{opening}{later} will follow, and you can see what each will include in the services section.</p></details>\n') if later else ""
    v["replyTime"] = esc(SITE["replyTime"])
    for k, c in SITE["colors"].items():
        v["color_" + k] = esc(c)
    v["scene3d"] = json.dumps({"logo": list(SITE["logo"].values()), "labels": [s["short"] for s in SITE["services"]]}).replace("<", "\\u003c")
    links = {k: u for k, u in SITE["social"].items() if u}
    fill = {"instagram": "url(#igfill)", "facebook": v["color_facebook"], "linkedin": v["color_linkedin"]}
    v["socials"] = "".join(
        f'\n    <a class="social" href="{esc(u)}" target="_blank" rel="noopener" title="{k.title() if k != "linkedin" else "LinkedIn"}" aria-label="{k.title() if k != "linkedin" else "LinkedIn"}">'
        f'<svg class="ico" fill="{fill[k]}"><use href="#i-{k}"/></svg></a>' for k, u in links.items())
    v["sameAs"] = json.dumps(list(links.values()))
    mail = v["email"]
    v["emailButton"] = f'<a class="btn ghost" href="mailto:{mail}">Email us</a>' if mail else ""
    v["emailFoot"] = f'<a href="mailto:{mail}">{mail}</a>' if mail else ""
    v["analyticsNote"] = "<p>We use Google Analytics, which sets cookies, to measure visits and improve the site.</p>" if SITE["gaId"] else ""
    cards = []
    for p in SITE["projects"]:
        shots = [version(f'"{x}"')[1:-1] for x in p.get("images", [])]   # versioned here: escaped JSON is not scanned later
        first = p.get("image") or (shots[0] if shots else "")
        more = f' data-images="{esc(json.dumps(shots))}" tabindex="0" title="Click for the next screenshot" style="cursor:pointer"' if len(shots) > 1 else ""
        size = f' width="{int(p["size"])}" height="{int(p["size"])}"' if p.get("size") else ""
        img = f'<img src="{esc(first)}" alt="{esc(p.get("alt") or p["title"])}"{size} loading="lazy"{more}>' if first else ""
        link = f'<a class="more" href="{esc(p["url"])}" target="_blank" rel="noopener">View project</a>' if p.get("url") else ""
        cards.append(f'    <article class="card">{img}<h4>{esc(p["title"])}</h4><p>{esc(p["summary"])}</p>{link}</article>\n')
    v["projects"] = "".join(cards)
    reviews = "\n".join(
        f'    <figure class="card"><blockquote>{esc(t["quote"])}</blockquote><figcaption>{esc(", ".join(x for x in (t.get("name"), t.get("role")) if x))}</figcaption></figure>'
        for t in SITE["testimonials"])
    v["testimonials"] = reviews or render(read("src/reviews-empty.html"), v).rstrip("\n")
    return v

def outputs():
    css = version(render(read("src/style.css"), values_for("style.css")))
    (ROOT / "css/style.css").write_text(css, encoding="utf-8", newline="\n")
    yield "css/style.css", css
    icon = render(read("src/favicon.svg"), values_for("favicon.svg"))       # written before pages, which hash it
    (ROOT / "assets/icons/favicon.svg").write_text(icon, encoding="utf-8", newline="\n")
    yield "assets/icons/favicon.svg", icon
    for src in sorted((ROOT / "src/pages").iterdir()):
        text = render(read(f"src/pages/{src.name}"), values_for(src.name))
        yield src.name, version(text) if src.suffix == ".html" else text

if __name__ == "__main__":
    for name, text in outputs():
        (ROOT / name).write_text(text, encoding="utf-8", newline="\n")
        print("built", name)
