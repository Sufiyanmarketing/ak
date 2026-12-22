#!/usr/bin/env python3
"""
Build a single GoHighLevel Custom Code block from lead-page/index.html.

    python3 build_ghl.py                 # writes ghl-block.html
    python3 build_ghl.py --noindex       # also adds the noindex script (ads / thank-you pages)

Images: put GHL media-library URLs in images.json as {"file.webp": "https://..."}.
Any image not in images.json is inlined as a data URI so the block still works,
and is listed in the build report as "needs uploading".

Re-run after every change to index.html; never hand-edit ghl-block.html.
"""
import base64, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'index.html')
OUT = os.path.join(HERE, 'ghl-block.html')
FAVICON = ('https://images.leadconnectorhq.com/image/f_webp/q_80/r_96/u_https://assets.cdn.filesafe.space/'
           'RvPe084WBhuM5fJJ0fbU/media/67f50db6420e385ce5181101.png')
ABOVE_FOLD = {'jas-speaking-to-camera-in-his-video.webp'}   # VSL poster: first thing people see
NOINDEX = '--noindex' in sys.argv

src = open(SRC, encoding='utf-8').read()
report = []

# ---------------------------------------------------------------- pieces of the page
style = re.search(r'<style>(.*?)</style>', src, re.S).group(1)
font_href = re.search(r'<link href="(https://fonts\.googleapis\.com/css2[^"]+)"', src).group(1)
head_scripts = re.findall(r'<script>(.*?)</script>', src.split('<body>')[0], re.S)   # FCJ config + pixel
body = src.split('<body>', 1)[1].rsplit('</body>', 1)[0]
main_js = re.search(r'<script>\s*\{(.*)\}\s*</script>\s*$', body, re.S).group(1)
markup = body[:body.rindex('<script>')].strip()


# ---------------------------------------------------------------- 1. CSS scoping
def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)

def split_top(s, sep=','):
    """Split on sep outside (), [] and strings, e.g. :is(a,b) stays whole."""
    out, depth, cur, q = [], 0, '', None
    for ch in s:
        if q:
            cur += ch
            if ch == q: q = None
            continue
        if ch in '"\'': q = ch
        elif ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        if ch == sep and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    out.append(cur)
    return out

def scope_selector(sel):
    sel = sel.strip()
    if not sel: return sel
    if sel.startswith('#lvRoot'): return sel
    # :root / bare html / bare body are the page root -> our root
    m = re.match(r'^(:root|html|body)(?![\w.#-])(.*)$', sel)
    if m:
        rest = m.group(2)
        # :root[data-x] etc. keep their attribute part on #lvRoot
        return '#lvRoot' + rest
    # html.foo / body.foo really live on the real element: leave alone
    if re.match(r'^(html|body)[.#\[:]', sel): return sel
    # ::backdrop of a dialog etc.
    return '#lvRoot ' + sel

def scope_css(css):
    """Brace-aware walk: recurse into grouping at-rules, keep keyframes/font-face whole."""
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            out.append(css[i:]); break
        prelude_raw = css[i:j]
        # find matching close brace
        depth, k = 1, j + 1
        while k < n and depth:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        block = css[j + 1:k - 1]
        # comments in the prelude must go before splitting on commas, or a comma in a
        # comment above an @media reads as a selector list and unscopes the whole block
        prelude = strip_comments(prelude_raw).strip()
        lead_ws = prelude_raw[:len(prelude_raw) - len(prelude_raw.lstrip())]
        if prelude.startswith('@'):
            name = re.match(r'@([\w-]+)', prelude).group(1).lower()
            if name in ('media', 'supports', 'container', 'layer', 'document'):
                out.append(f'{lead_ws}{prelude}{{{scope_css(block)}}}')
            else:   # keyframes, font-face, page...
                out.append(f'{lead_ws}{prelude}{{{block}}}')
        else:
            sels = [scope_selector(s) for s in split_top(prelude)]
            out.append(f'{lead_ws}{",".join(sels)}{{{block}}}')
        i = k
    return ''.join(out)

def count_unscoped(css):
    bad = []
    def walk(c):
        i, n = 0, len(c)
        while i < n:
            j = c.find('{', i)
            if j < 0: return
            depth, k = 1, j + 1
            while k < n and depth:
                depth += {'{': 1, '}': -1}.get(c[k], 0); k += 1
            pre = strip_comments(c[i:j]).strip()
            if pre.startswith('@'):
                if re.match(r'@(media|supports|container|layer)', pre): walk(c[j + 1:k - 1])
            elif pre and not pre.startswith('@import'):
                for s in split_top(pre):
                    s = s.strip()
                    if s and not s.startswith('#lvRoot') and not re.match(r'^(html|body)[.#\[:]', s):
                        bad.append(s)
            i = k
    walk(css)
    return bad

