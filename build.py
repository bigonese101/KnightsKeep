# Joins the source files into one playable index.html
import base64, pathlib
root = pathlib.Path(__file__).parent
face = lambda fam, w, f: '@font-face{font-family:"%s";font-weight:%s;src:url(data:font/woff2;base64,%s) format("woff2")}' % (fam, w, base64.b64encode((root / 'fonts' / f).read_bytes()).decode())
fonts = '\n'.join([face('Grenze Gotisch', 700, 'grenze-gotisch-latin-700-normal.woff2')] + [face('Alegreya Sans', w, f'alegreya-sans-latin-{w}-normal.woff2') for w in (500, 700, 800)])
html = (root / 'src/index.template.html').read_text()
for tag, text in (('/*FONTS*/', fonts), ('/*SIM*/', (root / 'src/sim.js').read_text()), ('/*ART*/', (root / 'src/art.js').read_text()), ('/*SAVES*/', (root / 'src/saves.js').read_text()), ('/*GAME*/', (root / 'src/game.js').read_text())):
    html = html.replace(tag, text)
(root / 'index.html').write_text(html)
print(len(html))
