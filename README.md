# Xiuqi Zhang · Robotics & Systems

[Visit the portfolio](https://origamii520.github.io/)

A bilingual portfolio built with React, TypeScript and Vite. The static build runs on GitHub Pages. Fonts and artwork are served from the site. All four demonstrations wait for a visitor to press play.

## Local development

Use Node.js 22 with npm. Install with `npm ci` and start the development server with `npm run dev`. Run `npm run build` followed by `npm run preview -- --port 4173` to inspect the production bundle.

### Content

- `src/data/profile.ts` holds the biography, Spirit AI roles, education, awards and contact links.
- `src/data/projects.ts` pairs each Go2 recording with its repository, documentation and merged contribution. A selected video can be linked directly, for example [the tracking demo](https://origamii520.github.io/#project-tracking).
- `src/data/research.ts` distinguishes submitted work, manuscripts and completed projects.
- `src/sections/NavigationLab.tsx` explains three merged changes with a synthetic grid. It runs a small four-neighbour search on the page. There is no robot connection.
- `src/components/Identity.tsx` contains the personal crane mark, GitHub mark and official institution links. [Asset credits](public/images/ATTRIBUTION.md) record provenance.

### Interaction and appearance

- XQ is an original procedural humanoid. Move a pointer or tap to direct its attention. Drag to rotate, press the arrow keys to turn, and use Home to reset the view. Three buttons trigger greeting, heart and bow gestures.
- The hero uses a static first paint. The 3D renderer runs in a module worker using OffscreenCanvas when available. A main-thread implementation covers older browsers. Static poses from the model remain interactive with reduced motion, paused animation and WebGL unavailable.
- The light theme starts at 08:00 local time and the dark theme at 20:00. Manual changes last for the current visit. Reloading restores the clock-based default. Keep the initializer in `index.html` aligned with `timeTheme` in `src/App.tsx`. Language choice persists when storage is enabled.
- To refresh the social image, run `node scripts/share-card.mjs` against a local production preview and rebuild. The share card uses the approved portrait and a static XQ pose.

## Media

Use Python 3 and FFmpeg/ffprobe on PATH:

python scripts/process-videos.py --source "PATH_TO_ORIGINAL_PROJECTS"

The script finds uniquely named source files, never modifies originals, generates 90-second continuous excerpts at 1280×720 with aspect-ratio padding, H.264/AAC (if an original audio stream exists), faststart and WebP posters. It verifies the actual file size is below 35 MiB and records original SHA-256 hashes, media metadata and exact excerpt ranges. VIDEO_INVENTORY.md and .local/media.json are local-only because they contain original filesystem paths. No full-length original belongs in Git.

## Verification

Run the following commands against the production preview on port 4173. Install Playwright browsers once with `npx playwright install chromium webkit`. A system Chrome can be selected with `PORTFOLIO_CHANNEL=chrome`. An explicit executable path can be passed in `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

```sh
npm run typecheck
npm run lint
npm run build
npm run verify
npm run verify:profile
npm run verify:visual
PORTFOLIO_BROWSER=webkit npm run verify
PORTFOLIO_BROWSER=webkit npm run verify:profile
```

For production checks, pass the site URL as the last argument to the verification scripts. Reports and screenshots go to ignored `.local/qa` directories. Test results and limitations are in [QA_REPORT.md](QA_REPORT.md).

## Publication and attribution

See DEPLOYMENT.md. Public publication requires the owner's explicit approval of the actual file list and media privacy review. No resume PDF or certificate images are included. Upstream MiniCPM, Unitree SDK, MuJoCo and Robonix resources belong to their authors. This repository does not relicense third-party code or claim ownership of foundation models.
