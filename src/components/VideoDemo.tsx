import { useState, useLayoutEffect, useRef } from "react";
import { coverSet, coverSizes, usePreview } from "./usePreview";
import { attachVideo } from "../playback";
import { Play, RefreshCcw } from "lucide-react";
import type { Lang } from "../data/projects";
import { External } from "./Identity";

export function VideoDemo({
  id,
  title,
  source,
  lang,
}: {
  id: string;
  title: string;
  source: string;
  lang: Lang;
}) {
  const preview = usePreview(id);
  const player = useRef<HTMLVideoElement>(null);
  const [cover, play] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useLayoutEffect(() => {
    if (cover === null || !player.current || error) return;
    return attachVideo(player.current, id, 0, () => setError(true));
  }, [cover, error, id]);
  const z = lang === "zh";
  const poster = "/images/" + id + ".webp";
  const kind =
    id === "simulation"
      ? z
        ? "仿真演示"
        : "Simulation"
      : z
        ? "实机演示"
        : "On hardware";
  return (
    <div className="demo" data-film={id}>
      {error ? (
        <div className="unavailable" role="alert">
          <p>{z ? "暂时无法播放这段演示。" : "Unable to load this demo."}</p>
          <button onClick={() => setError(false)}>
            <RefreshCcw size={16} />
            {z ? "重试" : "Retry"}
          </button>
          <External href={source}>GitHub</External>
        </div>
      ) : cover !== null ? (
        <video
          controls
          autoPlay
          playsInline
          preload="metadata"
          ref={player}
          poster={cover || undefined}
          aria-label={title}
          aria-describedby="demo-description"
        />
      ) : (
        <button
          type="button"
          className="poster"
          data-film={id}
          {...preview}
          onClick={(event) =>
            play(event.currentTarget.querySelector("img")?.currentSrc || "")
          }
        >
          <picture>
            {id === "simulation" && (
              <source
                type="image/avif"
                srcSet={coverSet(id).replaceAll(".webp", ".avif")}
                sizes={coverSizes}
              />
            )}
            <img
              src={poster}
              srcSet={coverSet(id)}
              sizes={coverSizes}
              alt={(z ? "播放演示 · " : "Play demo · ") + title}
              width="1280"
              height="720"
              decoding="async"
              loading="lazy"
            />
          </picture>
          <span className="play">
            <Play size={24} fill="currentColor" />
          </span>
          <span className="source-kind">{kind}</span>
          <time dateTime="PT90S">01:30</time>
        </button>
      )}
    </div>
  );
}
