#!/usr/bin/env python3
from pathlib import Path
base=Path(__file__).resolve().parent
html=(base/'index.html').read_text()
for f in ('engine.js','ui.js'):
    script=(base/f).read_text().replace('</script','<\\/script')
    html=html.replace(f'<script src="{f}"></script>',f'<script>\n{script}\n</script>',1)
out=base/'dist'
out.mkdir(exist_ok=True)
(out/'index.html').write_text(html)
