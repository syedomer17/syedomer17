# Syed Omer Ali · GitHub profile

Edit `profile/config.json` for the public profile. The first project list and stack render in order. The additional lists stay in the config for future swaps. Each project and social link has its own clickable image. The header supports uppercase Latin letters. The whole header opens the URL under `portfolio.url`. Its visible button uses `portfolio.label`.

Choose the portrait under `photo.mode` in the same file.

- `hybrid` keeps the portrait visible while a translucent 40 × 40 mosaic passes over it. Reduced motion shows the final photo immediately.
- `photo` keeps the photograph visible throughout the animation.
- `pixels` keeps the seven-shade mosaic.

The renderer embeds the cropped photograph in the SVG. No external avatar request is needed to display the profile.

## Motion

All cards start with readable content. The highlights and grid animate in a staggered sequence, then settle. Set `cycleSeconds` in `profile/config.json` between 10 and 14 to adjust the pause between sweeps. Reduced motion displays the final frame. An offline build updates the animation styles on existing metric cards without changing any values. Run `npm run build` after applying the source patch. Stage the regenerated `profile/cards/` alongside the source files.

## Experience and resume

The experience card displays `experience` in array order. Keep the latest internship first. Use short descriptions that fit on two lines. The entire card opens the PDF under `profile/assets/` on the branch in `resume.branch`. To refresh the PDF, replace the file named by `resume.file`. The preview embeds that same PDF for offline downloads. Anyone who can see the repository or the preview can read the contact details in the PDF.

The stack uses eight tiles per row. The Machine Learning entry has its own row and uses the topics under `mlTopics`.

## Local preview

Use Node.js 24. From the project root, run

```sh
npm ci
npm run build
npm run preview
```

Open [the preview](http://127.0.0.1:4173/). The light and dark sections show the same card images as the README. Press Ctrl+C to stop the server. To create a single offline file, run `node profile/preview.mjs --export preview.html`.

After an edit, run `npm run render && npm test` and refresh the preview. A normal build runs fetch, render and tests. A missing token skips the fetch and leaves existing data intact. When a pull has updated the published stats more recently than your local cache, the renderer keeps the published cards. Without cached data, the renderer preserves the six published metric images if they belong to the configured account and contain real data. If neither source is available, the three affected panels explicitly say **Sample data**. The sample calendar uses a fixed example year for repeatable builds.

## GitHub Actions

The workflow runs on profile source changes, every two hours at minute 17 of odd UTC hours, or from **Actions → Profile cards → Run workflow**. Its built-in token needs write access to repository contents. The workflow stages only README.md and the generated cards. A failed request stops the job before it can replace live data with examples.

For an optional local live build, supply `GITHUB_TOKEN` through your environment. Never place it in the config. GraphQL results stay in the ignored `profile/data/github.json` file. The script requests public owner repositories, including all result pages. GitHub determines which contributions are visible to the token.

- The GitHub stats card shows contributions from January 1 through the displayed UTC date. GitHub supplies the calendar total separately from commits, pull requests and issues. Each of those three towers uses the same calendar year. They need not add up to the total, which can include reviews and private activity visible in the calendar. The total is cross-checked against the daily counts. The Actions run summary and the fetch logs show raw bytes and percentages for each language, including the languages grouped as Other on the card.
- The contribution graph covers the last 365 UTC dates. The all-time total and both streaks use the complete daily contribution history visible to GitHub Actions. History is fetched in non-overlapping batches of at most 365 dates. The displayed start date is the first day with a contribution. Today counts only after GitHub reports activity. While today is still empty, the streak can end yesterday. If both days are empty it resets to zero. The date beside the calendar shows the last date queried. The graph highlights only the portion of the longest streak that fits in the visible year. Missing data fails the refresh so an incomplete total cannot replace a good one.
- Stars are received across owned public repositories. The public repository count includes forks. Languages use bytes in original public repositories and round to 100 whole cells. Small languages may round to zero. The card reflects the size of code in the repositories, including contributions by collaborators. Private repositories and forks are excluded. Follower count is fetched but is not a tower.
- About hashes identify the message text. These are biographical entries, separate from repository commits. The dates are editable labels.
- The portrait uses the bundled GitHub avatar. Crop coordinates are in source pixels. The background mask, ignored cell rectangles and seven shades per theme are configurable. Each rectangle uses inclusive grid coordinates [left, top, right, bottom].
- The pinned Fontsource package supplies JetBrains Mono. Its OFL license is under `profile/assets`. Each SVG embeds a WOFF2 subset. The logo paths are from Simple Icons, with line drawings for missing icons.
