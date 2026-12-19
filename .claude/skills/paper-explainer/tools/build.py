#!/usr/bin/env python3
"""Writes index.html from film.css + film.js, the image manifest and the sound cue list."""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
man = json.load(open(R + "/assets/img/manifest.json")); FR = 1001 / 30000; B = 0.493
N = 708; TVF = 548; CTAN = 22.79; END = round(N * FR, 4)
def im(id, name=None, style="", cls=""):
    n = name or id; d = man[n]
    return '<img class="pc %s" id="%s" src="assets/img/%s.webp" width="%d" height="%d" data-w="%d" data-h="%d" alt="" style="%s">' % (cls, id, n, d["w"], d["h"], d["w"], d["h"], style)
def sheet(id, name, h):
    return '<img class="pc" id="%s" src="assets/img/%s.webp" width="1400" height="%d" data-w="1400" data-h="%d" alt="">' % (id, name, h, h)
def cap(id, a, big, c, size=None, dark=False):
    s = size or min(150, int(706 / (0.99 * len(big))))
    return ('<div class="cap" id="%s" data-layout-allow-occlusion><div class="cs"><span class="script" data-layout-allow-occlusion>%s</span></div><div class="cb" style="font-size:%dpx">%s</div><div class="cl"><span data-layout-allow-occlusion>%s</span></div></div>'
            % (id, a, s, "".join("<i data-layout-allow-occlusion>%s</i>" % x for x in big.replace(" ", "\u00a0")), c))
def bar(id, top):
    return '<div class="bar" id="%s" style="top:%dpx"><img src="assets/img/claude.svg" width="40" height="40" alt=""><span class="ty" data-layout-allow-occlusion></span><b class="send"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></b></div>' % (id, top)
def star(id):
    import math
    out, inn = [], []
    for i in range(26):
        a = math.pi * i / 13; r = (200 if i % 4 == 0 else 160) if i % 2 == 0 else 66
        out.append("%.1f,%.1f" % (math.sin(a) * (r + 22), -math.cos(a) * (r + 22))); inn.append("%.1f,%.1f" % (math.sin(a) * r, -math.cos(a) * r))
    return '<svg class="pc" id="%s" width="480" height="480" data-w="480" data-h="480" viewBox="-240 -240 480 480"><polygon points="%s" fill="#f1ece2" stroke="#f1ece2" stroke-width="10" stroke-linejoin="round"/><polygon points="%s" fill="#ff6a1f"/></svg>' % (id, " ".join(out), " ".join(inn))
birds = lambda p: "".join(im("%sb%d" % (p, i), "bird%d" % i) for i in (1, 4, 6, 3))
box = lambda id: '<div class="bx" id="%s"><u></u><u></u><u></u><u></u><em></em></div>' % id
RAW = json.load(open(R + "/assets/img/raw.json")); PTH = "M" + " L".join("%s %s" % tuple(p) for p in RAW["pts"])
S = {}
S["s1"] = ('<div class="cam" id="c1"><img class="bg" id="sky1" src="assets/img/sky.jpg" width="1620" height="911" alt="">' + sheet("bt1", "black_top", 1200) + sheet("bb1", "black_bot", 2000)
  + '<div class="title" id="t1" data-layout-allow-occlusion><span>' + "".join("<i data-layout-allow-occlusion>%s</i>" % x for x in "CUT") + '</span><span class="gap"></span><span>' + "".join("<i data-layout-allow-occlusion>%s</i>" % x for x in "OUT") + "</span></div>"
  + star("st1") + im("hall") + birds("s1") + im("cy1", "cypress") + im("ok1", "oak") + "</div><div class='foot'></div>" + bar("bar1", 286) + cap("k1", "this looks like", "PAPER.", "") + cap("k2", "but it moves in", "CODE.", ""))
