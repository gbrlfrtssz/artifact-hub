#!/usr/bin/env python3
"""Refreshes the projects in apps/ from their own repositories and rebuilds the offline lists.

  python3 tools/build.py --from ..      copy from clones next to this folder (../chess, ../gllry ...), then build
  python3 tools/build.py                build only

photoeditor is copied from ../photoeditor-pages, a checkout of that repository's gh-pages branch.
Each project's own repository is the source: never edit a project only in apps/.
tools/check.py looks at INDEX.md and at long lines first."""

import datetime, hashlib, json, os, re, shutil, subprocess, sys

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from check import check

# id: (clone folder, files not copied, files copied but not saved offline)
NONE = r'$^'
APPS = {
    'chess': ('chess', r'README', NONE),
    'gllry': ('gllry', r'README|\.bat$', NONE),
    'newsletter': ('newsletter', r'README', NONE),
    'shiftboard': ('shiftboard', r'README|GUIA|^src/|^test/|\.py$|\.gs$', NONE),
    'issueone': ('IssueOneApp', r'^README|^docs/', r'CREDITS'),
    # Motion is hidden in this version of the editor
    'photoeditor': ('photoeditor-pages', r'^\.nojekyll', r'^motion/model|libraw\.wasm\.js$'),
}
LIBS = {'html2canvas.min.js': 'lib/html2canvas.min.js', 'jspdf.umd.min.js': 'lib/jspdf.umd.min.js'}
SKIP = ('.git', '.gitattributes', '.gitignore')
LEGENDS_SIZE = 9700000  # saved by /legends/sw.js; the size is only for the progress line
SHELL = ['index.html', 'back.js', 'standalone.js', 'manifest.webmanifest', 'icon.png', 'icon-app.png']


def adapt(app):
    """Local fonts and libraries in place of the online ones, and the tab back to the Hub."""
    path = f'apps/{app}/index.html'
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'\s*<link rel="preconnect"[^>]*(googleapis|gstatic)[^>]*>', '', s)
    s = re.sub(
        r'<link [^>]*fonts\.googleapis\.com[^>]*>', f'<link rel="stylesheet" href="../../fonts/{app}.css">', s
    )
    s = re.sub(r'https://cdnjs\.cloudflare\.com/[^"\']*/([^/"\']+)', lambda m: '../../' + LIBS[m[1]], s)
    if app == 'issueone' and 'standalone.js' not in s:
        s = s.replace('</head>', '<script src="../../standalone.js"></script>\n</head>', 1)
    if 'back.js' not in s:
        i = s.rindex('</body>')
        s = s[:i] + '<script src="../../back.js"></script>\n' + s[i:]
    assert 'googleapis' not in s and 'cdnjs' not in s, app
    open(path, 'w', encoding='utf-8').write(s)


def copy(root):
    for app, (folder, drop, _) in APPS.items():
        src = os.path.join(root, folder)
        if not os.path.isdir(src):
            print('not found, kept as it is:', src)
            continue
        shutil.rmtree('apps/' + app, ignore_errors=True)
        for f in subprocess.check_output(['git', '-C', src, 'ls-files'], text=True).split('\n'):
            if f and f not in SKIP and not re.search(drop, f):
                to = f'apps/{app}/{f}'
                os.makedirs(os.path.dirname(to), exist_ok=True)
                shutil.copyfile(f'{src}/{f}', to)
        adapt(app)


def digest(f):
    return hashlib.sha256(open(f, 'rb').read()).hexdigest()[:16]


def files_in(folder):
    return sorted(os.path.join(a, f) for a, _, fs in os.walk(folder) for f in fs)


def packs():
    """packs.json: the files of each project, that js/offline.js downloads."""
    out = {}
    for app, (_, _, later) in APPS.items():
        top = f'apps/{app}/'
        fs = [f for f in files_in(top[:-1]) if not re.search(later, f[len(top) :])]
        size = sum(map(os.path.getsize, fs))
        out[app] = {'size': size, 'files': {f: [digest(f), os.path.getsize(f)] for f in fs}}
        print(app, round(size / 1e6, 1), 'MB')
    out['legends'] = {'size': LEGENDS_SIZE}
    # shown on the Hub as the version
    out['_built'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    json.dump(out, open('packs.json', 'w'), indent=0)


def worker():
    """sw.js: the Hub's own files."""
    files = SHELL + [f for d in ('css', 'js', 'img', 'fonts', 'lib') for f in files_in(d)]
    shell = {f: digest(f) for f in files}
    version = hashlib.sha256(json.dumps(shell).encode()).hexdigest()[:12]
    s = open('tools/sw.template.js').read()
    s = s.replace('__VERSION__', version).replace('__FILES__', json.dumps(shell, indent=1))
    open('sw.js', 'w').write(s)
    print('shell', len(shell), 'files, version', version)


check(['apps/', 'fonts/', 'img/', 'lib/', '.'], ['sw.js'])
if '--from' in sys.argv:
    copy(sys.argv[sys.argv.index('--from') + 1])
packs()
worker()
