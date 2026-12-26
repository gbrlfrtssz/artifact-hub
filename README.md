# Artifact Hub

My projects in one place, split by category, and all of them open without internet: https://gbrlfrtssz.github.io/artifact-hub/

On a phone, open the link once with internet, wait until it says the projects open offline, then use **Share > Add to Home Screen** (iPhone) or **Install app** (Android).

## How it works

- `index.html`, `projects.js`, `hub.js`: the Hub. The list of projects is in `projects.js`
- `img/`: the covers, drawn by `tools/cards/cards.py`
- `apps/`: a copy of each project, with fonts and libraries saved here so nothing comes from another site
- The Legends games are not copied: the Hub starts the offline copy that https://gbrlfrtssz.github.io/legends/ already keeps, so they are always the latest version
- `hub.js` downloads the projects file by file and checks each one; `sw.js` serves them. An update only downloads the files that changed

| Project | Source |
| --- | --- |
| Legends games | [legends](https://github.com/gbrlfrtssz/legends) |
| Gllry | [gllry](https://github.com/gbrlfrtssz/gllry) |
| Photo and reel editor | [photoeditor](https://github.com/gbrlfrtssz/photoeditor), branch `gh-pages` |
| Shiftboard | [shiftboard](https://github.com/gbrlfrtssz/shiftboard) |
| Newsletter | [newsletter](https://github.com/gbrlfrtssz/newsletter) |
| Issue One | [IssueOneApp](https://github.com/gbrlfrtssz/IssueOneApp) |
| Chess Companion | [chess](https://github.com/gbrlfrtssz/chess) |

Payslip and Barrington Study Assistant are private: the Online versions tab only links to them in Claude, and they need internet and the owner's account.

## When a project changes

Its own repository is the source. Clone it next to this folder (the editor's `gh-pages` branch goes in `photoeditor-pages`), then:

```
python3 tools/build.py --from ..
```

Commit and push. Phones pick it up the next time the Hub opens with internet.

This repository is public: private projects and personal data stay out. Each project keeps its own licence, inside its folder.
