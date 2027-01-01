"""Builds the sample twice: for the branch preview (font by link) and as one file (font inside)."""
import base64, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'sample/namoona.html').read_text()
src = src.replace('/*AVATARS*/', (root / 'design-system/avatars.js').read_text())
face = "@font-face{font-family:'Bricolage Grotesque';font-weight:200 800;font-display:swap;src:url(%s) format('woff2')}"
out = root / 'public/namoona/index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(src.replace('/*FONT*/', face % '/fonts/bricolage-grotesque-variable.woff2'))
font = base64.b64encode((root / 'public/fonts/bricolage-grotesque-variable.woff2').read_bytes()).decode()
pathlib.Path(sys.argv[1]).write_text(src.replace('/*FONT*/', face % f'data:font/woff2;base64,{font}'))
