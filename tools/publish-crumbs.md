# Publish Crumbs on the Hub

Everything is ready on the branch `crumbs`. Do this only when Gab says the final version of Crumbs is ready.

1. Check that https://gbrlfrtssz.github.io/crumbs/ opens, and that the `sub` text of Crumbs in `js/projects.js`
   still describes the app.
2. Merge the branch `crumbs` into `main`. If `packs.json` or `sw.js` conflict, take either side: step 4 rewrites them.
   If `main` has a newer version number, use the next one after it in `js/projects.js`.
3. Delete this file and the section "Waiting to be published" of `INDEX.md`.
4. Run `python3 tools/build.py`, commit and push `main`.
5. Update the Artifact Hub artifact in Claude: add `img/crumbs.jpg`, and in its own `js/projects.js` set the same
   version number and add this group before `id: 'online'`:

```js
      {
        id: 'kitchen',
        name: 'Kitchen',
        items: [
          {
            id: 'crumbs',
            name: 'Crumbs',
            sub: "Sourdough recipes with baker's maths",
            url: G + 'crumbs/',
            wide: 1,
          },
        ],
      },
```

Its `js/hub.js` and `css/` do not change. `js/offline.js` is not in the artifact.
