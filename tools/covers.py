#!/usr/bin/env python3
"""Draws the covers: python3 tools/covers.py [id ...]   (needs playwright and Chrome)
tools/covers/<id>.svg becomes img/<id>.jpg. Without ids it draws all of them.
A cover is 844x420. Keep the drawing in the middle 560: small tiles on a phone crop the sides."""

import glob, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FONTS = ('gllry', 'shiftboard', 'newsletter')  # the covers with text use these projects' fonts
CHROME = '/usr/bin/google-chrome'
STYLE = 'body { margin: 0 } svg { display: block; width: 844px; height: 420px }'


def main():
    ids = sys.argv[1:] or [os.path.basename(f)[:-4] for f in sorted(glob.glob(ROOT + '/tools/covers/*.svg'))]
    fonts = ''.join(f'<link rel="stylesheet" href="file://{ROOT}/fonts/{f}.css">' for f in FONTS)
    page = ROOT + '/tools/.page.html'
    with sync_playwright() as p:
        chrome = p.chromium.launch(executable_path=CHROME)
        tab = chrome.new_page(viewport={'width': 844, 'height': 420}, device_scale_factor=1.5)
        for id in ids:
            svg = open(f'{ROOT}/tools/covers/{id}.svg', encoding='utf-8').read()
            with open(page, 'w', encoding='utf-8') as f:
                f.write(f'<!DOCTYPE html><meta charset="utf-8">{fonts}<style>{STYLE}</style>{svg}')
            tab.goto('file://' + page)
            tab.evaluate('document.fonts.ready')
            tab.wait_for_timeout(60)
            tab.screenshot(path=f'{ROOT}/img/{id}.jpg', type='jpeg', quality=88)
        chrome.close()
    os.remove(page)
    print(len(ids), 'covers')


main()