S["s2"] = ('<div class="cam" id="c2"><img class="bg" id="wc" src="assets/img/watercolor.jpg" width="1188" height="2112" alt=""><img class="pc" id="sun" src="assets/img/sun.webp" width="600" height="600" data-w="600" data-h="600" alt="">'
  + '<div class="pc reelsh" id="reelsh" data-w="330" data-h="330"></div>' + im("reel") + '<div class="pc" id="tvw" data-w="1017" data-h="1300">' + im("tv2", "tv", "position:absolute") + '<div class="scr" id="term"></div></div>'
  + '<div class="pc" id="edw" data-w="881" data-h="1222"><img id="raw" src="assets/img/raw.jpg" width="%d" height="%d" alt="" style="left:%dpx;top:%dpx"><img id="rawh" src="assets/img/rawhole.webp" width="%d" height="%d" alt="" style="left:%dpx;top:%dpx">' % ((RAW["w"], RAW["h"], RAW["dx"], RAW["dy"]) * 2)
  + '<img id="editor" src="assets/img/editor.webp" width="881" height="1222" alt=""><svg id="trace" viewBox="0 0 881 1222" width="881" height="1222"><path d="%s" pathLength="1" stroke="#fff" stroke-width="15"/><path d="%s" pathLength="1" stroke="#ff6a1f" stroke-width="8"/></svg></div>' % ((PTH,) * 2) + im("hand") + im("camera") + box("bx1") + box("bx2") + box("bx3") + box("bx4") + "</div><div class='foot'></div>" + cap("ka", "the pictures are", "AI.", "") + cap("kb", "each one gets", "CUT OUT", "like a sticker.") + cap("k3", "so every piece", "MOVES", "on its own."))
S["s3"] = ('<img class="bg" id="blue" src="assets/img/bluepaper.jpg" width="1188" height="2300" alt="">' + im("fc1", "cloud3") + im("fc2", "cloud1") + im("fc3", "cloud4") + im("fc4", "cloud2") + im("plane") + im("tower") + im("houses") + im("cy3", "cypress") + im("ok3", "oak")
  + im("nc1", "cloud2") + im("nc2", "cloud1") + im("nc3", "cloud4") + '<div class="tag" id="tag"><span data-layout-allow-occlusion>No cuts</span></div>' + "<div class='foot'></div>" + bar("bar3", 1010) + cap("k4", "one long", "CAMERA", "move.") + cap("k4b", "street to", "SKY.", "", 150))
