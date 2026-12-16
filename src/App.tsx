import { useLayoutEffect, useRef, useState } from "react";
import {
  CirclePlay,
  Globe2,
  Mail,
  Menu,
  Moon,
  Mouse,
  Sun,
  X,
} from "lucide-react";
import { profile } from "./data/profile";
import type { Lang } from "./data/projects";
import { Projects } from "./sections/Projects";
import { NavigationLab } from "./sections/NavigationLab";
import { Experience } from "./sections/Experience";
import { Background } from "./sections/Background";
import { Companion } from "./components/Companion";
import { Crane, External, GitHub } from "./components/Identity";

const nav = [
  ["home", "首页", "Home"],
  ["experience", "经历", "Experience"],
  ["projects", "项目", "Projects"],
  ["contributions", "建图实验室", "Map Lab"],
  ["research", "研究", "Research"],
  ["about", "关于", "About"],
  ["contact", "联系", "Contact"],
] as const;

function initialLanguage(): Lang {
  try {
    return localStorage.getItem("lang") === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}
function daylight(now = new Date()) {
  const h = now.getHours();
  const light = h >= 8 && h < 20;
  const next = new Date(now);
  // Calendar time also handles local DST changes during the night.
  next.setHours(h < 8 ? 8 : light ? 20 : 32, 0, 0, 0);
  return { theme: light ? "light" : "dark", next: +next };
}

function useDaylight() {
  const [{ theme: initial, next }] = useState(() => daylight());
  const [theme, setTheme] = useState(initial);
  useLayoutEffect(() => {
    let edge = next;
    let timer: number;
    const sync = () => {
      clearTimeout(timer);
      const now = new Date();
      const cycle = daylight(now);
      // A manual override survives focus changes within this same interval.
      if (edge !== cycle.next) setTheme(cycle.theme);
      edge = cycle.next;
      timer = window.setTimeout(sync, Math.max(1, edge - +now));
    };
    const resume = () => {
      if (!document.hidden) sync();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) setTheme(daylight().theme);
      sync();
    };
    sync();
    window.addEventListener("pageshow", restored);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [next]);
  return [theme, setTheme] as const;
}

function useSection() {
  const [current, setCurrent] = useState<string>("home");
  const [scrolled, setScrolled] = useState(false);
  useLayoutEffect(() => {
    const sections = nav.map(([id]) => document.getElementById(id)!);
    let offsets: number[] = [],
      bottom = 0,
      last = "home",
      past = false;
    function track() {
      const y = window.scrollY;
      const line = y + Math.min(230, window.innerHeight * 0.34);
      let section: string = "home";
      for (let i = 0; i < sections.length; i++)
        if (offsets[i] < line) section = sections[i].id;
      if (y + innerHeight >= bottom - 4) section = "contact";
      if (last !== section) setCurrent((last = section));
      if (past !== y > 18) setScrolled((past = y > 18));
    }
    // Keep layout reads out of the scroll handler. A section can resize
    // independently as a panel, font or the workshop finishes loading.
    function measure() {
      offsets = sections.map((el) => el.getBoundingClientRect().top + scrollY);
      bottom = document.documentElement.scrollHeight;
      track();
    }
    const resize = new ResizeObserver(measure);
    for (const el of [...sections, document.body]) resize.observe(el);
    measure();
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", measure);
      resize.disconnect();
    };
  }, []);
  return { current, scrolled };
}

