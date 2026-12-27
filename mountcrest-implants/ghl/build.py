#!/usr/bin/env python3
"""Turns ../index.html into one block for a GoHighLevel Custom Code element.
Edit copy and design in ../index.html, GHL-only styles in ghl.css, behaviour in ghl.js, then run this."""
import re, sys, pathlib
HERE = pathlib.Path(__file__).parent
NOINDEX = False  # set True to hide the page from search engines
CDN = "https://assets.cdn.filesafe.space/4qVVB8UPJMyTrZ2HJqD3/media/"
IMAGES = {"img/logo.webp": CDN + "67586f33da8c3967e23efaae.webp",
          "img/team.jpg": CDN + "6769b390087a9c3ad129f60d.png",
          "img/dr-dhillon.webp": CDN + "67696e164693510e3555a188.webp",
          "img/patient.jpg": CDN + "6769c7a6469351a3b45a2a8b.png"}
FAVICON = "https://storage.googleapis.com/msgsndr/4qVVB8UPJMyTrZ2HJqD3/media/6776b2cbce41a674e47ebc8f.png"
ROOT = "#lvRoot"

def strip_comments(css):
    # Comments go first: a comma inside one above an @media would be read as a selector list.
    return re.sub(r'("(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|/\*.*?\*/', lambda m: m.group(1) or "", css, flags=re.S)

def blocks(css):
    """Yield (prelude, body) for each top-level rule, tracking braces and strings."""
    i = start = depth = 0; q = None; pre = ""
    while i < len(css):
        c = css[i]
        if q:
            if c == "\\": i += 1
            elif c == q: q = None
        elif c in "\"'": q = c
        elif c == "{":
            if not depth: pre, start = css[start:i].strip(), i + 1
            depth += 1
        elif c == "}":
            depth -= 1
            if not depth: yield pre, css[start:i]; start = i + 1
        elif c == ";" and not depth:
            yield css[start:i].strip(), None; start = i + 1
        i += 1

def split_commas(s):
    out, depth, cur = [], 0, ""
    for c in s:
        depth += (c in "([") - (c in ")]")
        if c == "," and not depth: out.append(cur); cur = ""
        else: cur += c
    return [x.strip() for x in out + [cur]]

def scope_sel(s):
    if s.startswith(ROOT) or re.match(r"(html|body)[.\[]", s): return s
    m = re.match(r"(:root|html|body)(?![-\w])(.*)$", s, re.S)
    return ROOT + m.group(2) if m else ROOT + " " + s

NESTED = ("@media", "@supports", "@container", "@layer")
def scope(css):
    out = []
    for pre, body in blocks(css):
        if body is None: out.append(pre + ";")
        elif pre.startswith(NESTED): out.append(f"{pre}{{\n{scope(body)}\n}}")
        elif pre.startswith("@"): out.append(f"{pre}{{{body}}}")
        else: out.append(",".join(map(scope_sel, split_commas(pre))) + "{" + body + "}")
    return "\n".join(out)

def unscoped(css):
    n = 0
    for pre, body in blocks(css):
        if body is None: continue
        if pre.startswith(NESTED): n += unscoped(body)
        elif not pre.startswith("@"):
            n += sum(not (s.startswith(ROOT) or re.match(r"(html|body)[.\[]", s)) for s in split_commas(pre))
    return n

src = (HERE.parent / "index.html").read_text()
css = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
body = re.search(r"<body>(.*?)\n<script>", src, re.S).group(1).strip()

# Ids are global on a GHL page, and names like "name", "email" or "bar" collide with GHL's own.
ids = sorted(set(re.findall(r'\sid="([\w-]+)"', body)), key=len, reverse=True)
alt = "|".join(map(re.escape, ids))
body = re.sub(rf'(\s(?:id|for|aria-describedby|data-pick)=")({alt})(?=")', r"\1lv-\2", body)
body = re.sub(rf'(href="#|url\(#)({alt})(?=[")])', r"\1lv-\2", body)
css = re.sub(rf"#({alt})(?![\w-])", r"#lv-\1", strip_comments(css))

for local, url in IMAGES.items():
    assert local in body, local
    body = body.replace(f'src="{local}"', f'src="{url}"')
def img(m):
    t = m.group(0)
    above = "patient" in t or "67586f33" in t or "6769c7a6" in t
    extra = ' decoding="async"' + (' fetchpriority="high"' if "6769c7a6" in t else "" if above else ' loading="lazy"')
    return t[:4] + extra + t[4:]
body = re.sub(r"<img\b[^>]*>", img, body)
# The library copy of the team photo has a painted frame; crop it on screen instead of re-uploading.
body, n = re.subn(r'(<img[^>]*class="team"[^>]*>)', r'<div class="teambox">\1</div>', body); assert n == 1

css = scope(css + "\n" + strip_comments((HERE / "ghl.css").read_text()))
left = unscoped(css)
js = (HERE / "ghl.js").read_text()
out = f'<style>\n{css}\n</style>\n<div id="lvRoot">\n{body}\n</div><!-- /#lvRoot -->\n<script>\n{js}</script>\n'
out += f'''<script>
// GHL adds its own icon after ours, so this runs again once the page has settled.
(function(){{function f(){{document.querySelectorAll('link[rel*="icon"]').forEach(function(l){{l.remove()}});var l=document.createElement("link");l.rel="icon";l.href="{FAVICON}";document.head.appendChild(l)}}f();addEventListener("load",f);setTimeout(f,1500)}})();
</script>\n'''
if NOINDEX:
    out += '<script>\n(function(){var m=document.createElement("meta");m.name="robots";m.content="noindex, nofollow";document.head.appendChild(m)})();\n</script>\n'
assert not re.search(r"<!DOCTYPE|<(html|head|body)[\s>]", out, re.I)
assert not re.search(r'src="img/', out)
(HERE / "mountcrest-ghl.html").write_text(out)
print("unscoped selectors:", left, "| ids prefixed:", len(ids), "| bytes:", len(out))
sys.exit(left)
