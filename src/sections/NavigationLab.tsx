import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { attachVideo } from "../playback";
import { usePreview } from "../components/usePreview";
import { Play, X, ExternalLink, Film, RefreshCcw } from "lucide-react";
import { type Lang } from "../data/projects";
import { External } from "../components/Identity";
import { chapters, chapterAt, timing } from "../mapping/chapters";

// Leave ray casting, saved observations and the editor out of the landing bundle.
type WorkshopType = typeof import("../mapping/Workshop").default;
function LabStage({
  lang,
  openFilm,
  filmOpen,
}: {
  lang: Lang;
  openFilm: (s: number) => void;
  filmOpen: boolean;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const [Workshop, ready] = useState<WorkshopType | null>(null);
  const [failed, mark] = useState(false);
  useLayoutEffect(() => {
    if (!Workshop || anchor.current === null) return;
    // Some engines already anchor the visible text. Compensate only for
    // the remaining movement, before the first paint of the live map.
    const dy = holder.current!.getBoundingClientRect().bottom - anchor.current;
    anchor.current = null;
    if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: "instant" });
  }, [Workshop]);
  useEffect(() => {
    let alive = true;
    let pending = 0;
    const load = () => {
      void import("../mapping/Workshop").then(
        (module) => {
          // A fast flick can pass the entire placeholder before the chunk
          // arrives. Never interrupt momentum to replace an offscreen map.
          let lastY: number | undefined;
          const reveal = () => {
            if (!alive) return;
            const bottom = holder.current!.getBoundingClientRect().bottom;
            if (bottom <= 0 && lastY !== scrollY) {
              lastY = scrollY;
              pending = window.setTimeout(reveal, 96);
              return;
            }
            if (bottom <= 0) anchor.current = bottom;
            ready(() => module.default);
          };
          reveal();
        },
        () => {
          if (alive) mark(true);
        },
      );
    };
    let observer: IntersectionObserver | undefined;
    if (location.hash === "#contributions" || !window.IntersectionObserver)
      load();
    else {
      observer = new IntersectionObserver(
        (entries) => {
          // Deep links and fast scrolls can deliver enter and exit together.
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer?.disconnect();
          load();
        },
        { rootMargin: "500px" },
      );
      observer.observe(holder.current!);
    }
    return () => {
      alive = false;
      clearTimeout(pending);
      observer?.disconnect();
    };
  }, []);
  return (
    <div ref={holder}>
      {Workshop ? (
        <Workshop lang={lang} openFilm={openFilm} filmOpen={filmOpen} />
      ) : (
        <div className="lab-loading" role="status">
          {failed ? (
            <button className="text-link" onClick={() => location.reload()}>
              {lang === "zh"
                ? "地图未载入，重新加载"
                : "Map unavailable. Reload page"}
            </button>
          ) : lang === "zh" ? (
            "正在载入交互地图…"
          ) : (
            "Loading the map…"
          )}
        </div>
      )}
    </div>
  );
}

