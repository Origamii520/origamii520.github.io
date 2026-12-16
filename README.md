# Xiuqi Zhang · Robotics & Systems

[Visit the portfolio](https://origamii520.github.io/)

A bilingual portfolio built with TypeScript and Vite. The React components render with Preact's compatibility layer at build time and in the browser. GitHub Pages serves the complete first view, fonts, media and interactive modules from this repository. Visitors choose when to start each recording. The [Map Lab](https://origamii520.github.io/#contributions) runs in the browser.

## Local development

Use Node.js 22 with npm. Install with `npm ci` and start the development server with `npm run dev`. Run `npm run build` followed by `npm run preview -- --port 4173` to inspect the production bundle.

### Content

- `src/data/profile.ts` holds the biography, Spirit AI roles, education, awards and contact links.
- `src/data/projects.ts` pairs each Go2 recording with its repository, documentation and merged contribution. A selected video can be linked directly, for example [the tracking demo](https://origamii520.github.io/#project-tracking).
- `src/data/research.ts` distinguishes submitted work, manuscripts and completed projects.
- `src/sections/NavigationLab.tsx` pairs the [Robonix map service](https://github.com/syswonder/service-map-rbnx) film with five experiments. The simulation loads as the visitor approaches the lab. Chapter boundaries are shared in `src/mapping/chapters.ts`.
- `src/mapping/grid.ts` models 2D range observations, saved maps, nine checkpoints, a regional rescan and links between two chains of observations. The editor applies sparse changes to a separate navigation layer. Its eight-connected A* planner excludes unknown cells and prevents diagonal corner cutting. No robot commands are sent.
- `src/mapping/Workshop.tsx` keeps each exercise in memory, including undo and redo. Use a pointer or touch to select cells or a rectangular region. Keyboard users can move with the arrow keys and press Enter on two opposite corners.
- `src/components/Identity.tsx` contains the personal crane mark, GitHub mark and official institution links. [Asset credits](public/images/ATTRIBUTION.md) record provenance.

### Interaction and appearance

- XQ is an original procedural humanoid. Its head and arms follow a pointer or touch across the portfolio. Drag horizontally on the home model or use the left and right arrow keys to turn it. XQ starts facing forward again 1.7 seconds after release. A new target or gesture also ends a manual turn. Home resets immediately. The three buttons trigger wave, heart and bow gestures.
- A single fixed WebGL surface follows scroll position in both directions, outside the clipped hero. XQ settles in the lower right and stays in the chosen corner until the visitor moves it. Drag the compact model or use the arrow keys to switch corners. Tap it to wave. Home restores the default corner. With reduced motion or a manual pause, a static pose switches to the corner once the home model leaves the viewport.
- Near XQ's face and torso only the gaze follows the pointer. Each hand has a separate, speed-limited aim. Both arm segments share a hinge axis. A single joint-space pose drives pointing, gestures and the static renders. To refresh the eight fallback poses and the inline preview, run `node scripts/render-xq.mjs` with Chromium, then rebuild.
- `src/interactions.ts` smooths discrete wheel steps and waits for a break between notches before settling. Touch and trackpad scrolling keep their native momentum. A nearby heading can draw the page a short distance after release and rebound by a few pixels. New input interrupts the landing. Zoom and keyboard navigation stay native. `src/feedback.ts` adds press and release feedback without delaying activation. Reduced motion disables these springs.
- `scripts/pack-start.mjs` renders the component tree to HTML, puts the hero styles first and embeds XQ's controller and WebGL 2 renderer immediately after the hero. The gallery accepts input while the rest of the page hydrates. Its three images have inline previews and responsive AVIF and WebP sources.
- `src/robot/prime.ts` starts a single rendering worker while the remaining controller code arrives. XQ uses a joint palette to transform its rigid parts in one mesh. The same module can render on the main thread, and static poses remain interactive with reduced motion or no WebGL. The renderer changes the resolution and draws the next frame together. Once the compact model is still, it stops drawing until it receives input.
- `src/robot/flight.ts` maps scroll position to a target on one reversible path. A damped spring advances XQ between scroll events. The gaze and arms follow the displayed position. The full canvas stays sharp during a quick reversal and shrinks after a steady landing. XQ checks for small controls beneath the chosen corner when scrolling stops.
- The light theme starts at 08:00 local time and the dark theme at 20:00. Open tabs switch at the next boundary. A manual change lasts until that boundary or a reload. Returning from sleep resynchronizes the clock. Keep the initializer in `index.html` aligned with `daylight` in `src/App.tsx`. Language choice persists when storage is enabled.
- To refresh the social image, run `node scripts/share-card.mjs` against a local production preview and rebuild. The share card uses the approved portrait and a static XQ pose.

## Media

The complete narrated Go2 mapping film runs for 2 minutes and 59 seconds. The approved 720p H.264/AAC export is stored in ordered binary parts in `media/go2-map/`. Both development and production builds run `scripts/prepare-map-video.mjs` to assemble it and verify its SHA-256 checksum. The original seekable export remains available at `/videos/go2-map.mp4`. The two WebVTT tracks live in `public/videos/`. Keep the full-resolution camera original private.

Both builds also run `scripts/prepare-streams.mjs` to remux the four 90-second clips and the complete film. It copies their original audio and video samples into short fragments under `public/streams/`. Its format checks target these specific AVC and AAC exports. The generated directories and local index stay out of Git. On the initial home screen, the site downloads no video. A nearby poster, pointer or keyboard focus may prepare a small opening segment. Data Saver and reported 2G skip speculative requests. Playback requests the relevant keyframe group, stops obsolete work on a switch or seek, and falls back to the source MP4 if Media Source Extensions or the fragments are unavailable.

Once a visitor presses play, the opening request can run past the preview timeout while data keeps arriving. After an interruption, the player makes one retry at the first missing byte. It checks the returned range before appending more data. If the server cannot resume, the native player takes over at the selected time, including a jump back to the opening chapter.

For the four earlier 90-second project excerpts, use Python 3 with FFmpeg and ffprobe on PATH.

python scripts/process-videos.py --source "PATH_TO_ORIGINAL_PROJECTS"

The script finds uniquely named source files, never modifies originals, generates 90-second continuous excerpts at 1280×720 with aspect-ratio padding, H.264/AAC (if an original audio stream exists), faststart and WebP posters. It verifies the actual file size is below 35 MiB and records original SHA-256 hashes, media metadata and exact excerpt ranges. VIDEO_INVENTORY.md and .local/media.json are local-only because they contain original filesystem paths. No full-length original belongs in Git.

## Verification

Run the following commands against the production preview on port 4173. Install Playwright browsers once with `npx playwright install chromium webkit`. A system Chrome can be selected with `PORTFOLIO_CHANNEL=chrome`. An explicit executable path can be passed in `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

```sh
npm run typecheck
npm run verify:grid
npm run lint
npm run build
npm run verify
npm run verify:startup
npm run verify:recovery
npm run verify:profile
npm run verify:xq
npm run verify:interactions
npm run verify:map
npm run verify:visual
PORTFOLIO_BROWSER=webkit npm run verify
PORTFOLIO_BROWSER=webkit npm run verify:startup
PORTFOLIO_BROWSER=webkit npm run verify:recovery
PORTFOLIO_BROWSER=webkit npm run verify:profile
PORTFOLIO_BROWSER=webkit npm run verify:xq
PORTFOLIO_BROWSER=webkit npm run verify:interactions
PORTFOLIO_BROWSER=webkit npm run verify:map
```

For production checks, pass the site URL as the last argument to the verification scripts. Reports and screenshots go to ignored `.local/qa` directories. Test results and limitations are in [QA_REPORT.md](QA_REPORT.md).

## Publication and attribution

See DEPLOYMENT.md. Public publication requires the owner's explicit approval of the actual file list and media privacy review. No resume PDF or certificate images are included. Upstream MiniCPM, Unitree SDK, MuJoCo and Robonix resources belong to their authors. This repository does not relicense third-party code or claim ownership of foundation models.