code = ["<s>place</s>(tower, <q>%d</q>, y)", "<s>place</s>(reel, spin * t)", "<s>tear</s>(sky, <q>0.75</q>)", "<s>camera</s>.y = -<q>1290</q>"]
blocks = "".join('<b style="left:%d%%;width:%d%%;top:%dpx;background:%s"></b>' % q for q in [(0, 24, 0, "#4e8df5"), (25, 18, 0, "#4e8df5"), (44, 30, 0, "#4e8df5"), (75, 25, 0, "#4e8df5"), (4, 30, 46, "#f2b640"), (36, 16, 46, "#f2b640"), (60, 34, 46, "#f2b640"), (0, 100, 92, "#3fbf7f"), (8, 10, 138, "#ff6a1f"), (30, 8, 138, "#ff6a1f"), (52, 12, 138, "#ff6a1f"), (80, 9, 138, "#ff6a1f")])
S["s5"] = ('<div class="cam" id="c5"><img class="bg" id="dk1" src="assets/img/desk.jpg" width="1188" height="2112" alt=""><img class="bg" id="dk2" src="assets/img/desk.jpg" width="1188" height="2112" alt="">'
  + im("typewriter") + '<div class="pc" id="newsw" data-w="1080" data-h="1409">' + im("news", style="position:absolute") + '<div class="hl" id="hl1"></div><div class="hl" id="hl2"></div><svg id="strike" viewBox="0 0 1080 1409" width="1080" height="1409"><path d="M168 492 C 330 440, 520 470, 880 414 M 190 452 C 420 500, 640 436, 900 470" fill="none" stroke="#e0301e" stroke-width="20" stroke-linecap="round" pathLength="1"/></svg></div>'
  + '<div class="pc note" id="n1" data-w="420" data-h="230"><h5>The request</h5><div class="mini"><img src="assets/img/claude.svg" width="30" height="30" alt=""><span>Make a paper explainer.</span></div></div>'
  + '<div class="pc note code" id="n2" data-w="400" data-h="270">' + "".join("<p>%s</p>" % c.replace("%d", "540") for c in code) + "</div>"
  + '<div class="pc note photo" id="n3" data-w="300" data-h="420"><img src="assets/img/still1.jpg" width="264" height="384" alt=""></div>'
  + '<div class="pc note tl" id="n4" data-w="440" data-h="252"><div>' + blocks + "</div></div>"
  + '<div class="pc" id="lapw" data-w="738" data-h="681">' + im("laptop", style="position:absolute") + '<div id="lscr"><div class="lh"><img src="assets/img/claude.svg" width="34" height="34" alt=""><span>Claude</span></div><div class="lr"><span id="lst">Rendering</span><span id="lpc">0%</span></div><div class="pb"><i id="lpb"></i></div><div class="fl" id="lfl">paper.mp4</div><div class="fs" id="lfs">done</div></div></div>'
  + '<svg class="str" viewBox="1180 0 1080 1920" width="1080" height="1920"><path id="sg1" d="M1488 330 L1722 536" pathLength="1"/><path id="sg2" d="M1965 302 L1722 536" pathLength="1"/></svg>'
  + "".join('<i class="pc pin" id="p%d" data-w="26" data-h="26"></i>' % i for i in range(1, 4))
  + '<svg class="str" id="ring" viewBox="1180 0 1080 1920" width="1080" height="1920"><path d="M1480 720 C 1700 600, 2080 660, 2060 880 C 2040 1100, 1560 1130, 1440 960 C 1380 830, 1520 690, 1790 668" pathLength="1"/></svg>'
  + "</div><div class='foot'></div>" + cap("k5", "they", "SAID", "", 150) + cap("k6", "so here<i class=ap></i>s the", "FILE.", "", 150))
S["s7"] = ('<div class="cam" id="c7"><img class="bg" id="sky7" src="assets/img/sky.jpg" width="1620" height="911" alt="">' + sheet("bt7", "black_top2", 1300) + sheet("bb7", "black_bot2", 2000) + birds("s7")
  + '<div class="pc" id="tvf" data-w="1017" data-h="1300">' + im("tv7", "tv", "position:absolute") + '<div class="scr" id="tvs">TVCLIP<div class="scan"></div></div></div></div><div class="foot"></div>' + cap("k7", "animated with", "CLAUDE", "in code.")
  + '<div class="pc" id="ctaw" data-w="660" data-h="360"><div class="ctin"><div class="cc" data-layout-allow-occlusion>comment</div><div class="cp" data-layout-allow-occlusion>PAPER<svg id="ring7" viewBox="0 0 640 200" width="640" height="210" preserveAspectRatio="none"><path d="M560 44 C 430 6, 130 10, 52 72 C 2 122, 92 180, 320 184 C 540 188, 642 140, 602 82 C 576 46, 500 30, 428 30" pathLength="1"/></svg></div><div class="cf" data-layout-allow-occlusion>for the skill</div></div></div>' + star("st7"))
