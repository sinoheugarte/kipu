# Sube la versión de Kipu antes de publicar: así la app instalada, el navegador y la app de Android
# muestran el banner "Hay una versión nueva de Kipu".
# Uso:  python subir-version.py
import io, json, re

def leer(p): return io.open(p, encoding='utf-8').read()
def escribir(p, s): io.open(p, 'w', encoding='utf-8', newline='\n').write(s)

sw = leer('sw.js')
n = int(re.search(r"const VERSION = 'kipu-v(\d+)'", sw).group(1)) + 1
nueva = f'kipu-v{n}'
escribir('sw.js', re.sub(r"const VERSION = 'kipu-v\d+'", f"const VERSION = '{nueva}'", sw))
ix = leer('index.html')
ix, k = re.subn(r"const VERSION_APP = 'kipu-v\d+'", f"const VERSION_APP = '{nueva}'", ix)
assert k == 1, 'No se encontró VERSION_APP en index.html'
escribir('index.html', ix)
escribir('version.json', json.dumps({'version': nueva}) + '\n')
print('Versión', nueva)
