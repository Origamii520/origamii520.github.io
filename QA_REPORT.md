# Verification report — 2026-10-29

- Node 22.19.0; npm 10.9.3; Git 2.54.0.windows.1; FFmpeg / ffprobe 8.1.
- GitHub CLI 2.103.3 installed locally using winget; no GitHub login yet.
- npm install, production build, TypeScript check and ESLint passed. Production dependency audit: zero vulnerabilities reported.
- Browser: installed Google Chrome via Playwright, local production preview at 127.0.0.1:4173.
- 360 / 390 / 768 / 1280 / 1920 pixel layouts: no horizontal overflow.
- Chinese/English, persistent dark/light theme, all category filters, details, mobile menu and menu closing: passed.
- All four 1280×720, 90-second video files decoded and playback time advanced; zero video requests before click. No page exceptions or HTTP errors during the automated interaction checks.
- Reviewed desktop hero, project grid and mobile project card screenshots; posters are real source frames. Lazy images are decoded before dedicated card screenshots.
- All six distinct external destinations (personal GitHub, four repositories and Robonix Catalog) returned HTTP 200.
- Lighthouse 12 local mobile run after accessibility/SEO fixes: Performance 99, Accessibility 100, Best Practices 100, SEO 100. These are local simulated measurements, not public-site or real-user metrics. Remaining performance suggestions concern responsive images, unused React JS and CSS rendering cost.
- Raw results, screenshots and Lighthouse JSON remain in ignored .local/qa.

## Evidence and conservative content decisions

Biography and contribution scope use the supplied instructions and local resume. Current user-provided research/admission statuses take precedence over older resume wording. Source repository README and catalog describe team capabilities; individual contribution wording does not claim sole authorship.

Certificate scans verified: 2024 National Scholarship; 2025 national IoT finals second prize; 2025 Second National Innovation Engineering Competition, undergraduate third prize. The latter corrects the resume's different event name. Two e-paper software copyright registrations name Northeastern University as owner; the site attributes them as project outputs. Other honors follow the resume, without unsupported dates. The conflicting FLTRP award is omitted pending the specific certificate.

No separate MiniCPM adaptation repository was found in the searched desktop application materials and workspace. This bounded search is not proof none exists. The website labels the linked OpenBMB repository as upstream. Exact start dates for tracking/simulation/sport are omitted pending project-specific records.

## Privacy limits

Source videos were sampled every 30 seconds to establish mapping and identify risk. Tracking includes an identifiable person; real-robot recordings show laboratory interiors, local browser/service endpoints and voices. These are flagged for owner review, not declared cleared. No resume, certificate, phone number field, ID number, address or original video is copied into the website. The supplied contact email is deliberately included.

Public deployment verified on 2026-10-29: Actions run 40888592499 completed successfully; homepage and all four video endpoints returned HTTP 200. The full browser acceptance suite also passed against https://origamii520.github.io/ with no page errors.

Owner explicitly approved the public file list and media permissions on 2026-10-29. npm ci passed after stopping Windows processes holding esbuild.exe. Lighthouse tooling upgraded to 13.6.0 to resolve development-tool dependency advisories; full npm audit now reports zero vulnerabilities. Original reported Lighthouse scores refer to the recorded version-12 run.

## 2026-10-30 personalization update

Owner supplied and authorized the portrait for website use. Optimized portrait: 21,504 bytes; official PKU seal: 25,869 bytes. Source attribution is recorded in public/images/ATTRIBUTION.md. University and community URLs returned HTTP 200. The document initializes its theme before React loads using the visitor device's local hour: light from 07:00 inclusive to 19:00 exclusive, otherwise dark. Manual selection applies to the current page visit; reload and restored page visits reselect based on time. No polling timers or new runtime dependencies.

Validated local-time boundaries 06:59 / 07:00 / 18:59 / 19:00, manual toggle and reload reset, both themes, portrait/logo decoding, external links, reduced-motion behavior, five viewport widths and four video playback checks. Build, TypeScript and ESLint passed. The original photo and videos are unchanged.

## XQ portfolio revision · 2026-12-15

The following checks apply to the redesigned site and supersede the corresponding October checks.

- Chromium and WebKit each exercised 15 viewport widths from 320 to 1920 CSS pixels in Chinese and English. The tests cover navigation, the menu, clock-based themes, filters, case details, direct project links and all three illustrative map states.
- The initial page requested no video. All four 90-second recordings decoded and advanced in both engines. Git content hashes match the existing authorized video files.
- Portrait and six institutional marks decoded successfully. The Spirit AI switch changes the role description, model image and product link together. The September 2027 entry has since been updated in the Map Lab release.
- XQ was checked with pointer movement, simulated touch, keyboard rotation, drag, reset, pause and resume. Static poses were tested with reduced motion and simulated WebGL unavailability. A separate check covers the clock boundaries at 07:59, 08:00, 19:59, 20:00 and midnight.
- The project gallery points to the author's merged code where available, including the public RobotTrack integration. The upstream model and the personal integration are credited separately. The grid is a browser demonstration with synthetic obstacles.
- The site uses the existing public portrait and public Spirit AI product illustrations. Work summaries omit internal identifiers, unreleased measurements and private links. No company code, work screenshots or logs are included.

Responsive checks simulate devices. They do not reproduce every physical phone, operating system or GPU. Browser video playback validates loading and decoding. It does not constitute a new frame-by-frame media review.

## Robonix Map Lab · December 2026

This revision replaces the three diagnostic examples with five interactive experiments. The owner updated the admission wording and September 2027 enrollment date. The experience section describes on-device robotics work, the two Moz platforms and four engineering cases. Personal work on the grid editor and Go2 integration is distinguished from the broader Robonix service.

