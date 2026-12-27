#!/usr/bin/env python3
"""Builds mountcrest-ghl-v2.html (one GHL Custom Code block) from page.css, body.html and app.js."""
import re, sys, pathlib
HERE = pathlib.Path(__file__).parent
NOINDEX = False
# Reuse the tested CSS scoper from the first GHL build without running that build.
src = (HERE.parent / "ghl/build.py").read_text()
exec(src[src.index('ROOT = "#lvRoot"'):src.index('src = (HERE.parent')])
M = "https://assets.cdn.filesafe.space/4qVVB8UPJMyTrZ2HJqD3/media/"
FAV = "https://storage.googleapis.com/msgsndr/4qVVB8UPJMyTrZ2HJqD3/media/6776b2cbce41a674e47ebc8f.png"
body = (HERE / "body.html").read_text().replace("{M}", M)
old = (HERE.parent / "index.html").read_text()
svg = re.search(r'<svg id="tooth".*?</svg>', old, re.S).group(0)
svg = re.sub(r'<g id="lab".*?</g>\s*</g>\s*(?=</svg>)', "", svg, flags=re.S)
# Same drawing as the first page, assembled and unlabelled, with ids that cannot collide in GHL.
svg = re.sub(r'(id="|href="#|url\(#)(tooth|en|rt|mt|nt|cr|bn|post|abut|crown)(?=[")])', r"\1lv-\2", svg)
body = body.replace("{SVG}", svg)
css = scope(strip_comments((HERE / "page.css").read_text()))
left = unscoped(css)
js = (HERE / "app.js").read_text()
out = f'<style>\n{css}\n</style>\n<div id="lvRoot">\n{body}</div><!-- /#lvRoot -->\n<script>\n{js}</script>\n'
out += f'''<script>
// GHL adds its own icon after ours, so this runs again once the page has settled.
(function(){{function f(){{document.querySelectorAll('link[rel*="icon"]').forEach(function(l){{l.remove()}});var l=document.createElement("link");l.rel="icon";l.href="{FAV}";document.head.appendChild(l)}}f();addEventListener("load",f);setTimeout(f,1500)}})();
</script>\n'''
if NOINDEX:
    out += '<script>\n(function(){var m=document.createElement("meta");m.name="robots";m.content="noindex, nofollow";document.head.appendChild(m)})();\n</script>\n'
assert not re.search(r"<!DOCTYPE|<(html|head|body)[\s>]", out, re.I)
assert "lab" not in re.findall(r'id="([\w-]+)"', out)
(HERE / "mountcrest-ghl-v2.html").write_text(out)
print("unscoped:", left, "| bytes:", len(out))
sys.exit(left)
