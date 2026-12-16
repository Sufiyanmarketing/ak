/* Growth Vault — free audit landing page
 * ------------------------------------------------------------------
 * CONFIG: fill these in before launch.
 *   WEBHOOK_URL  – where form leads are POSTed as JSON (GoHighLevel inbound
 *                  webhook, Zapier, Make, etc.). Leave empty to skip.
 *   CALENDAR_URL – booking widget shown to qualified leads (GHL calendar,
 *                  Calendly, Cal.com). Name/email are appended as query params.
 *   FALLBACK_URL – optional page for non-qualified leads (e.g. checklist).
 *   SLOTS_LEFT   – number shown in "X audit slots left this week". Keep honest.
 * The VSL URL lives on the .vsl element's data-video attribute in index.html.
 */
var CONFIG = {
  WEBHOOK_URL: '',
  CALENDAR_URL: '',
  FALLBACK_URL: '',
  SLOTS_LEFT: null,
  MIN_QUALIFIED: ['10-30k', '30-100k', '100k+']
};

(function () {
  document.documentElement.classList.add('js');
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = new Date().getFullYear();

  // Slots counter
  var slots = document.querySelector('[data-slots]');
  if (slots && CONFIG.SLOTS_LEFT != null) slots.textContent = 'Only ' + CONFIG.SLOTS_LEFT + ' audit slots left this week';

  // Nav shadow + sticky mobile CTA (hidden over hero and booking section)
  var header = document.querySelector('[data-header]');
  var sticky = document.querySelector('[data-sticky]');
  var hero = document.querySelector('.hero');
  var book = document.getElementById('book');
  function onScroll() {
    var sy = window.scrollY;
    header.classList.toggle('is-scrolled', sy > 10);
    if (sticky) {
      var b = book.getBoundingClientRect();
      var overBook = b.top < window.innerHeight && b.bottom > 0;
      sticky.classList.toggle('is-visible', sy > hero.offsetHeight * 0.85 && !overBook);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Reveal on scroll
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // Count-up stats
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var counters = document.querySelectorAll('[data-count]');
  if (!reduce && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        co.unobserve(e.target);
        var el = e.target, to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
        var pre = el.dataset.prefix || '', suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1400;
        (function tick(now) {
          var p = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - p, 4);
          el.textContent = pre + (to * eased).toFixed(dec) + suf;
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (c) { co.observe(c); });
  }

  // ---------- VSL ----------
  var vsl = document.querySelector('[data-vsl]');
  function embedFor(url) {
    var m;
    if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/)))
      return '<iframe src="https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="Growth Vault video"></iframe>';
    if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)))
      return '<iframe src="https://player.vimeo.com/video/' + m[1] + '?autoplay=1&title=0&byline=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Growth Vault video"></iframe>';
    if ((m = url.match(/wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/(\w+)/)))
      return '<iframe src="https://fast.wistia.net/embed/iframe/' + m[1] + '?autoPlay=true" allow="autoplay; fullscreen" allowfullscreen title="Growth Vault video"></iframe>';
    if (/\.(mp4|webm|m3u8)(\?|$)/i.test(url))
      return '<video src="' + url + '" controls autoplay playsinline></video>';
    return null;
  }
  if (vsl) {
    vsl.querySelector('.vsl__poster').addEventListener('click', function () {
      var html = embedFor(vsl.dataset.video || '');
      vsl.innerHTML = html || '<div class="vsl__empty"><p>Video coming soon.<br><a href="#book" style="color:#b08d57">Book your free audit →</a></p></div>';
      track('vsl_play');
    });
  }

  // ---------- Two-step booking form ----------
  var form = document.querySelector('[data-form]');
  var err = form.querySelector('[data-error]');
  function show(step) {
    form.querySelectorAll('.form__step').forEach(function (s) { s.classList.toggle('is-active', s.dataset.step === step); });
    err.textContent = '';
  }
  function validate(stepEl) {
    var ok = true, first = null;
    stepEl.querySelectorAll('input[required]').forEach(function (inp) {
      var bad;
      if (inp.type === 'radio') bad = !stepEl.querySelector('input[name="' + inp.name + '"]:checked');
      else if (inp.name === 'store') bad = !/\w+\.\w{2,}/.test(inp.value.trim());
      else bad = !inp.checkValidity() || !inp.value.trim();
      if (inp.type !== 'radio') inp.classList.toggle('is-invalid', bad);
      if (bad) { ok = false; first = first || inp; }
    });
    if (!ok) {
      err.textContent = 'Please fill in the highlighted fields.';
      if (first && first.type !== 'radio') first.focus();
    }
    return ok;
  }
  form.querySelector('[data-next]').addEventListener('click', function () {
    if (validate(form.querySelector('[data-step="1"]'))) { show('2'); track('form_step1'); form.querySelector('input[name="name"]').focus(); }
  });
  form.querySelector('[data-back]').addEventListener('click', function () { show('1'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(form.querySelector('[data-step="2"]'))) return;
    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = v; });
    data.source = 'growthvault-audit-lp';
    data.page = location.href;
    var q = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid'].forEach(function (k) { if (q.get(k)) data[k] = q.get(k); });

    if (CONFIG.WEBHOOK_URL) {
      fetch(CONFIG.WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), keepalive: true })
        .catch(function () {});
    }
    var qualified = CONFIG.MIN_QUALIFIED.indexOf(data.revenue) !== -1;
    track(qualified ? 'lead_qualified' : 'lead_unqualified', data);

    if (qualified) {
      show('done');
      var cal = form.querySelector('[data-calendar]');
      if (CONFIG.CALENDAR_URL) {
        var u = new URL(CONFIG.CALENDAR_URL);
        u.searchParams.set('name', data.name); u.searchParams.set('first_name', data.name); u.searchParams.set('email', data.email);
        cal.innerHTML = '<iframe src="' + u.toString() + '" title="Book your audit"></iframe>';
      } else {
        cal.innerHTML = '<p class="muted">Thanks, ' + escapeHtml(data.name) + '! We\'ll email you within one business day to schedule your audit.</p>';
      }
    } else if (CONFIG.FALLBACK_URL) {
      location.href = CONFIG.FALLBACK_URL;
    } else {
      show('nurture');
    }
  });

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  // Analytics hook: works with Meta Pixel / GA4 / GTM if present
  function track(name, data) {
    try {
      if (window.dataLayer) window.dataLayer.push({ event: name });
      if (window.fbq && name === 'lead_qualified') window.fbq('track', 'Lead');
      if (window.gtag) window.gtag('event', name);
    } catch (e) {}
  }
})();


/* Case-study carousel: prev/next buttons and arrow keys */
(function () {
  var track = document.querySelector('[data-cases]');
  if (!track) return;
  function step(dir) {
    var card = track.querySelector('.case');
    var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 20;
    track.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  document.querySelector('[data-prev]').addEventListener('click', function () { step(-1); });
  document.querySelector('[data-next]').addEventListener('click', function () { step(1); });
  track.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });
})();
