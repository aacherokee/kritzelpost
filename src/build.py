# Baut index.html im Hauptordner: alles in einer Datei, mit Schriften, PeerJS und QR-Code (beide MIT-Lizenz).
import re
from pathlib import Path
src=Path(__file__).resolve().parent; root=src.parent
s=(src/'index.html').read_text()
s=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]+>',lambda m:'<style>'+(src/'fonts.css').read_text()+'</style>',s)
lib=''.join('<script>/* %s, MIT */\n%s\n</script>'%(n,re.sub(r'//# sourceMappingURL.*','',(root/'node_modules'/p).read_text()).replace('</script','<\\/script')) for n,p in [('PeerJS 1.5.4','peerjs/dist/peerjs.min.js'),('qrcode-generator 1.4.4','qrcode-generator/qrcode.js')])
s=s.replace('<main id="app">',lib+'<main id="app">',1)
stub="const forms={},quitNet=()=>{},resumeNet=()=>false;/*ONLINE*/"
assert s.count(stub)==1
assert s.count('/*PDF*/')==1
s=s.replace('/*PDF*/',(src/'pdf.js').read_text())
(root/'index.html').write_text(s.replace(stub,(src/'online.js').read_text()))
