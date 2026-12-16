import { useLayoutEffect, useState } from "react";
import {
  BookOpen,
  Box,
  Code2,
  GitPullRequest,
  Navigation,
  Plus,
  ScanFace,
  AudioLines,
} from "lucide-react";
import { c, projects, type Lang } from "../data/projects";
import { research } from "../data/research";
import { prime } from "../playback";
import { VideoDemo } from "../components/VideoDemo";
import { External, GitHub } from "../components/Identity";

const filters = [
  ["All", "全部", "All work"],
  ["Robotics", "机器人", "Robotics"],
  ["Systems", "系统", "Systems"],
  ["Research", "研究", "Research"],
] as const;
const glyphs = [Navigation, ScanFace, Box, AudioLines];
const documents = [
  c("软件包目录", "Package catalog"),
  c("上游模型", "Upstream model"),
  c("仿真文档", "Simulation docs"),
  c("技能文档", "Skill docs"),
];

function hashProject() {
  return projects.findIndex((p) => location.hash === "#project-" + p.id);
}

export function Projects({
  lang,
  snapshot,
}: {
  lang: Lang;
  snapshot?: boolean;
}) {
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState(() =>
    snapshot ? 0 : Math.max(0, hashProject()),
  );
  const project = projects[active];
  const z = lang === "zh";
  useLayoutEffect(() => {
    const jump = () => {
      const idx = hashProject();
      if (idx === -1) return;
      setFilter("All");
      setActive(idx);
      document
        .getElementById("projects")
        ?.scrollIntoView({ behavior: "instant" });
    };
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, []);
  function choose(i: number) {
    setActive(i);
    history.replaceState(null, "", "#project-" + projects[i].id);
  }
  function select(key: string) {
    setFilter(key);
    if (key === "Research") {
      history.replaceState(null, "", "#projects");
    } else if (key !== "All" && project.category !== key) {
      choose(projects.findIndex((p) => p.category === key));
    }
  }

  return (
    <section id="projects" className="projects">
      <div className="wrap block">
        <div className="section-title">
          <div>
            <p className="kicker">{z ? "Selected projects" : "Engineering"}</p>
            <h2>{z ? "项目演示" : "Selected projects"}</h2>
          </div>
          <div
            className="filters switcher"
            role="group"
            aria-label={z ? "项目分类" : "Project category"}
          >
            {filters.map(([key, zh, en]) => (
              <button
                type="button"
                key={key}
                aria-pressed={filter === key}
                onClick={() => select(key)}
              >
                {z ? zh : en}
              </button>
            ))}
          </div>
        </div>
        {filter === "Research" ? (
          <div className="studies">
            {research.map((r) => (
              <article key={r.id}>
                <a href={"#research-" + r.id}>
                  <span className="status">{r.status[lang]}</span>
                  <h3>{!z && r.id === "ink" ? "E-Ink" : r.title}</h3>
                  <p>{r.full}</p>
                  <span className="text-link">
                    <BookOpen size={16} />
                    {z ? "研究详情" : "Research details"}
                  </span>
                </a>
              </article>
            ))}
          </div>
        ) : (
          <div className="cinema">
            <div className="player">
              <VideoDemo
                key={project.id}
                title={project.title[lang]}
                id={project.id}
                source={project.source}
                lang={lang}
              />
            </div>
            <div
              className="playlist"
              role="group"
              aria-label={z ? "选择演示" : "Choose demo"}
            >
              {projects.map((p, i) => {
                if (filter !== "All" && filter !== p.category) return null;
                const Glyph = glyphs[i];
                return (
                  <article key={p.id} className="project">
                    <button
                      type="button"
                      className="clip"
                      onPointerEnter={() => prime(p.id)}
                      onFocus={() => prime(p.id)}
                      onPointerDown={() => prime(p.id)}
                      aria-controls="case"
                      aria-pressed={active === i}
                      onClick={() => choose(i)}
                    >
                      <span className="clip-icon">
                        <Glyph size={22} />
                      </span>
                      <span>
                        <strong>{p.title[lang]}</strong>
                        <small>{p.system}</small>
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>
            <div id="case" key={project.id} className="case">
              <div className="work-description" aria-live="polite">
                <p className="role">{project.role[lang]}</p>
                <h3>{project.title[lang]}</h3>
                <p id="demo-description">{project.summary[lang]}</p>
                <details>
                  <summary>
                    {z ? "工程细节与验证" : "Implementation and testing"}
                    <Plus size={18} />
                  </summary>
                  <p>{project.details[lang]}</p>
                </details>
              </div>
              <div className="evidence">
                <h4>{z ? "代码与资料" : "Code and resources"}</h4>
                <External href={project.patch} className="text-link">
                  <GitPullRequest size={17} />
                  {z ? "我的代码贡献" : "My contribution"}{" "}
                  <span>#{project.patch.split("/").pop()}</span>
                </External>
                <External href={project.source} className="text-link">
                  <GitHub size={17} />
                  {z ? "项目仓库" : "Repository"}
                </External>
                <External href={project.docs} className="text-link">
                  <BookOpen size={17} />
                  {documents[active][lang]}
                </External>
                <div className="tools">
                  <Code2 size={16} />
                  {project.stack.join(" · ")}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
