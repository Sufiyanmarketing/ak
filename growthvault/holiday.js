/* Holiday theme: string lights + light snowfall over the hero. Safe to delete after the season. */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Lights
  var strip = document.querySelector('[data-lights]');
  if (strip) {
    var colours = ['#c8102e', '#ffcc33', '#00a47c', '#ffffff', '#ff6b6b', '#95bf47'];
    for (var i = 0; i < 34; i++) {
      var b = document.createElement('i');
      b.style.setProperty('--c', colours[i % colours.length]);
      b.style.setProperty('--d', (i % 5) * 0.45 + 's');
      strip.appendChild(b);
    }
  }

  // Snow
  var hero = document.querySelector('.hero');
  if (!hero || reduce) return;
  var c = document.createElement('canvas');
  c.className = 'snow'; c.setAttribute('aria-hidden', 'true');
  hero.insertBefore(c, hero.firstChild);
  var ctx = c.getContext('2d'), flakes = [], w, h, dpr, running = true;

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = hero.clientWidth; h = hero.clientHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function make(y) {
    return { x: Math.random() * w, y: y == null ? Math.random() * h : y, r: Math.random() * 2.2 + .8,
             s: Math.random() * .6 + .3, drift: Math.random() * .6 - .3, o: Math.random() * .5 + .35 };
  }
  size();
  var n = w < 640 ? 40 : 80;
  for (var k = 0; k < n; k++) flakes.push(make());

  function tick() {
    if (!running) return;
    ctx.clearRect(0, 0, w, h);
    for (var j = 0; j < flakes.length; j++) {
      var f = flakes[j];
      f.y += f.s; f.x += f.drift + Math.sin(f.y / 40) * .25;
      if (f.y > h + 5) { flakes[j] = make(-5); continue; }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, 6.283);
      ctx.fillStyle = 'rgba(0, 128, 96,' + (f.o * .35) + ')'; // soft green-tinted flakes read on a light hero
      ctx.fill();
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * .6, 0, 6.283);
      ctx.fillStyle = 'rgba(255,255,255,' + f.o + ')';
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  // Pause when the hero is off screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) {
      var vis = e[0].isIntersecting;
      if (vis && !running) { running = true; tick(); } else if (!vis) running = false;
    }).observe(hero);
  }
  window.addEventListener('resize', size);
  tick();
})();