css = scope_css(strip_comments(style))

# html{scroll-behavior} became #lvRoot{scroll-behavior}, which does nothing: drop it (JS handles anchor jumps)
css = css.replace('#lvRoot{scroll-behavior:smooth}', '')
css = css.replace('#lvRoot{scroll-behavior:auto}', '')
# body padding for the sticky bar must live on our root now
css = re.sub(r'#lvRoot\{padding-bottom:(\d+)px\}', r'#lvRoot{padding-bottom:calc(\1px + env(safe-area-inset-bottom))}', css)

root_css = '''
/* 2. Full-bleed out of GHL's column. overflow-x:clip (not hidden) so it does not
   become a scroll container and position:sticky inside keeps working. */
#lvRoot{
  position:relative;display:block;isolation:isolate;
  width:100vw;max-width:100vw;
  margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);
  overflow-x:clip;
  box-sizing:border-box;
  background:#fff;color:#14201f;line-height:1.55;font-size:17px;
  text-align:left;
}
/* "#lvRoot *" does not match #lvRoot itself */
#lvRoot,#lvRoot *,#lvRoot *::before,#lvRoot *::after{box-sizing:border-box}

/* 6. GHL guard: GHL styles the same bare tags at the same specificity and can win on source order.
   Lock the font on the root, let everything inherit. #lvRoot stays out of the inherit rule,
   or it would inherit the wrapper's font and the whole page would flip. */
#lvRoot{font-family:"Schibsted Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif!important}
#lvRoot *{font-family:inherit!important}
#lvRoot h1,#lvRoot h2,#lvRoot h3,#lvRoot h4{color:#14201f!important}
#lvRoot p,#lvRoot li,#lvRoot span,#lvRoot label,#lvRoot dt,#lvRoot dd{letter-spacing:inherit}
#lvRoot a{text-decoration:none}
/* accents */
#lvRoot .bar b,#lvRoot .proof b{color:#ff6b4a!important}
#lvRoot .stat b{color:#0f3d3e!important}
#lvRoot .proofwall h2{color:#fff!important}
#lvRoot .proofwall .pw-sub{color:#a9c7c3!important}
#lvRoot .proofwall .eyebrow{color:#ff6b4a!important}
#lvRoot .pw-cap b{color:#ff6b4a!important}
#lvRoot .pw-card.body .pw-cap b{color:#ffd2c6!important}
#lvRoot .pw-cap span{color:#93b3af!important}
#lvRoot .pw-btn{background:rgba(255,255,255,.08)!important;color:#fff!important}
#lvRoot .pw-zoomcap{color:#0f3d3e!important}
#lvRoot .vwall .pw-btn{background:#fff!important;color:#0f3d3e!important}
#lvRoot .vw-card figcaption b{color:#fff!important}
#lvRoot .vw-card figcaption span{color:#ffb39f!important}
#lvRoot .vw-chip{color:#fff!important}
#lvRoot .bar .gold,#lvRoot .ny-chip{color:#f5c451!important}
#lvRoot .ny-chip span{color:#3a2a00!important}
#lvRoot .ribbon{color:#5a4200!important}
#lvRoot .ribbon b{color:#3a2a00!important}
#lvRoot .ribbon .timer i{color:#ffe39a!important;background:#3a2a00!important}
#lvRoot .timer i{color:#fff}
#lvRoot .gift-tag{color:#a3720d!important}
#lvRoot .gift p{color:#56706e!important}
#lvRoot .cta-band .timer i{color:#fff!important}
#lvRoot .st-offer{color:#d6ebe8!important}
#lvRoot .stat span{color:#56706e!important}
#lvRoot .done .big{background:#ff6b4a!important;color:#fff!important}
#lvRoot .tag{color:#0f3d3e!important}
/* dark sections: restate light text, or GHL's grey headings vanish on teal */
#lvRoot .bar{color:#fff!important}
#lvRoot .hero,#lvRoot .hero h1,#lvRoot .hero li,#lvRoot .hero .vsl .cap{color:#fff!important}
#lvRoot .hero p.lead{color:#d6ebe8!important}
#lvRoot .hero .proof span{color:#bcd9d5!important}
#lvRoot .hero .card,#lvRoot .hero .card label,#lvRoot .hero .card h2{color:#14201f!important}
#lvRoot .hero .card .chips input:checked+label{color:#fff!important}
#lvRoot .cta-band,#lvRoot .cta-band h2,#lvRoot .cta-band p{color:#fff!important}
#lvRoot footer{color:#9fbdb9!important}
#lvRoot footer a{color:#fff!important;text-decoration:underline}
/* buttons and button-links */
#lvRoot .btn,#lvRoot #n1,#lvRoot #n2,#lvRoot #go{background-color:#ff6b4a!important;color:#fff!important;text-decoration:none!important}
#lvRoot .back{background:none!important;color:#56706e!important}
#lvRoot .certgrid button{background:#fff!important;color:#14201f!important}
#lvRoot dialog button{background:#0f3d3e!important;color:#fff!important}
#lvRoot input{color:#14201f!important;background:#fff!important}

/* 7. iOS: backdrop blur on a fixed/sticky bar is recomputed every scroll frame and shakes.
   Solid background on touch screens. */
@media (hover:none){
  #lvRoot .sticky{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:#0a2b2c!important}
  #lvRoot .vsl .cap{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:rgba(10,43,44,.8)!important}
}
#lvRoot .sticky{contain:layout paint style}
'''
css = f'@import url("{font_href}");\n' + root_css + css

