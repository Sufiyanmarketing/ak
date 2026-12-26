#!/usr/bin/env python3
"""Fill template.html with the women's and men's copy, then build both GHL blocks.
    python3 build.py     -> women/index.html, women/ghl-block.html, men/index.html, men/ghl-block.html
Edit words here and layout in template.html; never hand-edit the outputs."""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = 'https://raw.githubusercontent.com/sufiyanmarketing/ak/claude/trusting-hypatia-djeej8/free-call/'
# ads: number in the ad link (?a=1) -> headline line 1, line 2 (gold), photo. Ad 1 is also the default.
PAGES = {
  'women': dict(
    ads={'1': ['Eating less', 'is not a PCOS plan.', 'women-salad.webp'],
         '2': ['Keep your food.', 'Follow a real plan.', 'hero-women.webp'],
         '3': ['Detox drinks', 'won\u2019t fix digestion.', 'hero-women.webp'],
         '4': ['Sabke gifts ready.', 'Apne liye kya?', 'hero-women.webp']},
    people=[('sukhman-kullar', '89 to 79 kg', 'Sukhman'), ('bani-saini', '7.1 kg down', 'Bani'), ('jaideep-banga', 'Stronger', 'Jaideep, at home')]),
  'men': dict(
    ads={'1': ['Hard work', 'needs direction.', 'hero-men.webp'],
         '2': ['Normal food.', 'Real plan.', 'hero-men.webp'],
         '3': ['Detox drinks', 'won\u2019t fix digestion.', 'hero-men.webp'],
         '4': ['Flight date fixed.', 'Start date?', 'men-suitcase.webp']},
    people=[('gurpreet-singh', '9 to 10 kg down', 'Gurpreet, two months'), ('apramjeet-singh', '7 kg down', 'Apramjeet'), ('prabhdit-singh', '5.3 kg down', 'Prabhdit, stronger too')]),
}
tpl = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
for who, p in PAGES.items():
    d = os.path.join(HERE, who)
    v = dict(who=who, l1=p['ads']['1'][0], l2=p['ads']['1'][1], first=p['ads']['1'][2], ads=json.dumps(p['ads'], ensure_ascii=False))
    v['people'] = ''.join(f'<li><img src="assets/thumb-{s}.webp" alt="{n.split(",")[0]}, FitCoachJas client"><b>{r}</b><span>{n}</span></li>' for s, r, n in p['people'])
    out = tpl
    for k, x in v.items(): out = out.replace('{{' + k + '}}', x)
    assert '{{' not in out
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(out)
    json.dump({a: f'{RAW}{who}/assets/{a}' for a in sorted(os.listdir(os.path.join(d, 'assets')))}, open(os.path.join(d, 'images.json'), 'w'), indent=2)
    open(os.path.join(d, 'ghl-above-fold.txt'), 'w').write(p['ads']['1'][2] + '\n')
    # colours GHL must not override
    open(os.path.join(d, 'ghl-guard.css'), 'w').write('''#lvRoot{background:#0b1211!important}
#lvRoot .hero h1,#lvRoot .offer,#lvRoot .brand{color:#fff!important}
#lvRoot .brand span,#lvRoot .people b{color:#f5c451!important}
#lvRoot .hero h1 mark,#lvRoot .btn,#lvRoot .done,#lvRoot .done p{color:#14201f!important}
#lvRoot .offer s{color:#c4cecb!important}
#lvRoot .people span{color:#dfe6e3!important}
#lvRoot .fine{color:#5b6664!important}
#lvRoot .small{color:#a3b0ac!important}
''')
    print('==', who, flush=True)
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'lead-page', 'build_ghl.py'), d, '--noindex'], check=True)
