"""Build index.html and thank-you.html from their .src.html files with all
images embedded (base64), so every image shows even if a page is uploaded
on its own. Videos stay as files in assets/video/.  Run: python3 build.py"""
import base64, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
mime = {'webp': 'image/webp', 'jpg': 'image/jpeg', 'png': 'image/png'}
imgs = {'assets/img/' + f: f"data:{mime[f.rsplit('.',1)[1]]};base64," + base64.b64encode(open('assets/img/' + f, 'rb').read()).decode()
        for f in sorted(os.listdir('assets/img'))}
for page in ('index', 'thank-you'):
    html = open(page + '.src.html', encoding='utf-8').read()
    for p, u in imgs.items():
        html = re.sub(r'(?<=["(])' + re.escape(p) + r'(?=[")])', u, html)
    open(page + '.html', 'w', encoding='utf-8').write(html)
    left = re.findall(r'assets/img/[^"\s)]+', html)
    print(f'{page}.html written: {len(html)//1024} KB; unresolved image refs: {left}')