unscoped = count_unscoped(css)
report.append(f'Unscoped selectors left: {len(unscoped)}' + (f' -> {unscoped}' if unscoped else ''))


# ---------------------------------------------------------------- 10. images
img_map = {}
mp = os.path.join(HERE, 'images.json')
if os.path.exists(mp):
    img_map = json.load(open(mp))
assets = sorted(os.listdir(os.path.join(HERE, 'assets')))
needs_upload = [a for a in assets if a not in img_map]

def img_url(fname):
    if fname in img_map: return img_map[fname]
    return 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(HERE, 'assets', fname), 'rb').read()).decode()

def fix_img(m):
    tag, fname = m.group(0), m.group(1)
    tag = tag.replace(f'src="assets/{fname}"', f'src="{img_url(fname)}"')
    tag = re.sub(r'\s(loading|decoding|fetchpriority)="[^"]*"', '', tag)
    extra = ' decoding="async"' + (' fetchpriority="high"' if fname in ABOVE_FOLD else ' loading="lazy"')
    return tag[:-1] + extra + '>'

markup = re.sub(r'<img\b[^>]*src="assets/([\w.-]+)"[^>]*>', fix_img, markup)
report.append('Images still local (inlined for now; upload to GHL Media and add to images.json): '
              + (', '.join(needs_upload) if needs_upload else 'none'))


# ---------------------------------------------------------------- 5. JS scoping + image paths
js = main_js
js = js.replace('document.querySelectorAll(', 'LVROOT.querySelectorAll(').replace('document.querySelector(', 'LVROOT.querySelector(')
# dialog must live inside #lvRoot or none of the scoped CSS reaches it
js = js.replace('document.body.appendChild(dlg)', 'LVROOT.appendChild(dlg)')
# images built in JS: look them up in a map (URL from GHL or inline data)
js = js.replace('src="assets/${f}"', 'src="${LV_IMG[f]}" decoding="async"')
js = js.replace("'assets/' + f", 'LV_IMG[f]')
js = js.replace('src="assets/thumb-${s}.webp"', 'src="${LV_IMG[\'thumb-\'+s+\'.webp\']}" decoding="async"')
js = js.replace("'assets/thumb-' + s + '.webp'", "LV_IMG['thumb-'+s+'.webp']")
left = re.findall(r'assets/(?!videos)', js)
report.append(f'Local asset paths left in JS: {len(left)}')
img_js = 'var LV_IMG=' + json.dumps({a: img_url(a) for a in assets}) + ';'

config_js = '\n'.join(s.strip() for s in head_scripts)

