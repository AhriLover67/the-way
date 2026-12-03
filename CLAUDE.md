# The Way

A vertical web app: each day the user builds (or destroys) one stretch of a road toward the cross. Isaiah 40:3.

## Roadmap — read first
`ROADMAP.md` is the guiding document. Read it at the start of every session and after any compaction,
and work from it. It's the user's plan in their words: don't rewrite or reorder it unless they ask.
- Roadmap items are goals, not solutions. Don't propose solutions for future items unless asked.
- Versioning: stage N = vN.0. Each finished update within a stage bumps the minor (1.0 → 1.1 → 1.2 …).
  Finishing a stage moves to the next major (v1.x → 2.0).
- When an update lands: bump `VERSION` in `app.js`, update "Current version" in `ROADMAP.md`,
  add a row to its Version log, and tick the item's checkbox when it's fully done.

## Files
- `index.html`, `styles.css`, `app.js` — the app (no build step; open `index.html`)
- `ROADMAP.md` — the roadmap and version log (see above).
- `IDEAS.md` — the user's idea log.

## Ideas log
When the user says "add this to ideas" (or similar), append the thought to `IDEAS.md` as a dated bullet,
in their words, tightened but not reworded into something else. Do **not** implement it unless asked.
Before suggesting new features, read `IDEAS.md` so earlier thoughts aren't lost.

## Design rules
- Let the visuals tell the story. Keep on-screen explanatory text to a bare minimum.
- The road is a 3D-perspective canvas; every day is one segment and the history scrolls.
- Segment states: building → pure (white stone), broken (burned, cracked), restored (gold, after the 7-minute prayer).

## GitHub & hosting
- Repo: `git@github.com:AhriLover67/the-way.git` (public). Live: https://ahrilover67.github.io/the-way/ via GitHub Pages from `main` / root.
- Pushing to `main` publishes to the live app. Commit and push when the user asks, or as part of landing an update they asked for.
- The GitHub CLI (`gh`) isn't installed; git over SSH works. Repo settings (Pages, etc.) are changed by the user on github.com.

## Testing
- `index.html?demo` uses a separate save with sample history and fast time (1 build hour = 3 s, prayer = 20 s).
- `index.html?skipintro` skips the intro.
