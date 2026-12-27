/* ---------- Fill these in ---------- */
var LVCFG = {
  FORM_ENDPOINT: "",   // GHL: Automation > Workflow > Inbound Webhook URL
  THANK_YOU_URL: "",   // full address of the thank-you page; empty shows a message on this page
  REGISTRATION: "",    // e.g. "Dr. Dhillon is a general dentist." (the clinic must confirm)
  LIVE_HOSTS: ["mountcrest.getyourbestsmile.com"], // the pixel runs only here
  PIXEL_ID: "1040386055089735",
  PIXEL_EVENT: "Lead"
};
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

  var todo = [];
  if (!LVCFG.FORM_ENDPOINT) todo.push("connect the form");
  if (!LVCFG.REGISTRATION) todo.push("add the dentist's registration line");
  if (todo.length && !live) { $("note").hidden = false; $("note").firstElementChild.textContent = "Preview. Before launch: " + todo.join(" and ") + "."; }
  $("reg").textContent = LVCFG.REGISTRATION;

  // GHL can swallow hash links, and smooth scrolling on the root element is not ours to set.
  var calm = matchMedia("(prefers-reduced-motion:reduce)");
  LVROOT.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var t = document.getElementById(a.getAttribute("href").slice(1));
      if (!t) return;
      e.preventDefault(); t.scrollIntoView({behavior: calm.matches ? "auto" : "smooth"});
    });
  });

  /* Implant diagram: critically damped spring that always starts from the current position */
  var x = 1, v = 0, to = 1, raf = 0, last = 0, z = 1;
  function draw() {
    var m = function (i, d) { $(i).setAttribute("transform", "translate(0 " + d + ")"); };
    m("crown", -152 * x); m("l1", -152 * x); m("abut", -62 * x); m("l2", -62 * x);
    $("lab").setAttribute("opacity", Math.max(0, Math.min(1, x * 2.2 - .9)));
    $("pull").value = x * 1000;
    $("tog").textContent = to > .5 ? "Put it together" : "Take it apart";
  }
  function step(now) {
    var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    var w = 2 * Math.PI / .4;
    for (var i = 0; i < 4; i++) { v += (-w * w * (x - to) - 2 * z * w * v) * dt / 4; x += v * dt / 4; }
    if (Math.abs(x - to) < .0008 && Math.abs(v) < .01) { x = to; v = 0; raf = 0; draw(); return; }
    draw(); raf = requestAnimationFrame(step);
  }
  function go(t, vel, damp) { to = t; v = vel || v; z = damp || 1; if (calm.matches) { x = t; v = 0; draw(); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } draw(); }
  function hold() { cancelAnimationFrame(raf); raf = 0; v = 0; }
  $("tog").addEventListener("click", function () { go(to > .5 ? 0 : 1); });
  $("pull").addEventListener("input", function (e) { hold(); x = e.target.value / 1000; to = x > .5 ? 1 : 0; draw(); });
  var svg = $("tooth"), cr = $("crown"), g = null; cr.style.cursor = "grab";
  cr.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse") return; hold(); cr.setPointerCapture(e.pointerId); g = {y: e.clientY, x: x, k: 152 * svg.clientWidth / 720, h: []}; e.preventDefault(); });
  cr.addEventListener("pointermove", function (e) { if (!g) return; var n = g.x - (e.clientY - g.y) / g.k; var o = n < 0 ? n : n > 1 ? n - 1 : 0; if (o) n = (n < 0 ? 0 : 1) + o * .55 / (1 + .55 * Math.abs(o)); x = n; g.h.push([performance.now(), n]); if (g.h.length > 5) g.h.shift(); draw(); });
  function drop() { if (!g) return; var a = g.h[0], b = g.h[g.h.length - 1]; var s = a && b[0] > a[0] && performance.now() - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0; g = null; go(x + s * .099 > .5 ? 1 : 0, s, Math.abs(s) > .8 ? .8 : 1); }
  cr.addEventListener("pointerup", drop); cr.addEventListener("pointercancel", drop);
  draw();

  /* Three option drawings */
  var T = function (q, c) { return '<path d="M' + q + ' 74c-5-18-7-40-2-50 5-9 14-8 19-3 5-5 14-6 19 3 5 10 3 32-2 50-9 5-25 5-34 0z" fill="' + (c || "#fffaf4") + '" stroke="#dcc5b6" stroke-width="2"/>'; };
  var P = function (q) { return '<path d="M' + (q - 7) + ' 82h14l-2 42q-5 12-10 0z" fill="#8b9097"/><path d="M' + (q - 8) + ' 95l16-3M' + (q - 7) + ' 107l14-3" stroke="#5f646b" stroke-width="2.5"/>'; };
  var row = function (made, posts, base) { return '<svg viewBox="0 0 280 140" aria-hidden="true"><rect y="86" width="280" height="54" rx="14" fill="#f0d3b7"/><path d="M0 84q0-16 14-16h252q14 0 14 16v14H0z" fill="#ea8d80"/>' + posts.map(P).join("") + (base ? '<rect x="4" y="58" width="272" height="20" rx="9" fill="#d9705f"/>' : "") + [6, 52, 98, 144, 190, 236].map(function (q, i) { return T(q, made.indexOf(i) > -1 ? "#f9a192" : ""); }).join("") + "</svg>"; };
  var art = {one: row([2], [117]), some: row([1, 2, 3], [71, 163]), all: row([0, 1, 2, 3, 4, 5], [40, 98, 182, 240], 1)};
  LVROOT.querySelectorAll("[data-row]").forEach(function (e) { e.innerHTML = art[e.getAttribute("data-row")]; });
  LVROOT.querySelectorAll("[data-pick]").forEach(function (a) { a.addEventListener("click", function () { document.getElementById(a.getAttribute("data-pick")).click(); }); });

  /* Form */
  var F = $("book"), val = function (i) { return $(i).value.trim(); };
  var rules = {
    need: function () { return F.querySelector('input[name="need"]:checked') ? "" : "Choose the closest answer."; },
    name: function () { return val("name").length > 1 ? "" : "Enter your name."; },
    phone: function () { return val("phone").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length === 10 ? "" : "Enter a 10-digit phone number."; },
    email: function () { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("email")) ? "" : "Enter an email like name@example.com."; },
    consent: function () { return $("consent").checked ? "" : "Tick this so the clinic can contact you."; }
  };
  function check(k) { var m = rules[k](); $("e-" + k).textContent = m; if ($(k)) $(k).setAttribute("aria-invalid", !!m); return !m; }
  ["name", "phone", "email"].forEach(function (k) { $(k).addEventListener("blur", function () { if ($(k).value) check(k); }); $(k).addEventListener("input", function () { if ($("e-" + k).textContent) check(k); }); });
  F.addEventListener("change", function (e) { if (e.target.name === "need") check("need"); if (e.target.id === "lv-consent") check("consent"); });

  var q = new URLSearchParams(location.search), src = {};
  "utm_source utm_medium utm_campaign utm_term utm_content fbclid gclid ad_id adset_id campaign_id".split(" ").forEach(function (k) { if (q.get(k)) src[k] = q.get(k).slice(0, 200); });

  function send(json) {
    return fetch(LVCFG.FORM_ENDPOINT, {method: "POST", keepalive: true, headers: {"Content-Type": "application/json"}, body: json})
      .then(function (r) { if (!r.ok) throw new Error("refused"); }, function () {
        // No preflight for text/plain. The reply is unreadable, so a sent request counts as delivered.
        return fetch(LVCFG.FORM_ENDPOINT, {method: "POST", keepalive: true, mode: "no-cors", headers: {"Content-Type": "text/plain;charset=UTF-8"}, body: json});
      });
  }
  function thanks() {
    F.reset(); F.innerHTML = '<h2 tabindex="-1">Request received</h2><p>The clinic will call you to choose a time. If you would rather call now, the number is <a href="tel:+19053888888">(905) 388-8888</a>.</p>'; F.firstChild.focus();
  }
  var busy = false;
  F.addEventListener("submit", function (e) {
    e.preventDefault(); e.stopPropagation(); if (busy) return;
    Object.keys(rules).forEach(function (k) { $("e-" + k).textContent = ""; });
    var order = ["need", "name", "phone", "email", "consent"];
    for (var i = 0; i < order.length; i++) if (!check(order[i])) { $(order[i] === "need" ? "n1" : order[i]).focus(); return; }
    if ($("company").value) { thanks(); return; }
    if (!LVCFG.FORM_ENDPOINT) { $("msg").textContent = "This preview isn't connected yet, so nothing was sent. Call (905) 388-8888 to book."; return; }
    busy = true; $("send").textContent = "Sending…"; $("msg").textContent = "";
    var name = val("name"), parts = name.split(/\s+/);
    var data = {name: name, full_name: name, first_name: parts[0], last_name: parts.slice(1).join(" "), phone: val("phone"), email: val("email"),
      need: F.querySelector('input[name="need"]:checked').value, company: "", company_name: "", consent: true, consent_at: new Date().toISOString(), page: location.origin + location.pathname};
    for (var k in src) data[k] = src[k];
    send(JSON.stringify(data)).then(function () {
      // Nothing about the person or their answers goes to the pixel.
      var tracked = live && window.fbq;
      if (tracked) window.fbq("trackSingle", LVCFG.PIXEL_ID, LVCFG.PIXEL_EVENT, {}, {eventID: "lv" + Date.now() + Math.random().toString(36).slice(2)});
      if (!LVCFG.THANK_YOU_URL) return thanks();
      setTimeout(function () {
        try {
          var u = new URL(LVCFG.THANK_YOU_URL, location.href); u.searchParams.set("first_name", parts[0]);
          location.replace(u.href);
        } catch (err) { thanks(); }
      }, tracked ? 350 : 0);
    }).catch(function () { $("msg").textContent = "That didn't go through. Your answers are still here. Try again, or call (905) 388-8888."; busy = false; $("send").textContent = "Request my consultation"; });
  });

  if ("IntersectionObserver" in window) new IntersectionObserver(function (r) { $("bar").classList.toggle("off", r[0].isIntersecting); }).observe(F);
}

// Writes only before first paint; anything that forces layout waits.
function boot() {
  killGaps(false);
  if (window.requestIdleCallback) requestIdleCallback(main, {timeout: 400});
  else requestAnimationFrame(function () { requestAnimationFrame(main); });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
