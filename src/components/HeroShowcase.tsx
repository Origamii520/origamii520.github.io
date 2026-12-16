import { useState } from "react";
import type { Lang } from "../data/projects";
import { showcaseViews as views } from "../data/showcase";

// A visitor may already have switched scenes while the application downloaded.
function initialView() {
  if (typeof document === "undefined") return 0;
  return Math.max(
    0,
    Array.from(document.querySelectorAll(".showcase button")).findIndex(
      (button) => button.getAttribute("aria-pressed") === "true",
    ),
  );
}

export function HeroShowcase({ lang }: { lang: Lang }) {
  const [selected, setSelected] = useState(initialView);
  const z = lang === "zh";
  return (
    <figure className="showcase">
      <div className="stills">
        {views.map((v, i) => {
          const width = [800, 960, 1280][i];
          const smallWidth = i === 2 ? 720 : 640;
          return (
            <div
              key={v.id}
              className={"still still-" + v.id}
              aria-hidden={selected !== i}
            >
              <picture>
                <source
                  type="image/avif"
                  srcSet={
                    v.image
                      .replace("/images/", "/images/compact/")
                      .replace(".webp", ".avif") +
                    " 720w, " +
                    v.image.replace(".webp", ".avif") +
                    " " +
                    width +
                    "w"
                  }
                  sizes="(max-width: 760px) 90vw, (max-width: 1120px) 62vw, 630px"
                />
                <img
                  src={v.image}
                  srcSet={
                    v.image.replace("/images/", "/images/compact/") +
                    " " +
                    smallWidth +
                    "w, " +
                    v.image +
                    " " +
                    width +
                    "w"
                  }
                  sizes="(max-width: 760px) 90vw, (max-width: 1120px) 62vw, 630px"
                  alt={v.caption[lang]}
                  width={width}
                  height={[443, 512, 720][i]}
                  loading="eager"
                  decoding="async"
                  fetchPriority="low"
                />
              </picture>
            </div>
          );
        })}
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
      <figcaption aria-live="polite">
        {views.map((v, i) => (
          <span key={v.id} hidden={i !== selected}>
            {v.description[lang]}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