script = f'''<script>
(function(){{
  // ---- Stage 1 (runs at once): writes only, no layout reads, so nothing is forced before first paint
  var LVROOT = document.getElementById("lvRoot") || document;
  window.LVROOT = LVROOT;

  // 3. GHL wraps the block in divs with their own padding/margin/max-width. Zero them, walking up to the body element.
  var PROPS = {{"padding":"0px","margin":"0px","max-width":"none","width":"auto","border-width":"0px","background-color":"transparent"}};
  function killGaps(blind){{
    var changed = false, el = LVROOT.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {{
      // blind pass (before first paint): write without reading, so no layout is forced
      if (blind) {{ for (var q in PROPS) el.style.setProperty(q, PROPS[q], "important"); el = el.parentElement; continue; }}
      var cs = getComputedStyle(el);
      for (var p in PROPS) {{
        // only write when different: re-setting equal values still invalidates layout for the whole page
        var cur = p === "padding" ? cs.paddingTop + cs.paddingRight + cs.paddingBottom + cs.paddingLeft
                : p === "margin" ? cs.marginTop + cs.marginRight + cs.marginBottom + cs.marginLeft
                : p === "border-width" ? cs.borderTopWidth + cs.borderRightWidth + cs.borderBottomWidth + cs.borderLeftWidth
                : p === "background-color" ? (cs.backgroundColor === "rgba(0, 0, 0, 0)" ? "transparent" : cs.backgroundColor)
                : p === "width" ? (el.style.getPropertyValue("width") === "auto" ? "auto" : "x") : cs.getPropertyValue(p);
        var want = p === "padding" || p === "margin" || p === "border-width" ? "0px0px0px0px" : PROPS[p];
        if (cur !== want) {{ el.style.setProperty(p, PROPS[p], "important"); changed = true; }}
      }}
      el = el.parentElement;
    }}
    // Never leave overflow-x on the html or body element: it makes the root a scroll container and iOS Safari
    // ignores swipes for the first 1-2 s after load. #lvRoot already clips itself.
    [document.documentElement, document.body].forEach(function(r){{
      if (r && r.style.overflowX) {{ r.style.removeProperty("overflow-x"); changed = true; }}
    }});
    // another GHL widget can leave body overflow:hidden behind and lock scrolling
    if (document.body && document.body.style.overflow === "hidden") {{ document.body.style.overflow = ""; changed = true; }}
    return changed;
  }}
  // GHL injects wrappers late; re-check with backoff and stop once a pass changes nothing
  function settle(delay){{
    var changed = killGaps();
    if (changed && delay < 4000) setTimeout(function(){{ settle(delay * 2); }}, delay);
    else if (!changed && delay < 800) setTimeout(function(){{ settle(delay * 2); }}, delay);
  }}

  // ---- Stage 2 (after first paint): the page itself
  function stage2(){{
{img_js}
{config_js}
{js}
  }}

  function boot(){{
    killGaps(true);
    setTimeout(function(){{ settle(100); }}, 100);
    var later = window.requestIdleCallback
      ? function(f){{ requestIdleCallback(f, {{timeout:400}}); }}
      : function(f){{ requestAnimationFrame(function(){{ requestAnimationFrame(f); }}); }};
    later(stage2);
  }}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
}})();
</script>'''

favicon = f'''<script>
(function(){{
  // GHL sets its own favicon, sometimes after load: replace it, then check again
  var URL_ = "{FAVICON}";
  function set(){{
    document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]').forEach(function(l){{ if (l.href !== URL_) l.remove(); }});
    if (!document.querySelector('link[rel="icon"][href="' + URL_ + '"]')) {{
      var l = document.createElement("link"); l.rel = "icon"; l.href = URL_; document.head.appendChild(l);
    }}
  }}
  set(); window.addEventListener("load", set); setTimeout(set, 1500);
}})();
</script>'''

noindex = '''<script>
(function(){
  // GHL owns <head>; ads and thank-you pages should not show up in Google
  if (!document.querySelector('meta[name="robots"]')) {
    var m = document.createElement("meta"); m.name = "robots"; m.content = "noindex, nofollow"; document.head.appendChild(m);
  }
})();
</script>'''

out = f'<style>\n{css}\n</style>\n<div id="lvRoot">\n{markup}\n</div><!-- /#lvRoot -->\n{script}\n{favicon}\n' + (noindex + '\n' if NOINDEX else '')
for bad in ('<!DOCTYPE', '<html', '<head', '<body'):
    assert not re.search(re.escape(bad) + r'[\s>]', out, re.I), bad   # '<header' must not trip '<head'
open(OUT, 'w', encoding='utf-8').write(out)
report.append(f'Wrote {os.path.basename(OUT)}: {len(out)//1024} KB' + (' (with noindex)' if NOINDEX else ' (no noindex; pass --noindex for ads/thank-you pages)'))
print('\n'.join(report))
