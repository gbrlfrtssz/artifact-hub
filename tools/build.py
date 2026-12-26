#!/usr/bin/env python3
"""Refreshes the projects in apps/ from their own repositories and rebuilds the offline lists.

  python3 tools/build.py --from ..      copy from clones next to this folder (../chess, ../gllry ...), then build
  python3 tools/build.py                build only

photoeditor is copied from ../photoeditor-pages, a checkout of that repository's gh-pages branch.
Each project's own repository is the source: never edit a project only in apps/."""
import datetime, hashlib, json, os, re, shutil, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# id: (clone folder, files not copied, files copied but not saved offline)
APPS = {
    'chess': ('chess', r'README', r'$^'),
    'gllry': ('gllry', r'README|\.bat$', r'$^'),
    'newsletter': ('newsletter', r'README', r'$^'),
    'shiftboard': ('shiftboard', r'README|GUIA|^src/|^test/|\.py$|\.gs$', r'$^'),
    'issueone': ('IssueOneApp', r'^README|^docs/', r'CREDITS'),
    'photoeditor': ('photoeditor-pages', r'^\.nojekyll', r'^motion/model|libraw\.wasm\.js$'),  # Motion is hidden in this version
}
LIBS = {'html2canvas.min.js': 'lib/html2canvas.min.js', 'jspdf.umd.min.js': 'lib/jspdf.umd.min.js'}
SKIP = ('.git', '.gitattributes', '.gitignore')

def adapt(app):
    """Local fonts and libraries in place of the online ones, and the tab back to the Hub."""
    p = f'apps/{app}/index.html'; s = open(p, encoding='utf-8').read()
    s = re.sub(r'\s*<link rel="preconnect"[^>]*(googleapis|gstatic)[^>]*>', '', s)
    s = re.sub(r'<link [^>]*fonts\.googleapis\.com[^>]*>', f'<link rel="stylesheet" href="../../fonts/{app}.css">', s)
    s = re.sub(r'https://cdnjs\.cloudflare\.com/[^"\']*/([^/"\']+)', lambda m: '../../' + LIBS[m[1]], s)
    if app == 'issueone' and 'standalone.js' not in s: s = s.replace('</head>', '<script src="../../standalone.js"></script>\n</head>', 1)
    if 'back.js' not in s:
        i = s.rindex('</body>'); s = s[:i] + '<script src="../../back.js"></script>\n' + s[i:]
    assert 'googleapis' not in s and 'cdnjs' not in s, app
    open(p, 'w', encoding='utf-8').write(s)

if '--from' in sys.argv:
    root = sys.argv[sys.argv.index('--from') + 1]
    for app, (src, drop, _) in APPS.items():
        src = os.path.join(root, src)
        if not os.path.isdir(src): print('not found, kept as it is:', src); continue
        shutil.rmtree('apps/' + app, ignore_errors=True)
        for f in subprocess.check_output(['git', '-C', src, 'ls-files'], text=True).split('\n'):
            if f and f not in SKIP and not re.search(drop, f):
                os.makedirs(os.path.dirname(f'apps/{app}/{f}'), exist_ok=True); shutil.copyfile(f'{src}/{f}', f'apps/{app}/{f}')
        adapt(app)

digest = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()[:16]
def files(d): return sorted(os.path.join(a, f) for a, _, fs in os.walk(d) for f in fs)
packs = {}
for app, (_, _, later) in APPS.items():
    fs = [f for f in files('apps/' + app) if not re.search(later, f[len(f'apps/{app}/'):])]
    packs[app] = {'size': sum(map(os.path.getsize, fs)), 'files': {f: [digest(f), os.path.getsize(f)] for f in fs}}
packs['legends'] = {'size': 9700000}  # saved by /legends/sw.js; the size is only for the progress line
packs['_built'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')  # shown on the Hub as the version
json.dump(packs, open('packs.json', 'w'), indent=0)
shell = {f: digest(f) for f in ['index.html', 'projects.js', 'hub.js', 'back.js', 'standalone.js', 'manifest.webmanifest', 'icon.png', 'icon-app.png'] + files('img') + files('fonts') + files('lib')}
v = hashlib.sha256(json.dumps(shell).encode()).hexdigest()[:12]
open('sw.js', 'w').write(open('tools/sw.template.js').read().replace('__VERSION__', v).replace('__FILES__', json.dumps(shell)))
for k, p in packs.items():
    if k != '_built': print(k, round(p['size'] / 1e6, 1), 'MB')
print('shell', len(shell), 'files, version', v)
