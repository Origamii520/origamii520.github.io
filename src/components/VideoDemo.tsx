import { useState } from "react";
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
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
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
    <div className="demo">
      {error ? (
        <div className="unavailable" role="alert">
          <p>{z ? "暂时无法播放这段演示。" : "Unable to load this demo."}</p>
          <button onClick={() => setError(false)}>
            <RefreshCcw size={16} />
            {z ? "重试" : "Retry"}
          </button>
          <External href={source}>GitHub</External>
        </div>
      ) : loaded ? (
        <video
          controls
          autoPlay
          playsInline
          preload="metadata"
          poster={poster}
          src={"/videos/" + id + ".mp4"}
          onError={() => setError(true)}
          aria-label={title}
          aria-describedby="demo-description"
        />
      ) : (
        <button
          type="button"
          className="poster"
          onClick={() => setLoaded(true)}
        >
          <img
            src={poster}
            srcSet={
              "/images/compact/" + id + ".webp 720w, " + poster + " 1280w"
            }
            sizes="(max-width: 760px) 90vw, (max-width: 1100px) 72vw, 810px"
            alt={(z ? "播放演示 · " : "Play demo · ") + title}
            width="1280"
            height="720"
            loading="lazy"
          />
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
