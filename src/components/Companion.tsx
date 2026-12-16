// The small independent XQ controller starts while the page is streaming.
// Keep this island outside the React update cycle, including during hydration.
// All markup is constant and authored here. No visitor data is interpolated.
const glyph = (path: string, size = 16) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const hand = glyph(
  "M6 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v8l1-2a1.7 1.7 0 0 1 3 1.6l-3 6A6 6 0 0 1 14 22h-3a6 6 0 0 1-5-3L2 13a1.8 1.8 0 0 1 2.7-2.4L7 13",
);
const heart = glyph(
  "M20.8 5.6a5.4 5.4 0 0 0-7.7 0L12 6.7l-1.1-1.1a5.45 5.45 0 0 0-7.7 7.7l8.8 8 8.8-8a5.4 5.4 0 0 0 0-7.7Z",
);
const bow = glyph(
  "M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M4 8l8 1 8-1M12 9v5l-4 8M12 14l4 8",
);
const shell = `
  <div class="studio">
    <div aria-hidden="true" class="floor"><i></i><i></i><i></i></div>
    <button class="robot-tap" type="button" aria-label="和 XQ 打招呼" aria-describedby="xq-hint">
      <img width="1160" height="846" alt="" draggable="false" hidden>
      <canvas aria-hidden="true"></canvas>
    </button>
    <span id="xq-hint" class="xq-hint"></span>
  </div>
  <figcaption class="tricks">
    <span class="xq-name">XQ</span><span class="divider"></span>
    <button type="button" data-trick="wave" aria-pressed="false">${hand}<span>挥手</span></button>
    <button type="button" data-trick="heart" aria-pressed="false">${heart}<span>比心</span></button>
    <button type="button" data-trick="bow" aria-pressed="false">${bow}<span>鞠躬</span></button>
    <span class="divider"></span>
    <button type="button" data-motion class="icon-button" aria-label="暂停动画">${glyph("M7 5v14M17 5v14", 15)}</button>
  </figcaption>`;

const markup = { __html: shell };
export function Companion() {
  return (
    <figure
      className="companion"
      aria-label="XQ"
      suppressHydrationWarning
      dangerouslySetInnerHTML={markup}
    />
  );
}