tv = '<video id="tvv" class="clip" src="assets/v/tv.mp4" muted playsinline data-start="%.4f" data-duration="%.4f" data-media-start="0" data-track-index="2"></video>' % (round(TVF * FR + .0005, 4), END - TVF * FR - .001) if os.path.exists(R + "/assets/v/tv.mp4") else ""
S["s7"] = S["s7"].replace("TVCLIP", tv)
html = "".join('<div id="%s" class="scene" data-layout-allow-overflow data-layout-allow-overlap>%s</div>\n' % kv for kv in S.items())
html += '<div class="scene" id="wipes" data-layout-allow-overflow data-layout-allow-overlap>' + sheet("shc", "sheet_cream", 2760) + sheet("shb", "sheet_blue", 2760) + "</div>"
# ---- sound: (file, beat or seconds, duration, volume)
q = []
def s(f, t, d, v): q.append((f, max(0, t), d, v))
T2, T3, T5, T6, T7 = 7.5 * B, 19.5 * B, 29 * B, 33.5 * B, 37.5 * B
s("whoosh_soft", 0, .9, .4); s("pop1", .42, .26, .2); s("pop2", .62, .19, .16)
for i in range(8): s("tick%d" % (i % 2 + 1), .78 + i * .155, .17, .1)
s("ding2", 2.62, 1.2, .1)
for b, v in ((T2, .42), (T3, .42), (T7 - .2, .45)): s("whoosh1", b - .48, .9, v)
s("pop1", T2 + .3, .26, .2)
for i in range(9): s("tick%d" % (i % 2 + 1), 5.26 + i * .155, .17, .2)
s("shutter", 6.68, .37, .2); s("whoosh_soft", 6.72, .9, .3)
for i, t0 in enumerate((7.32, 7.52, 7.7, 7.9)): s("pop%d" % (i % 2 + 1), t0, .19, .2)
for i in range(6): s("tick%d" % (i % 2 + 1), T3 + .44 + i * .11, .17, .1)
s("riser1", 10.6, 1.0, .18); s("whoosh_soft", 11.3, .9, .42); s("swish1", 12.4, .67, .16); s("pop1", 13.0, .26, .22)
s("whoosh_soft", T5 - .25, .9, .32)
for i in range(8): s("tick%d" % (i % 2 + 1), 14.66 + i * .077, .17, .13)
for i in range(5): s("tick%d" % (i % 2 + 1), 15.46 + i * .0625, .17, .13)
s("swish2", 15.88, .19, .34); s("whoosh_soft", T6 - .2, .9, .32)
for i in range(4): s("pop%d" % (i % 2 + 1), T6 + .22 + i * .11, .19, .18)
s("ding2", 17.12, 1.2, .12); s("swish1", 17.26, .67, .16); s("shutter", 18.86, .37, .1)
s("whoosh_soft", 20.36, .9, .3); s("pop1", 20.96, .26, .2); s("swish1", 21.06, .67, .12)
tracks = []; aud = ""
for i, (f, t, d, v) in enumerate(sorted(q, key=lambda x: x[1])):
    d = min(d, END - t - .01); k = next((j for j, e in enumerate(tracks) if e <= t), None)
    if k is None: tracks.append(0); k = len(tracks) - 1
    tracks[k] = t + d
    if os.path.exists(R + "/assets/audio/" + f + ".wav"):  # sound files are not bundled; a missing effect is skipped
        aud += '<audio id="fx%02d" class="clip" src="assets/audio/%s.wav" data-start="%.3f" data-duration="%.3f" data-track-index="%d" data-volume="%.2f"></audio>\n' % (i, f, t, d, 30 + k, v)
for k, v in ((k, 1) for k in ("mu", "vo") if os.path.exists(R + "/assets/audio/" + {"mu": "bed", "vo": "voice"}[k] + ".wav")): aud += '<audio id="%s" class="clip" src="assets/audio/%s.wav" data-start="0" data-duration="%.3f" data-track-index="%d" data-volume="%d"></audio>' % (k, {"mu": "bed", "vo": "voice"}[k], END - .01, 20 + (k == "vo"), v)
open(R + "/index.html", "w").write('''<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
%s</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="%s" data-width="1080" data-height="1920">
%s
%s
</div>
<script>
const END=%s,CTAN=%s;
%s
</script></body></html>
''' % (open(R + "/film.css").read(), END, html, aud, END, CTAN, open(R + "/film.js").read()))
print("index.html", END, "s", N, "frames", len(q), "sounds")
