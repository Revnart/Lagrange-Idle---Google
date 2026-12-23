# Inlines everything into one offline HTML file: dist/index.html
import base64,pathlib
R=pathlib.Path(__file__).resolve().parent.parent; S=R/'src'
faces=''
for fam,file,weights in (('Plex','ibm-plex-sans',(400,600)),('PlexCond','ibm-plex-sans-condensed',(600,)),('PlexMono','ibm-plex-mono',(400,600))):
    for sub,rng in (('latin','U+0000-00FF,U+2000-206F,U+2212'),('latin-ext','U+0100-02FF,U+1E00-1EFF')):
        for w in weights:
            b=base64.b64encode((S/f'fonts/{file}-{sub}-{w}-normal.woff2').read_bytes()).decode()
            faces+=f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b}) format('woff2');unicode-range:{rng}}}"
# Orbitron ships a latin subset only; other letters fall back to PlexMono
faces+=f"@font-face{{font-family:'Orbitron';font-weight:600;font-display:swap;src:url(data:font/woff2;base64,{base64.b64encode((S/'fonts/orbitron-latin-600-normal.woff2').read_bytes()).decode()}) format('woff2')}}"
# Illustrations: src/img/<name>.(svg|png|webp|jpg) -> CSS class .art-<name>; others show placeholder.svg
MIME={'.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'}
art=''
for f in sorted((p for p in (S/'img').iterdir() if p.suffix in MIME), key=lambda p:(p.stem!='placeholder',p.name)):
    sel='.pic' if f.stem=='placeholder' else f'.pic.art-{f.stem}'
    art+=f"{sel}{{background-image:url(data:{MIME[f.suffix]};base64,{base64.b64encode(f.read_bytes()).decode()})}}"
js='\n'.join((S/f).read_text() for f in ('config.js','data.js','content.js','engine.js','guide.js','cloud.js','flight.js','ui.js'))
assert '</script' not in js
icon=f"data:image/png;base64,{base64.b64encode((R/'android/res/mipmap-xxxhdpi/ic_launcher.png').read_bytes()).decode()}"
h=(S/'index.html').read_text().replace('/*ICON*/',icon).replace('/*CSS*/',faces+(S/'style.css').read_text()+art).replace('/*JS*/',js)
(R/'dist').mkdir(exist_ok=True); (R/'dist/index.html').write_text(h); print(len(h),'bytes')
