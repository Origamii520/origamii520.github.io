import { useLayoutEffect, useRef } from "react";
import { prime, metered } from "../playback";
import { projects } from "../data/projects";

export const coverSet = (id: string) =>
  "/images/compact/" + id + ".webp 720w, /images/" + id + ".webp 1280w";
export const coverSizes =
  "(max-width: 760px) 90vw, (max-width: 1100px) 72vw, 720px";

const posters = new Map<string, HTMLImageElement>();
function preparePosters(current: string) {
  for (const { id } of projects) {
    if (posters.has(id) || current === id || id === "simulation") continue;
    const image = new Image();
    image.fetchPriority = "low";
    image.decoding = "async";
    image.sizes = coverSizes;
    image.srcset = coverSet(id);
    image.src = "/images/" + id + ".webp";
    posters.set(id, image);
    void image.decode().catch(() => posters.delete(id));
  }
}

// Never pre-load an entire film. Near the player, prepare the visible clip
// and responsive cover images. Leave all other clips alone until intent.
export function usePreview(id: string) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!ref.current || metered() || !window.IntersectionObserver) return;
    let timer: number | undefined;
    const viewport = new IntersectionObserver(
      (entries) => {
        if (!entries[entries.length - 1].isIntersecting) return;
        viewport.disconnect();
        prime(id);
        if (id !== "go2-map")
          timer = window.setTimeout(() => {
            if (ref.current && !document.hidden) preparePosters(id);
          }, 1000);
      },
      { rootMargin: id === "go2-map" ? "120px 0px" : "650px 0px" },
    );
    viewport.observe(ref.current);
    return () => {
      clearTimeout(timer);
      viewport.disconnect();
    };
  }, [id]);
  return {
    ref,
    onPointerEnter: () => prime(id),
    onPointerDown: () => prime(id),
    onFocus: () => prime(id),
  };
}
