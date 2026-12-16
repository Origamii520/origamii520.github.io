import { useState, useLayoutEffect, useRef } from "react";
import {
  BookOpen,
  ChevronRight,
  Map,
  Layers,
  Cable,
  Network,
  PackageCheck,
} from "lucide-react";
import { roles, engineering } from "../data/profile";
import type { Lang } from "../data/projects";
import { External, Seal } from "../components/Identity";
import { HeroShowcase } from "../components/HeroShowcase";

const examples = [Cable, Layers, Network, PackageCheck];

function Fieldwork({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  const [topic, choose] = useState(0);
  const current = engineering[topic];
  return (
    <div className="fieldwork">
      <div
        className="field-options"
        role="group"
        aria-label={z ? "工程实践" : "Engineering notes"}
      >
        {engineering.map((item, i) => {
          const Glyph = examples[i];
          return (
            <button
              type="button"
              key={item.name.en}
              aria-pressed={topic === i}
              aria-controls="field-story"
              onClick={() => choose(i)}
            >
              <Glyph size={18} />
              {item.name[lang]}
              <ChevronRight className="open-field" size={15} />
            </button>
          );
        })}
      </div>
      <div id="field-story" aria-live="polite">
        <div key={topic} className="prose reveal-content">
          <h5>{current.title[lang]}</h5>
          <p>{current.text[lang]}</p>
          <small>{current.outcome[lang]}</small>
        </div>
      </div>
    </div>
  );
}

function Model({ n, active }: { n: number; active: boolean }) {
  const item = roles[n];
  const [loaded, setLoaded] = useState(false);
  const [fallback, setFallback] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    let live = true;
    const reveal = () => {
      if (!image.naturalWidth) {
        setFallback(true);
        return;
      }
      void image
        .decode()
        .catch(() => {})
        .then(() => {
          if (live && image.naturalWidth) setLoaded(true);
        });
    };
    if (image.complete) reveal();
    else image.addEventListener("load", reveal, { once: true });
    return () => {
      live = false;
      image.removeEventListener("load", reveal);
    };
  }, [fallback]);
  return (
    <span
      aria-hidden={!active}
      className={
        "model-render " +
        item.id +
        (active ? " visible-model" : "") +
        (loaded ? " rendered" : "")
      }
    >
      <img
        key={fallback ? "original" : "responsive"}
        alt={item.name}
        src={"/images/" + item.id + (fallback ? ".webp" : "-1080.webp")}
        srcSet={
          fallback
            ? undefined
            : "/images/" +
              item.id +
              "-640.webp 640w, /images/" +
              item.id +
              "-1080.webp 1080w"
        }
        onError={() => {
          setLoaded(false);
          setFallback(true);
        }}
        sizes="(max-width: 490px) 126vw, (max-width: 720px) 92vw, (max-width: 1080px) 57vw, 755px"
        width={1536}
        height={n === 1 ? 1020 : 959}
        loading="eager"
        decoding="async"
        fetchPriority="low"
        ref={imageRef}
      />
    </span>
  );
}

export function Experience({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  const [index, setIndex] = useState(0);
  const robot = roles[index];
  return (
    <section className="wrap block" id="experience">
      <div className="section-title">
        <p className="kicker">{z ? "Experience" : "On hardware"}</p>
        <h2>{z ? "工程经历与开源" : "Experience"}</h2>
      </div>
      <article className="story spirit-story">
        <div className="story-body">
          <div className="institution">
            <Seal name="spirit" lang={lang} />
            <div>
              <h3>
                <External href="https://www.spirit-ai.com/">
                  {z ? "千寻智能" : "Spirit AI"}
                </External>
                {z && <span>Spirit AI</span>}
              </h3>
              <time dateTime="2026-11-11">
                {z ? "2026.11.11 — 至今" : "Nov 11, 2026 — Present"}
              </time>
            </div>
          </div>
          <h4>
            {z
              ? "机器人软件 · 端侧系统与中间件"
              : "Robotics Software · On-device Systems"}
          </h4>
          <div className="prose remit">
            <p>
              {z
                ? "我负责 Moz1、Moz2 的传感器适配与端侧接口，和硬件、驱动团队及合作企业联调，向导航、数采和应用团队交付可直接订阅的数据。"
                : "I integrate sensors and middleware on Moz1 and Moz2. I work with hardware engineers, driver teams and partner companies to deliver data streams for navigation, recording and applications."}
            </p>
          </div>
          <div
            className="switcher"
            role="group"
            aria-label={z ? "切换机器人平台" : "Choose a robot"}
          >
            {roles.map((item, i) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={i === index}
                aria-controls="platform-story"
                onClick={() => setIndex(i)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <div id="platform-story" className="prose" aria-live="polite">
            <div className="reveal-content" key={index}>
              <h5>{robot.title[lang]}</h5>
              <p>{robot.desc[lang]}</p>
              <p>{robot.extra[lang]}</p>
              <span className="tools">{robot.tools.join("  /  ")}</span>
            </div>
          </div>
        </div>
        <div className={"machine " + robot.id}>
          <span className="model-name" aria-hidden="true">
            {robot.name}
          </span>
          <button
            type="button"
            className="switch-machine"
            aria-label={(z ? "切换到 " : "Show ") + roles[1 - index].name}
            onClick={() => setIndex(1 - index)}
          >
            {roles.map((item, i) => (
              <Model key={item.id} n={i} active={index === i} />
            ))}
            <span className="machine-next">
              <ChevronRight size={21} />
            </span>
          </button>
          <External href={robot.url} className="credit">
            <BookOpen size={14} />
            {z ? "图片与产品介绍 · 千寻智能" : "Image and product · Spirit AI"}
          </External>
        </div>
        <Fieldwork lang={lang} />
      </article>
      <article id="robonix" className="story community">
        <div className="story-body">
          <div className="institution">
            <Seal name="syswonder" lang={lang} />
            <div>
              <h3>
                <External href="https://syswonder.org/">Syswonder</External>
                <Seal name="robonix" lang={lang} />
              </h3>
              <time dateTime="2026-07">
                {z ? "2026.07 — 至今" : "Jul 2026 — Present"}
              </time>
            </div>
          </div>
          <h4>
            {z
              ? "开源开发者 · Unitree Go2 项目维护者"
              : "Open-source developer · Unitree Go2 maintainer"}
          </h4>
          <div className="prose">
            <p>
              {z
                ? "我在 Robonix 社区为宇树 Go2 适配底盘、相机与激光雷达，让机器狗听懂中文地点指令，沿地图自主导航，再返回起点。"
                : "I integrate the Unitree Go2 chassis, cameras and lidar with Robonix. The quadruped can navigate to a named place on a map from a spoken Chinese command and return to its starting point."}
            </p>
            <p>
              {z
                ? "我也参与了视觉跟随、运动技能封装和 MuJoCo 仿真，方便在接触真机前复现场景、调试接口。"
                : "I also work on visual following, callable motion skills and MuJoCo environments for testing interfaces and reproducing scenarios before hardware trials."}
            </p>
            <a className="text-link" href="#contributions">
              <Map size={17} />
              {z ? "体验 Go2 建图与导航" : "Try Go2 mapping and navigation"}
            </a>
          </div>
        </div>
        <HeroShowcase lang={lang} />
      </article>
    </section>
  );
}