- Both Chromium and WebKit crossed 08:00 and 20:00 with the page open. The checks also simulate a suspended tab, a manual override and a reload.
- Six model tests cover obstacles and corner cutting, beam occlusion, nine independent checkpoints, regional updates, graph connectivity and reversible grid changes.
- Both engines completed all five exercises, including a rejected region selection, a failed save, a second scan, a blocked route, undo and redo. The tests cover touch, pointer, keyboard, animation controls and the reduced-motion path.
- The complete mapping film is a compressed 1280 × 720 H.264 export with AAC narration. Both engines sought to all seven chapters, loaded both 43-cue WebVTT tracks and played through the final second. The first clip shows hardware, followed by simulator footage. Measurements in the film belong to the recorded runs. The browser exercises use a schematic office and simulated scans.
- The two model images have responsive sources and embedded preview images. Repeated model selection reuses the loaded images. An intercepted request tested fallback to the existing full-size source.
- Lighthouse on a local production preview measured 97 for mobile performance and 100 for desktop performance. Accessibility, best practices and SEO scored 100 on both runs. These simulated measurements vary by run and device. They do not predict a particular visitor's network or frame rate.

The checks use automated browsers and emulated phone viewports. Original video sources, internal documents and local QA captures remain outside the published files.

## 2026-12-16 · Faster first visit and playback

The baseline was `f4878c2`. Both builds ran on the same local gzip and byte-range server with a fresh Chromium context at 1440 × 900. The network emulation used a 200 KiB/s download rate and 200 ms latency. Each column below is the median of three cold runs. The script moves the pointer at the hero, waits for the first XQ render, visits each gallery view in order, then clicks through the five recordings as soon as each produces a frame. This intentionally includes contention from quick scrolling.

| Event | Baseline | Updated |
| --- | ---: | ---: |
| First contentful paint | 1,952 ms | 336 ms |
| XQ canvas ready | 3,961 ms | 457 ms |
| Physical Go2 still | 29 ms | 25 ms |
| Perception still | 414 ms | 37 ms |
| Simulation still | 570 ms | 22 ms |
| Navigation video | 1,624 ms | 1,193 ms |
| Tracking video | 2,138 ms | 557 ms |
| Simulation video | 2,154 ms | 584 ms |
| Sport video | 4,389 ms | 725 ms |
| Map Lab film | 5,394 ms | 888 ms |

The image timer ends after decode and the following animation frame. The 180 ms visual crossfade is independent. Video timing ends at the browser's first decoded-frame callback. The direct test mutes playback to isolate buffering from browser autoplay policy. The site keeps source audio enabled. The separate chapter test checks the player is unmuted.

- The home content and its styles occupy the first 19.3 kB of the gzipped document. XQ's controller and renderer are present by 34.7 kB. The complete gzipped HTML is 70.5 kB, including the section previews. The main JavaScript module is 36.3 kB gzipped.
- Local Lighthouse runs scored 99 for mobile performance and 100 for desktop performance. Both reported 100 for accessibility, best practices and SEO and 0 ms total blocking time. These are simulated lab readings. Network conditions, browser graphics initialization and device power policy can all affect actual visits.
- Chromium and WebKit passed the layout, clock, input, mapping, media fallback, delayed-script and visual checks. The new startup test blocks the main application module and verifies XQ, gallery selection and the handoff to the chosen project. Separate playback checks covered all five recordings through the end, including the original narration and the two caption tracks on the Map Lab film.
- The per-track SHA-256 hashes of the compressed audio and video packets matched the originals after reassembly. The generated fragments increase the Pages artifact size by roughly 45 MB. No generated video file is added to Git. The player requests only the parts needed to start, buffer ahead or seek. The native MP4 files remain available for fallback.

## XQ across the portfolio · 2026-12-16

- Chromium and WebKit on macOS passed the new `verify:xq` suite. It checks automatic recovery after rotation and gestures, the same canvas at seven anchor positions, mid-flight reversal, corner dragging, keyboard placement, tap-to-wave, wake and rest, returning through the header and reduced motion. Chromium also ran native touch input emulation for the handheld model, dragging and ordinary page scrolling.
- Both engines passed existing startup, profile, layout, video, map and visual checks. Additional runs covered an unavailable worker, an early worker failure and a browser without WebGL. These were automated browser runs. Physical iOS and Android devices remain untested.
- Alternating the previous build (8da854e) with this build for nine fresh contexts each, local desktop Chromium at 200 KiB/s and 200 ms latency measured median first paint of 336 and 328 ms respectively. XQ reached its first interactive frame in 437 and 444 ms. Both differences are less than one 60 Hz refresh interval. The camera and controller are embedded in the document with no new asset requests.
- On a hardware-accelerated 60 Hz test machine, the desktop and mobile-sized viewports each averaged 60 frame callbacks per second during a 4.3-second scroll test. The worker painted approximately 60 frames per second during continuous pointing at full and compact sizes. The compact model submitted no further frames in a 700 ms idle sample. No layout shifts or long tasks were recorded during the scroll and pointing tests.
- Local Lighthouse performance was 98 on simulated mobile and 100 on desktop. Both had 0 ms total blocking time and scored 100 for accessibility, best practices and SEO. Real network, device and power conditions vary.
- The reduced-motion checks hold a pose image longer than its display period and simulate a missing image. The visible pose gets its full display period and an unavailable pose restores the default view.
- On the production preview, Chromium and WebKit passed `verify:recovery`. A slow opening segment exceeded the preview deadline, the next segment was cut after 32,768 bytes and both browsers resumed at that byte. A second check blocked the opening segment of the mapping film after starting at 121.375 seconds. Both browsers used the original MP4 and stayed at the requested opening chapter.
