"""Build index.html from index.src.html with all images embedded (base64),
so every image shows even if index.html is uploaded on its own.
Videos stay as files in assets/video/.  Run: python3 build.py"""
import base64, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
html = open('index.src.html', encoding='utf-8').read()
mime = {'webp': 'image/webp', 'jpg': 'image/jpeg', 'png': 'image/png'}
for f in sorted(os.listdir('assets/img')):
    p = 'assets/img/' + f
    u = f"data:{mime[f.rsplit('.',1)[1]]};base64," + base64.b64encode(open(p, 'rb').read()).decode()
    html = re.sub(r'(?<=["(])' + re.escape(p) + r'(?=[")])', u, html)
open('index.html', 'w', encoding='utf-8').write(html)
left = re.findall(r'assets/img/[^"\s)]+', html)
print(f'index.html written: {len(html)//1024} KB; unresolved image refs: {left}')
