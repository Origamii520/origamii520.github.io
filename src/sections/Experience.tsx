import { useState } from "react";
import { BookOpen, ChevronRight, Plus } from "lucide-react";
import { roles } from "../data/profile";
import type { Lang } from "../data/projects";
import { External, GitHub, Seal } from "../components/Identity";
import { HeroShowcase } from "../components/HeroShowcase";

export function Experience({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  const [index, setIndex] = useState(0);
  const robot = roles[index];
  return (
    <section className="wrap block" id="experience">
      <div className="section-title">
        <p className="kicker">{z ? "Experience" : "On hardware"}</p>
        <h2>{z ? "实习与开源" : "Experience"}</h2>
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
              ? "机器人软件实习生 · 端侧软件"
              : "Robotics Software Intern · On-device Systems"}
          </h4>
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
          <div
            id="platform-story"
            className="prose"
            aria-live="polite"
            aria-atomic="true"
          >
            <h5>{robot.title[lang]}</h5>
            <p>{robot.desc[lang]}</p>
            <p>{robot.extra[lang]}</p>
            <span className="tools">{robot.tools.join("  /  ")}</span>
          </div>
          <details className="integration">
            <summary>
              {z
                ? "导航状态查询 · ROS 2 与 MCP"
                : "Navigation status via ROS 2 and MCP"}
              <Plus size={17} />
            </summary>
            <p>
              {z
                ? "我把 ROS 2 中的导航状态接入 MCP 查询工具，并在隔离环境中用客户端发起请求，核对返回信息。这项验证覆盖查询接口，实机持续导航需要单独测试。"
                : "I exposed ROS 2 navigation status through an MCP tool and checked the responses using a client in an isolated environment. This verified the query interface. Sustained navigation on hardware requires a separate test."}
            </p>
          </details>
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
            <img
              key={robot.id}
              alt={robot.name}
              src={"/images/" + robot.id + ".webp"}
              width={1536}
              height={index ? 1020 : 959}
              loading="lazy"
            />
            <span>
              <ChevronRight size={21} />
            </span>
          </button>
          <External href={robot.url} className="credit">
            <BookOpen size={14} />
            {z ? "图片与产品介绍 · 千寻智能" : "Image and product · Spirit AI"}
          </External>
        </div>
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
              <GitHub size={17} />
              {z ? "导航调试与合并记录" : "Navigation notes and pull requests"}
            </a>
          </div>
        </div>
        <HeroShowcase lang={lang} />
      </article>
    </section>
  );
}
