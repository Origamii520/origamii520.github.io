import { openBrowser, home } from "./browser.mjs";

// Capture the actual hero, including its self-hosted type and the neutral XQ
// pose. Leave controls and live navigation out of the static social preview.
const browser = await openBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
  });
  await page.clock.setFixedTime(new Date(2026, 9, 30, 12));
  await page.goto(home, { waitUntil: "networkidle" });
  await page.addStyleTag({
    content: `
    header,.actions,.explore,.tricks{display:none!important}
    .opening{min-height:630px!important;height:630px;padding-block:0!important}
    .hero-copy,.companion,.studio{margin:0!important}
    .studio{width:132%!important}
    .hero .identity h1 span{font-size:81px}
    .hero .identity h1 em{font-size:57px}
    .intro{font-size:21px}
    .hero-copy .kicker{font-size:16px}
    .intro .affiliations{font-size:18px}
  `,
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.querySelectorAll("#home img")].map((i) => i.decode()),
    );
  });
  await page.screenshot({
    path: "public/images/portfolio.jpg",
    type: "jpeg",
    quality: 93,
  });
} finally {
  await browser.close();
}
