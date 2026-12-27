/* ---------- Fill these in ---------- */
var LVCFG = {
  FORM_ENDPOINT: "https://services.leadconnectorhq.com/hooks/aToC3gOsJWUeNc2heTpJ/webhook-trigger/558fb05a-aec4-43f4-aab6-72f00fee20e8",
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

  $("reg").textContent = LVCFG.REGISTRATION;

  // GHL can swallow hash links.
  var calm = matchMedia("(prefers-reduced-motion:reduce)");
  LVROOT.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var t = document.getElementById(a.getAttribute("href").slice(1));
      if (!t) return;
      e.preventDefault(); t.scrollIntoView({behavior: calm.matches ? "auto" : "smooth"});
    });
  });
  /* Form */
  var F = $("book"), val = function (i) { return $(i).value.trim(); };
  var rules = {
    name: function () { return val("name").length > 1 ? "" : "Enter your name."; },
    phone: function () { return val("phone").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length === 10 ? "" : "Enter a 10-digit phone number."; }
  };
  function check(k) { var m = rules[k](); $("e-" + k).textContent = m; if ($(k)) $(k).setAttribute("aria-invalid", !!m); return !m; }
  ["name", "phone"].forEach(function (k) { $(k).addEventListener("blur", function () { if ($(k).value) check(k); }); $(k).addEventListener("input", function () { if ($("e-" + k).textContent) check(k); }); });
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
    var order = ["name", "phone"];
    for (var i = 0; i < order.length; i++) if (!check(order[i])) { $(order[i]).focus(); return; }
    if ($("web").value) { thanks(); return; }
    if (!LVCFG.FORM_ENDPOINT) { $("msg").textContent = "This preview isn't connected yet, so nothing was sent. Call (905) 388-8888 to book."; return; }
    busy = true; $("send").textContent = "Sending…"; $("msg").textContent = "";
    var name = val("name"), parts = name.split(/\s+/);
    var data = {name: name, full_name: name, first_name: parts[0], last_name: parts.slice(1).join(" "), phone: val("phone"),
      company: "", company_name: "", source: F.dataset.source, interest: F.dataset.interest, submitted_at: new Date().toISOString(), page: location.origin + location.pathname};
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
    }).catch(function () { $("msg").textContent = "That didn't go through. Your answers are still here. Try again, or call (905) 388-8888."; busy = false; $("send").textContent = "Book my consultation \u2192"; });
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
