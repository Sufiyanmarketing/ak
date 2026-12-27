var LVCFG = {LIVE_HOSTS: ["mountcrest.getyourbestsmile.com"], PIXEL_ID: "1040386055089735"};
(function () {
var LVROOT = document.getElementById("lvRoot") || document;

/* GHL wraps the block in padded, width-limited divs. Never touch overflow-x on html or body:
   it makes the root a scroll container and iOS Safari ignores swipes for the first seconds. */
var RESET = [["padding", "0px"], ["margin", "0px"], ["max-width", "none"], ["width", "100%"], ["border-width", "0px"], ["background-color", "transparent"]];
function killGaps(compare) {
  var wrote = 0;
  for (var el = LVROOT.parentElement; el && el !== document.documentElement; el = el.parentElement) {
    var cs = compare ? getComputedStyle(el) : null;
    RESET.forEach(function (r) {
      var p = r[0], v = r[1];
      var mine = el.style.getPropertyPriority(p) === "important";
      if (mine) return;
      if (cs && p !== "width") {
        var now = p === "padding" || p === "margin" || p === "border-width"
          ? ["top", "right", "bottom", "left"].map(function (s) { return cs.getPropertyValue(p === "border-width" ? "border-" + s + "-width" : p + "-" + s); }).every(function (x) { return x === "0px"; })
          : cs.getPropertyValue(p) === (p === "background-color" ? "rgba(0, 0, 0, 0)" : v);
        if (now) return;
      }
      el.style.setProperty(p, v, "important"); wrote++;
    });
  }
  [document.documentElement, document.body].forEach(function (el) { if (el.style.overflowX) { el.style.removeProperty("overflow-x"); wrote++; } });
  return wrote;
}

function main() {
  var $ = function (i) { return document.getElementById("lv-" + i); };
  var live = LVCFG.LIVE_HOSTS.indexOf(location.hostname) > -1;

  var fit = function () { LVROOT.style.setProperty("--lvw", document.documentElement.clientWidth + "px"); };
  fit(); addEventListener("resize", fit); addEventListener("load", fit);
  // Another GHL widget can leave the page locked.
  var unlock = function () { if (document.body.style.overflow === "hidden") document.body.style.overflow = ""; };
  var wait = 250;
  (function again() { setTimeout(function () { unlock(); fit(); if (killGaps(true) && wait < 4000) { wait *= 2; again(); } }, wait); })();

  if (live && LVCFG.PIXEL_ID) {
    var had = !!window.fbq;
    if (!had) !function(f,b,e,v,n,t,s){n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    // GHL's funnel settings may already have set this pixel up; a second init double counts.
    var st = window.fbq.getState && window.fbq.getState();
    var known = st && st.pixels.some(function (p) { return p.id === LVCFG.PIXEL_ID; });
    if (!known) window.fbq("init", LVCFG.PIXEL_ID);
    if (!had) window.fbq("track", "PageView");
  }

  // textContent only: the name comes from the address bar, so it is never read as HTML.
  var q = new URLSearchParams(location.search);
  var n = (q.get("first_name") || q.get("name") || "").trim().split(/\s+/)[0].slice(0, 30);
  if (n) $("name").textContent = ", " + n;
}

// Writes only before first paint; anything that forces layout waits.
function boot() {
  killGaps(false);
  if (window.requestIdleCallback) requestIdleCallback(main, {timeout: 400});
  else requestAnimationFrame(function () { requestAnimationFrame(main); });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
