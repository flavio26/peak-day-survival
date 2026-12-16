"""Publish reviewed Peak Day Survival sources plus a signed APK release to GitHub. Never keys or build output."""
from pathlib import Path
import subprocess, json, base64, hashlib, sys, re
GH = Path.home()/'.aki/tmp/mishi-toolchain/gh/bin/gh.exe'
ROOT = Path(__file__).resolve().parents[1]
OWNER, NAME = 'flavio26', 'peak-day-survival'
REPO = f'{OWNER}/{NAME}'
def gh(*args, data=None, ok=False):
    p = subprocess.run([str(GH), *args], input=json.dumps(data) if data is not None else None,
                       text=True, encoding='utf-8', capture_output=True)
    if p.returncode and not ok: raise RuntimeError(p.stderr)
    return p.stdout if not p.returncode else None
def api(path, data=None, method=None):
    args = ['api', path]
    if method: args += ['--method', method]
    if data is not None: args += ['--input', '-']
    return json.loads(gh(*args, data=data))
if api('user')['login'].lower() != OWNER: sys.exit('STOP: authenticated GitHub user is not ' + OWNER)
VERSION = re.search(r'versionName="([^"]+)"', (ROOT/'app/src/main/AndroidManifest.xml').read_text(encoding='utf-8')).group(1)
TAG = 'v' + VERSION
apk = ROOT/f'dist/PeakDay-{VERSION}.apk'
sums = ROOT/'dist/SHA256SUMS.txt'
assert hashlib.sha256(apk.read_bytes()).hexdigest() == sums.read_text().split()[0]
paths = [ROOT/'README.md', ROOT/'.gitignore', ROOT/'Jugar.bat'] + sorted((ROOT/'web').rglob('*')) + [p for p in sorted((ROOT/'app/src/main').rglob('*')) if 'assets' not in p.parts]
paths += sorted((ROOT/'scripts').glob('*.py')) + sorted((ROOT/'tests').rglob('*.py')) + sorted((ROOT/'tests').rglob('*.java'))
paths = [p for p in paths if p.is_file()]
for p in paths:
    assert p.suffix.lower() not in ('.jks', '.key', '.pem', '.keystore', '.png', '.log'), p
    assert p.stat().st_size < 2_000_000, p
print('Publishing files:', *[p.relative_to(ROOT).as_posix() for p in paths], sep='\n', flush=True)
existing = gh('api', f'repos/{REPO}', ok=True)
repo = json.loads(existing) if existing else api('user/repos', {'name': NAME,
    'description': 'Peak Day Survival: mundo abierto de humor en un megaalmacén de noche, para Android.',
    'private': False, 'auto_init': True})
branch = repo['default_branch']
parent = api(f'repos/{REPO}/git/ref/heads/{branch}')['object']['sha']
base = api(f'repos/{REPO}/git/commits/{parent}')['tree']['sha']
tree = []
for p in paths:
    blob = api(f'repos/{REPO}/git/blobs', {'content': base64.b64encode(p.read_bytes()).decode(), 'encoding': 'base64'})
    tree.append({'path': p.relative_to(ROOT).as_posix(), 'mode': '100644', 'type': 'blob', 'sha': blob['sha']})
newtree = api(f'repos/{REPO}/git/trees', {'base_tree': base, 'tree': tree})
commit = api(f'repos/{REPO}/git/commits', {'message': f'Peak Day Survival {VERSION}: juego 3D de mundo abierto para Android',
    'tree': newtree['sha'], 'parents': [parent]})
api(f'repos/{REPO}/git/refs/heads/{branch}', {'sha': commit['sha'], 'force': False}, method='PATCH')
notes = (f'Peak Day Survival {VERSION}. Android 8.0 o superior. Sin anuncios; solo usa Internet para buscar actualizaciones.\n\n'
         'Mundo abierto de humor en un megaalmacén ficticio (MegaBox) durante el turno de noche:\n'
         '- Conduce carretillas y transpalets, salta a las cintas transportadoras y explora estanterías, muelles, cantina y patio.\n'
         '- Pistola de cinta adhesiva que deja pegados a robots, guardias y drones (todo de broma).\n'
         '- Nivel de bronca del supervisor de 1 a 5 estrellas: guardias, persecuciones y el dron de Don Plazos.\n'
         '- 3 misiones: El pedido imposible, El palé maldito y Sabotear el Peak Day. Luego, modo libre.\n'
         '- Actualizaciones automáticas desde esta página.\n\n'
         'APK firmada; puedes comprobarla con SHA256SUMS.txt.')
if gh('api', f'repos/{REPO}/releases/tags/{TAG}', ok=True): sys.exit(f'STOP: release {TAG} already exists; bump versionName')
api(f'repos/{REPO}/releases', {'tag_name': TAG, 'target_commitish': commit['sha'], 'name': f'Peak Day Survival {VERSION}',
    'body': notes, 'draft': False, 'prerelease': False})
print(gh('release', 'upload', TAG, str(apk), str(sums), '--repo', REPO), flush=True)
release = api(f'repos/{REPO}/releases/tags/{TAG}')
(ROOT/'dist/publication.json').write_text(json.dumps(release, indent=2), encoding='utf-8')
print(json.dumps({'repo': repo['html_url'], 'release': release['html_url'],
    'assets': [(a['name'], a['browser_download_url']) for a in release['assets']]}, indent=2))
