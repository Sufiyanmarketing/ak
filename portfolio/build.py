"""Build index.html from index.src.html with all images embedded (base64),
so the page shows every image even if index.html is uploaded on its own.
Videos and the CV stay as files in assets/.  Run: python3 build.py"""
import base64, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
html = open('index.src.html', encoding='utf-8').read()
mime = {'webp': 'image/webp', 'jpg': 'image/jpeg', 'png': 'image/png'}
def uri(p):
    return f"data:{mime[p.rsplit('.',1)[1]]};base64," + base64.b64encode(open(p, 'rb').read()).decode()
imgs = {'assets/img/' + f: uri('assets/img/' + f) for f in sorted(os.listdir('assets/img'))}
# static references
for p, u in imgs.items():
    html = re.sub(r'(?<=["(])' + re.escape(p) + r'(?=[")])', u, html)
# dynamic dashboard paths built in JS -> lookup table
dash = {k: v for k, v in imgs.items() if '/dash-' in k}
html = html.replace('<script>\ndocument.body', '<script>\nconst IMG=' + str(dash).replace("'", '"') + ';\ndocument.body', 1)
html = html.replace('src="assets/img/dash-${d.id}-sm.webp"', 'src="${IMG[`assets/img/dash-${d.id}-sm.webp`]}"')
html = html.replace('src:`assets/img/dash-${d.id}.webp`', 'src:IMG[`assets/img/dash-${d.id}.webp`]')
open('index.html', 'w', encoding='utf-8').write(html)
left = [m for m in re.findall(r'assets/img/[^"\s)`\]]+', html) if '${' not in m and m not in dash]
print(f'index.html written: {len(html)//1024} KB; unresolved image refs: {left}')