export default function App({ snapshot = false }: { snapshot?: boolean }) {
  const [first, adopt] = useState(snapshot);
  const [locale, setLang] = useState<Lang>(initialLanguage);
  const lang = first ? "zh" : locale;
  useLayoutEffect(() => {
    adopt(false);
    document.getElementById("root")?.setAttribute("data-mounted", "");
    document.dispatchEvent(new Event("portfolio:mounted"));
  }, []);
  const [theme, setTheme] = useDaylight();
  const [menu, setMenu] = useState(false);

  const { current, scrolled } = useSection();
  const toggle = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const z = lang === "zh",
    dark = !first && theme === "dark";
  useLayoutEffect(() => {
    if (first) return;
    document.documentElement.lang = z ? "zh-CN" : "en";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#050f21" : "#ffffff");
    document.title = z
      ? "张修齐 Xiuqi Zhang · 机器人系统与嵌入式 AI"
      : "Xiuqi Zhang · Robotics & Systems";
    try {
      localStorage.setItem("lang", lang);
    } catch {
      /* Restricted storage is optional. */
    }
  }, [dark, lang, theme, z, first]);
  useLayoutEffect(() => {
    const close = () => setMenu(false);
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        toggle.current?.getAttribute("aria-expanded") === "true"
      ) {
        close();
        toggle.current.focus();
      }
    };
    const outside = (e: Event) => {
      if (e.target instanceof HTMLElement && !e.target.closest("header"))
        close();
    };
    const desktop = matchMedia("(min-width: 861px)");
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    const hash = location.hash.slice(1);
    if (hash)
      document.getElementById(hash)?.scrollIntoView({ behavior: "instant" });
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  return (
    <>
      <a className="skip" href="#main">
        {z ? "跳转到正文" : "Skip to content"}
      </a>
      <header
        className={(scrolled ? "scrolled " : "") + (menu ? "expanded" : "")}
      >
        <div className="wrap masthead">
          <a
            className="brand"
            aria-label={z ? "Origamii · 返回首页" : "Origamii · Back to top"}
            href="#home"
            onClick={() => {
              setMenu(false);
            }}
          >
            <Crane />
            <span>Origamii</span>
          </a>
          <nav
            className={menu ? "open" : ""}
            id="nav"
            aria-label={z ? "主导航" : "Main navigation"}
          >
            {nav.map(([id, zh, en]) => (
              <a
                key={id}
                ref={id === "home" ? firstLink : undefined}
                href={"#" + id}
                aria-current={current === id ? "location" : undefined}
                onClick={() => setMenu(false)}
              >
                {z ? zh : en}
              </a>
            ))}
          </nav>
          <div className="toolbar">
            <button
              className="locale"
              type="button"
              onClick={() => setLang(z ? "en" : "zh")}
              aria-label={z ? "EN — Switch to English" : "切换为中文"}
            >
              <Globe2 size={17} />
              {z ? "EN" : "中文"}
            </button>
            <span className="divider" />
            <button
              type="button"
              className="icon-button theme"
              onClick={() => setTheme(dark ? "light" : "dark")}
              aria-label={z ? "切换明暗主题" : "Toggle color theme"}
              title={
                dark
                  ? z
                    ? "切换至浅色"
                    : "Light mode"
                  : z
                    ? "切换至深色"
                    : "Dark mode"
              }
            >
              {dark ? <Sun size={20} /> : <Moon size={19} />}
            </button>
            <button
              type="button"
              className="icon-button mobile"
              ref={toggle}
              aria-controls="nav"
              aria-expanded={menu}
              onClick={(e) => {
                if (!menu && !e.detail)
                  requestAnimationFrame(() => firstLink.current?.focus());
                setMenu(!menu);
              }}
              aria-label={
                z ? (menu ? "收起菜单" : "展开导航菜单") : "Toggle navigation"
              }
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        <section id="home" className="hero">
          <div className="landscape" aria-hidden="true" />
          <div className="wrap opening">
            <div className="hero-copy">
              <p className="kicker">Robotics &amp; Systems</p>
              <div className="identity">
                <a
                  href="#about"
                  className="hero-portrait"
                  aria-label={z ? "关于张修齐" : "About Xiuqi Zhang"}
                >
                  <img
                    src="/images/xiuqi-portrait.webp"
                    srcSet="/images/compact/xiuqi-portrait.webp 216w, /images/xiuqi-portrait.webp 360w"
                    sizes="(max-width: 720px) 22vw, (max-width: 1100px) 110px, 150px"
                    alt={z ? "张修齐" : "Xiuqi Zhang"}
                    width="360"
                    height="545"
                    fetchPriority="high"
                  />
                </a>
                <h1>
                  <span>{profile.name[lang]}</span>
                  <em lang={z ? "en" : "zh-CN"}>
                    {z ? "Xiuqi Zhang" : "张修齐"}
                  </em>
                </h1>
              </div>
              <div className="intro">
                <p>
                  {z
                    ? "机器人系统软件与嵌入式 AI"
                    : "Robotics software and embedded AI"}
                </p>
                <div className="affiliations">
                  <a
                    href="#experience"
                    title={
                      z
                        ? "千寻智能 · 端侧软件"
                        : "Spirit AI · On-device systems"
                    }
                  >
                    {z ? "千寻智能" : "Spirit AI"}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a
                    href="#pku"
                    title={
                      z
                        ? "北京大学 · 硕士推免录取，2027 年 9 月入学"
                        : "Peking University · Admitted for September 2027"
                    }
                  >
                    {z ? "北京大学" : "Peking University"}
                  </a>
                  <span aria-hidden="true">·</span>
                  <a href="#robonix">Robonix</a>
                </div>
              </div>
              <div className="actions">
                <a className="button primary" href="#projects">
                  <CirclePlay size={19} />
                  {z ? "查看项目" : "View projects"}
                </a>
                <External className="button secondary" href={profile.github}>
                  <GitHub size={19} />
                  GitHub
                </External>
                <a
                  className="icon-button direct"
                  href="#contact"
                  title={z ? "联系我" : "Get in touch"}
                  aria-label={z ? "联系我" : "Get in touch"}
                >
                  <Mail size={21} />
                </a>
              </div>
            </div>
            <Companion />
            <a href="#experience" className="explore">
              <Mouse size={19} />
              {z ? "向下探索" : "Scroll to explore"}
            </a>
          </div>
        </section>
        <Experience lang={lang} />
        <Projects lang={lang} snapshot={snapshot} />
        <NavigationLab lang={lang} />
        <Background lang={lang} />
      </main>
    </>
  );
}
