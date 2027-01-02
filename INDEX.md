# Index of Artifact Hub

Open only the file of the row you need. `tools/build.py` stops if a file is missing here or a line has more than 120 characters.

## To change something

| What | Open |
| --- | --- |
| A project's name, text, link or category; add a project; the Hub's version number | `js/projects.js` |
| Buttons: Pause, Back to, category tabs, the tab inside each project | `css/buttons.css` |
| Colours (light and dark), fonts, base sizes, motion | `css/base.css` |
| Header, category bar, tiles, layout on a phone or computer | `css/hub.css` |
| HTML of a tile, tabs, last opened, opening Claude links in the same window | `js/hub.js` |
| Download, progress, status texts, new versions | `js/offline.js` |
| How saved files are served | `tools/sw.template.js` |
| Title, description and app tags | `index.html`, `manifest.webmanifest` |
| A cover | `tools/covers/<id>.svg`, then `tools/covers.py` |
| Where the tab inside a project goes | `back.js` |
| File downloads in projects made as artifacts | `standalone.js` |
| Which files each project copies | `tools/build.py` |

Covers: `tools/covers/footy.svg`, `tools/covers/speccy.svg`, `tools/covers/spike.svg`, `tools/covers/pole.svg`,
`tools/covers/hoop.svg`, `tools/covers/shark.svg`, `tools/covers/gllry.svg`, `tools/covers/photoeditor.svg`,
`tools/covers/issueone.svg`, `tools/covers/shiftboard.svg`, `tools/covers/newsletter.svg`, `tools/covers/chess.svg`,
`tools/covers/payslip.svg`, `tools/covers/barrington.svg`, `tools/covers/crumbs.svg`, `tools/covers/chassi.svg`,
`tools/covers/bus.svg`, `tools/covers/payslipwidget.svg`.

Every new Home Screen widget goes in the Widgets category, in `js/projects.js` here and in the version in Claude.

Icons: `icon.svg` is the drawing, `icon.png` the browser tab, `icon-app.png` the phone's home screen.

## Never edit by hand

- `apps/`: copies. Change the project in its own repository, then follow "When a project changes" in `README.md`
- `packs.json` and `sw.js`: written by `tools/build.py`
- `fonts/` and `lib/`: saved copies of the fonts and libraries

`tools/check.py` is the check of this index and of long lines.

## The version in Claude

It has the same `css/`, `js/hub.js`, `fonts/hub.css` and `img/`. Different there: `js/projects.js` (`offline: false`,
links to the artifacts, one more category) and `index.html` (without the "offline version only" tags).
After a change to a shared file, update the artifact with it.
