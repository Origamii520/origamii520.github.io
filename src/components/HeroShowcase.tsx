import { useState } from "react";
import type { Lang } from "../data/projects";
import { showcaseViews as views } from "../data/showcase";

export function HeroShowcase({ lang }: { lang: Lang }) {
  const [selected, setSelected] = useState(0);
  const view = views[selected];
  const z = lang === "zh";
  return (
    <figure className="showcase">
      <div className="stills">
        <img
          key={view.id}
          src={view.image}
          alt={view.caption[lang]}
          width="800"
          height="443"
          loading="lazy"
        />
        <div
          className="switcher"
          role="group"
          aria-label={z ? "切换演示画面" : "Choose a demonstration view"}
        >
          {views.map((v, i) => (
            <button
              type="button"
              key={v.id}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
            >
              {v.label[lang]}
            </button>
          ))}
        </div>
      </div>
      <figcaption aria-live="polite">{view.description[lang]}</figcaption>
    </figure>
  );
}
