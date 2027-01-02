# Artifact Hub

My projects in one place, split by category, and all of them open without internet: https://gbrlfrtssz.github.io/artifact-hub/

On a phone, open the link once with internet, wait until it says the projects open offline, then use **Share > Add to Home Screen** (iPhone) or **Install app** (Android).

## How it works

**[INDEX.md](INDEX.md) says which file to open for each kind of change.**

- `apps/`: a copy of each project, with fonts and libraries saved here so nothing comes from another site
- The Legends games are not copied: the Hub starts the offline copy that https://gbrlfrtssz.github.io/legends/ already keeps, so they are always the latest version
- Crumbs is not copied either: the Hub starts the offline copy at https://gbrlfrtssz.github.io/crumbs/. Recipes stay in the browser, never here
- `js/offline.js` downloads the projects file by file and checks each one; `sw.js` serves them. An update only downloads the files that changed

| Project | Source |
| --- | --- |
| Legends games | [legends](https://github.com/gbrlfrtssz/legends) |
| Crumbs | [crumbs](https://github.com/gbrlfrtssz/crumbs), branch `gh-pages` |
| Gllry | [gllry](https://github.com/gbrlfrtssz/gllry) |
| Afterframe | [photoeditor](https://github.com/gbrlfrtssz/photoeditor), branch `gh-pages` |
| Shiftboard | [shiftboard](https://github.com/gbrlfrtssz/shiftboard) |
| Issue One | [IssueOneApp](https://github.com/gbrlfrtssz/IssueOneApp) |
| Chess Companion | [chess](https://github.com/gbrlfrtssz/chess) |

Newsletter, Payslip, Barrington Study Assistant and Chassi (Online versions tab) and the Home Screen widgets Bus and tram and Payslip widget (Widgets tab) are private: the Hub only links to them in Claude, and they need internet and the owner's account.

## When a project changes

Its own repository is the source. Clone it next to this folder (the editor's `gh-pages` branch goes in `photoeditor-pages`), then:

```
python3 tools/build.py --from ..
```

Commit and push. Phones pick it up the next time the Hub opens with internet.

This repository is public: private projects and personal data stay out. Each project keeps its own licence, inside its folder.
