#!/usr/bin/env python3
"""Fill template.html with the women's and men's copy, then build both GHL blocks.
    python3 build.py     -> women/index.html, women/ghl-block.html, men/index.html, men/ghl-block.html
Edit words here and layout in template.html; never hand-edit the outputs."""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = 'https://raw.githubusercontent.com/sufiyanmarketing/ak/claude/trusting-hypatia-djeej8/free-call/'
PAGES = {
  'women': dict(
    focus='62%',
    h1='Get fit without giving up the food you love',
    sub='A free 1-1 call to build a plan around home cooking, family life and 20 to 30 minute workouts at home.',
    proof_title="Women we've coached",
    people=[('sukhman-kullar', 'Sukhman', '89 kg to 79 kg'), ('bani-saini', 'Bani', '7.1 kg down'), ('jaideep-banga', 'Jaideep', 'Stronger with bodyweight training')],
    get=[('Your real day', 'Work, kids, sleep and what your family eats.'),
         ('What has not worked', 'Including plans that ignored PCOS, thyroid or life after pregnancy. We work alongside your doctor.'),
         ('Your next steps', 'Simple food and workout steps you can start this week. No obligation to join.')]),
  'men': dict(
    focus='50%',
    h1='Get strong without giving up roti',
    sub='A free 1-1 call to build a plan around long shifts, ghar da khana and 20 to 30 minute workouts. No gym needed to start.',
    proof_title="Men we've coached",
    people=[('gurpreet-singh', 'Gurpreet', '9 to 10 kg down in two months'), ('apramjeet-singh', 'Apramjeet', '7 kg down'), ('prabhdit-singh', 'Prabhdit', '5.3 kg down and stronger')],
    get=[('Your real week', 'Shifts, driving, sleep and what you eat at work and at home.'),
         ('What has not worked', 'Gym plans you had no time for, or weight that came off and came back.'),
         ('Your next steps', 'Simple food and training steps you can start this week. No obligation to join.')]),
}
tpl = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
for who, p in PAGES.items():
    d = os.path.join(HERE, who)
    v = dict(p, who=who)
    v['people'] = ''.join(f'<li><img src="assets/thumb-{s}.webp" alt="{n}, FitCoachJas client"><b>{n}</b><span>{r}</span></li>' for s, n, r in p['people'])
    v['get'] = ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in p['get'])
    out = tpl
    for k, x in v.items(): out = out.replace('{{' + k + '}}', x)
    assert '{{' not in out
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(out)
    json.dump({a: f'{RAW}{who}/assets/{a}' for a in sorted(os.listdir(os.path.join(d, 'assets')))}, open(os.path.join(d, 'images.json'), 'w'), indent=2)
    open(os.path.join(d, 'ghl-above-fold.txt'), 'w').write(f'hero-{who}.webp\n')
    # colours GHL must not override
    open(os.path.join(d, 'ghl-guard.css'), 'w').write('''#lvRoot{background:#fff8ec!important}
#lvRoot .hero h1,#lvRoot .end h2,#lvRoot .btn,#lvRoot .brand{color:#fff!important}
#lvRoot .brand span{color:#f2c14e!important}
#lvRoot .lead,#lvRoot .end p{color:#dfeae0!important}
#lvRoot .end .small{color:#a9c0ae!important}
#lvRoot .fine,#lvRoot .people span,#lvRoot .get span{color:#54685e!important}
''')
    print('==', who, flush=True)
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'lead-page', 'build_ghl.py'), d, '--noindex'], check=True)
