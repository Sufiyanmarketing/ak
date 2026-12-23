// Renders 1080x1350 feed ads in the "phone UI over a moody photo" style.
//   node make-ads.js            -> every ad in ads.json into out/
//   node make-ads.js 02         -> only ads whose file name contains "02"
// Photos: put them in photos/ with the names used in ads.json. A missing photo falls back to a dark gradient,
// so you can check the words before you have the picture.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const BRAND = 'FitCoachJas';
const C = { gold: '#f5c451', coral: '#ff6b4a', ink: '#14201f', teal: '#0a2b2c' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dir = __dirname;

function photoUrl(p) {
  const f = p && path.join(dir, p);
  if (!f || !fs.existsSync(f)) return null;
  const ext = path.extname(f).slice(1).replace('jpg', 'jpeg');
  return `data:image/${ext};base64,` + fs.readFileSync(f).toString('base64');
}

const searchIcon = `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#5f6368" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>`;

function topBlock(ad) {
  if (ad.type === 'search') return `
    <div class="clock">${esc(ad.time)}</div>
    <div class="search">
      <div class="q">${searchIcon}<span>${esc(ad.query)}</span><i class="caret"></i></div>
      ${ad.suggestions.map(([a, b]) => `<div class="s">${searchIcon.replace(/34/g, '28')}<span>${esc(a)}<b>${esc(b)}</b></span></div>`).join('')}
    </div>`;
  if (ad.type === 'chat') return `
    <div class="chat">
      <div class="who"><div class="av">${esc([...ad.contact][0])}</div><div><b>${esc(ad.contact)}</b><small>online</small></div></div>
      ${ad.messages.map(([side, t, time]) => `<div class="msg ${side}"><span>${esc(t)}</span><small>${esc(time)}</small></div>`).join('')}
      ${ad.caption ? `<p class="cap">${esc(ad.caption)}</p>` : ''}
    </div>`;
  if (ad.type === 'photo') return `<div class="ptop">${esc(ad.topLine)}</div>`;
  if (ad.type === 'notes') return `
    <div class="note">
      <div class="nbar"><span>‹ Notes</span><span>Done</span></div>
      <h3>${esc(ad.noteTitle)}</h3>
      ${ad.items.map(([t, done]) => `<div class="it ${done ? 'x' : 'ok'}"><i></i><span>${esc(t)}</span></div>`).join('')}
    </div>`;
  return '';
}

// the two free lead magnets, shown as gold chips on every ad (replaces the description text)
function giftChips() {
  return `<div class="gifts">
    <div class="gchip"><b>FREE</b><span>Ghar Baithe 7-Day Fat Loss Workout Plan</span></div>
    <div class="gchip"><b>FREE</b><span>Home workouts, desi food &amp; busy-day tools</span></div>
  </div>`;
}

function html(ad) {
  const bg = photoUrl(ad.photo);
  const head = ad.type === 'photo'
    ? `<h1><span class="w">${esc(ad.line1)}</span><br><mark>${esc(ad.highlight)}</mark></h1>`
    : ad.highlight
    ? (ad.inline
        ? `<h1><span class="w">${esc(ad.line1)}</span> <mark>${esc(ad.highlight)}</mark></h1>`
        : `<h1><span class="w">${esc(ad.line1)}</span><br><mark>${esc(ad.highlight)}</mark></h1>`)
    : `<h1><span class="w">${esc(ad.line1)}</span><br><mark>${esc(ad.line2)}</mark></h1>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}
  html,body{width:1080px;height:1350px;overflow:hidden;background:#0b0f0f;font-family:Inter,"Inter Display",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
  .ad{position:relative;width:1080px;height:1350px;overflow:hidden;color:#fff}
  .bg{position:absolute;inset:0;background:${bg ? `url('${bg}') center/cover` : `radial-gradient(900px 700px at 70% 45%,#2b3a3a,#0b0f0f)`};filter:saturate(.9);transform:translateY(${ad.photoShift || 0}px);${ad.photoShift ? "-webkit-mask-image:linear-gradient(transparent,#000 260px);mask-image:linear-gradient(transparent,#000 260px)" : ""}}
  .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.15) 30%,rgba(0,0,0,.25) 50%,rgba(0,0,0,.88) 72%,rgba(0,0,0,.96) 100%)}
  .top{position:absolute;left:56px;right:56px;top:48px}
  .clock{text-align:right;font:800 30px/1 "Inter Display",Inter;letter-spacing:.06em;color:${C.gold};margin:0 8px 26px}
  .search{background:#fff;border-radius:34px;box-shadow:0 20px 60px rgba(0,0,0,.45);overflow:hidden;color:#202124}
  .q{display:flex;align-items:center;gap:22px;padding:30px 36px;font-size:34px;border-bottom:1.5px solid #e3e3e3}
  .caret{display:inline-block;width:3px;height:40px;background:#1a73e8;margin-left:-18px}
  .s{display:flex;align-items:center;gap:22px;padding:17px 36px;font-size:30px;color:#3c4043}
  .s:last-child{padding-bottom:28px}.s b{color:#202124;font-weight:700}
  .chat{display:flex;flex-direction:column;gap:20px}
  .who{display:flex;align-items:center;gap:20px;margin-bottom:4px}
  .av{width:76px;height:76px;border-radius:50%;background:${C.gold};color:${C.ink};display:grid;place-items:center;font:800 36px/1 Inter}
  .who b{display:block;font-size:34px}.who small{font-size:24px;color:#d9d9d9}
  .msg{max-width:88%;background:#fff;color:#111;border-radius:30px;padding:24px 30px 14px;font-size:33px;line-height:1.25}
  .msg small{display:block;text-align:right;font-size:21px;color:#6b6b6b;margin-top:6px}
  .msg.out{align-self:flex-end;background:#dcfcd0}
  .cap{align-self:flex-end;color:${C.gold};font-weight:700;font-size:25px;margin-top:-4px}
  .note{background:#fffdf4;color:#1c1c1e;border-radius:34px;padding:26px 40px 34px;box-shadow:0 20px 60px rgba(0,0,0,.45);max-width:820px}
  .nbar{display:flex;justify-content:space-between;color:#d79c00;font-size:26px;font-weight:600;margin-bottom:18px}
  .note h3{font:800 42px/1.15 "Inter Display",Inter;margin-bottom:14px}
  .it{display:flex;align-items:center;gap:20px;font-size:32px;padding:11px 0}
  .it i{flex:none;width:38px;height:38px;border-radius:50%;border:3px solid #c7c7cc;position:relative}
  .it.x span{text-decoration:line-through;text-decoration-thickness:3px;color:#8e8e93}
  .it.x i{background:#c7c7cc;border-color:#c7c7cc}
  .it.x i::after{content:"";position:absolute;left:11px;top:5px;width:9px;height:17px;border:solid #fff;border-width:0 4px 4px 0;transform:rotate(45deg)}
  .it.ok{font-weight:700}.it.ok i{border-color:${C.coral}}
  .it.ok span{background:linear-gradient(transparent 58%,#ffe08a 58%)}
  .bottom{position:absolute;left:64px;right:64px;bottom:64px}
  h1{font:900 96px/1.06 "Inter Display",Inter;letter-spacing:-.035em;margin-bottom:26px}
  h1 .w{color:#fff}
  h1 mark{background:${C.gold};color:${C.ink};padding:0 14px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
  .gifts{display:flex;flex-direction:column;align-items:flex-start;gap:14px;margin-bottom:38px}
  .gchip{display:inline-flex;align-items:center;gap:16px;background:#ffd86b;color:#14201f;border-radius:999px;padding:12px 30px 12px 12px;font:800 34px/1.15 Inter;box-shadow:0 10px 30px rgba(0,0,0,.35)}
  .gchip b{background:#14201f;color:#ffd86b;border-radius:999px;padding:9px 18px;font:900 24px/1 Inter;letter-spacing:.08em;flex:none}
  .row{display:flex;align-items:center;justify-content:space-between;gap:24px}
  .cta{display:inline-flex;align-items:center;gap:18px;background:${C.coral};color:#fff;font:700 34px/1 Inter;padding:28px 40px;border-radius:999px}
  .brand{font:800 30px/1 "Inter Display",Inter;letter-spacing:-.01em}
  .ptop{font:900 92px/1.04 "Inter Display",Inter;letter-spacing:-.03em;text-align:center;color:#fff;text-shadow:0 4px 24px rgba(0,0,0,.6);margin-top:8px}
  .brand span{color:${C.gold}}
  </style></head><body><div class="ad">
    <div class="bg"></div><div class="shade"></div>
    <div class="top">${topBlock(ad)}</div>
    <div class="bottom">${head}${giftChips()}
      <div class="row"><span class="cta">${esc(ad.cta)} <span>→</span></span><span class="brand">FitCoach<span>Jas</span></span></div>
    </div>
  </div></body></html>`;
}

(async () => {
  const only = process.argv[2];
  const ads = JSON.parse(fs.readFileSync(path.join(dir, 'ads.json'), 'utf8')).filter(a => !only || a.file.includes(only));
  fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const ad of ads) {
    await p.setContent(html(ad)); await p.evaluate(() => document.fonts.ready);
    // auto-fit: shrink the headline until each part sits on one line (max 104px, min 64px)
    await p.evaluate((inline) => {
      const h = document.querySelector('h1'), parts = [...h.querySelectorAll('.w, mark')];
      const lines = () => inline ? Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)) : Math.max(...parts.map(x => x.getClientRects().length));
      for (let px = 104; px >= 64; px -= 2) { h.style.fontSize = px + 'px'; if (lines() <= (inline ? 2 : 1)) break; }
    }, !!ad.inline);
    const out = path.join(dir, 'out', ad.file + '.png');
    await p.screenshot({ path: out });
    console.log((photoUrl(ad.photo) ? '' : '(no photo yet: gradient) ') + out);
  }
  await b.close();
})();