function Go2Film({
  lang,
  at,
  onDismiss,
}: {
  lang: Lang;
  at: number;
  onDismiss: () => void;
}) {
  const z = lang === "zh";
  const clip = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [chapter, setChapter] = useState(chapterAt(at));
  const pending = useRef<number | null>(at);
  const [error, showError] = useState(false);
  useLayoutEffect(() => {
    const win = dialog.current!,
      player = clip.current!;
    const last = document.activeElement;
    document.querySelectorAll("video").forEach((v) => {
      if (v !== player) v.pause();
    });
    win.showModal();
    const detach = attachVideo(player, "go2-map", at, () => showError(true));
    return () => {
      detach();
      win.close();
      if (last instanceof HTMLElement) last.focus({ preventScroll: true });
    };
  }, [at]);
  function seek(t: number) {
    const player = clip.current;
    if (!player) return;
    setChapter(chapterAt(t));
    if (player.readyState > 0) {
      pending.current = null;
      player.currentTime = t;
    } else pending.current = t;
    void player.play().catch(() => {
      /* Native controls still allow playback. */
    });
  }
  return (
    <dialog
      className="mapping-film"
      ref={dialog}
      aria-labelledby="film-title"
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onDismiss();
      }}
    >
      <div className="film-inner">
        <div className="film-head">
          <h3 id="film-title">
            {z ? "Go2 室内建图与导航" : "Go2 indoor mapping and navigation"}
          </h3>
          <button
            type="button"
            aria-label={z ? "关闭影片" : "Close film"}
            onClick={onDismiss}
          >
            <X size={20} />
          </button>
        </div>
        <div className="film-layout">
          <div className="film-screen">
            <video
              ref={clip}
              className="mapping-player"
              aria-labelledby="film-title"
              controls
              playsInline
              autoPlay
              preload="metadata"
              poster="/images/compact/go2-map.webp"
              onLoadedMetadata={() => {
                if (pending.current !== null) seek(pending.current);
              }}
              onTimeUpdate={(e) => {
                if (pending.current === null)
                  setChapter(chapterAt(e.currentTarget.currentTime));
              }}
            >
              <track
                src="/videos/go2-map.en.vtt"
                kind="subtitles"
                srcLang="en"
                label="English"
                default={!z}
              />
              <track
                src="/videos/go2-map.zh.vtt"
                kind="captions"
                srcLang="zh"
                label="简体中文"
              />
            </video>
            {error && (
              <div className="film-retry">
                <span>{z ? "视频暂时无法加载" : "Video unavailable"}</span>
                <button
                  type="button"
                  onClick={() => {
                    showError(false);
                    pending.current = chapters[chapter].time;
                    clip.current?.load();
                  }}
                >
                  <RefreshCcw size={15} />
                  {z ? "重试" : "Retry"}
                </button>
                <a href="/videos/go2-map.mp4">
                  {z ? "直接播放" : "Open video"}
                </a>
              </div>
            )}
          </div>
          <div
            className="chapters"
            role="group"
            aria-label={z ? "影片章节" : "Film chapters"}
          >
            {chapters.map((ch, i) => (
              <button
                key={ch.time}
                type="button"
                aria-current={i === chapter ? "step" : undefined}
                onClick={() => seek(ch.time)}
              >
                <span>{timing(ch.time)}</span>
                {ch.label[lang]}
              </button>
            ))}
          </div>
        </div>
        <p>
          {chapter === 0
            ? z
              ? "实机导航 · 3 倍速。Go2 经走廊进入大厅，掉头后返回出发区域。"
              : "Hardware · 3× playback. Go2 travels down the corridor, turns in the lobby and returns."
            : z
              ? "仿真演示 · 在五张地图上各验证一条导航路线，全部到达终点，累计行走 33.83 米。"
              : "Simulation · Five routes on five maps reached their goals, covering 33.83 m in total."}
        </p>
      </div>
    </dialog>
  );
}

export function NavigationLab({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  const [at, show] = useState<number | null>(null);
  const preview = usePreview("go2-map");
  return (
    <section
      id="contributions"
      className="wrap block map-lab"
      aria-labelledby="map-lab-title"
    >
      <div className="studio-heading">
        <div className="lab-title">
          <div className="lab-signature">
            <External
              href="https://robonix.ai/"
              label={z ? "Robonix 官网" : "Robonix website"}
            >
              <img
                src="/images/robonix-logo.svg"
                alt="Robonix"
                width="104"
                height="26"
                loading="lazy"
              />
            </External>
            <span>Go2 &nbsp; / &nbsp; Map Lab</span>
          </div>
          <h2 id="map-lab-title">
            {z ? "室内建图与导航" : "Indoor mapping and navigation"}
          </h2>
          <p>
            {z
              ? "我为 Go2 接入定位和导航，开发了 Robonix 栅格编辑器。试着移走柜子，再规划一条路。"
              : "I integrated Go2 localization and navigation and built the Robonix grid editor. Move a cabinet, then replan the route."}
          </p>
        </div>
        <button
          className="film-preview"
          {...preview}
          type="button"
          onClick={() => show(0)}
          aria-haspopup="dialog"
        >
          <span className="film-cover">
            <img
              src="/images/compact/go2-map.webp"
              alt=""
              width="1280"
              height="720"
              loading="lazy"
            />
            <i>
              <Play fill="currentColor" size={18} />
            </i>
          </span>
          <span className="film-caption">
            <Film size={15} />
            {z ? "实机与仿真演示" : "Hardware and simulation"}
            <time dateTime="PT2M59S">02:59</time>
          </span>
        </button>
      </div>
      <LabStage lang={lang} openFilm={show} filmOpen={at !== null} />
      <div className="lab-sources">
        <External
          href="https://github.com/syswonder/service-map-rbnx"
          className="text-link"
        >
          {z ? "Robonix 地图服务" : "Robonix Map Service"}{" "}
          <ExternalLink size={14} />
        </External>
        <External
          href="https://github.com/syswonder/service-map-rbnx/pull/40"
          className="text-link"
        >
          {z ? "我开发的栅格编辑器" : "My occupancy-grid editor"}{" "}
          <ExternalLink size={14} />
        </External>
      </div>
      {at !== null && (
        <Go2Film lang={lang} at={at} onDismiss={() => show(null)} />
      )}
    </section>
  );
}
