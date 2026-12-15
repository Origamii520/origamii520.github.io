import { useRef, useState } from "react";
import { Award, Check, ChevronUp, Copy, Mail, Plus } from "lucide-react";
import { Crane, External, GitHub, Seal } from "../components/Identity";
import { research } from "../data/research";
import { profile, skills, honors, education } from "../data/profile";
import type { Lang } from "../data/projects";

function Contact({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  const [message, setMessage] = useState<"copied" | "manual" | null>(null);
  const address = useRef<HTMLAnchorElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setMessage("copied");
    } catch {
      if (address.current) {
        const range = document.createRange();
        range.selectNodeContents(address.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setMessage("manual");
    }
  };
  return (
    <section id="contact" className="contact">
      <div className="wrap">
        <div className="contact-body">
          <div>
            <p className="kicker">{z ? "Contact" : "Contact me"}</p>
            <h2>{z ? "保持联系" : "Get in touch"}</h2>
            <p>
              {z
                ? "欢迎聊聊机器人、嵌入式系统和开源项目。"
                : "I’d love to hear from you about robotics, embedded systems or open source."}
            </p>
          </div>
          <div>
            <div className="mail-line">
              <a
                className="email"
                ref={address}
                href={"mailto:" + profile.email}
              >
                {profile.email}
              </a>
              <button
                className="icon-button copy"
                type="button"
                onClick={copy}
                aria-label={z ? "复制邮箱" : "Copy email"}
                title={z ? "复制邮箱" : "Copy email"}
              >
                {message === "copied" ? (
                  <Check size={18} />
                ) : (
                  <Copy size={18} />
                )}
              </button>
            </div>
            <div aria-live="polite" className="feedback">
              {message === "copied"
                ? z
                  ? "邮箱已复制"
                  : "Email copied"
                : message === "manual"
                  ? z
                    ? "请复制选中的邮箱地址"
                    : "Copy the selected email address"
                  : ""}
            </div>
            <div className="contact-links">
              <a className="text-link" href={"mailto:" + profile.email}>
                <Mail size={18} />
                {z ? "写邮件" : "Send email"}
              </a>
              <External href={profile.github} className="text-link">
                <GitHub size={17} /> Origamii520
              </External>
            </div>
          </div>
        </div>
        <footer>
          <a
            href="#home"
            className="brand"
            aria-label={z ? "Origamii · 返回首页" : "Origamii · Home page"}
          >
            <Crane /> <span>Origamii</span>
          </a>
          <span>© {new Date().getFullYear()} Xiuqi Zhang</span>
          <a className="text-link" href="#home">
            {z ? "回到顶部" : "Back to top"} <ChevronUp size={16} />
          </a>
        </footer>
      </div>
    </section>
  );
}

export function Background({ lang }: { lang: Lang }) {
  const z = lang === "zh";
  return (
    <>
      <section id="research" className="wrap block research">
        <div className="section-title">
          <p className="kicker">{z ? "Research" : "Selected studies"}</p>
          <h2>{z ? "研究与创新" : "Research"}</h2>
        </div>
        <div className="research-list">
          {research.map((r) => (
            <article key={r.id} id={"research-" + r.id} className="paper">
              <div>
                <h3>{r.id === "ink" && !z ? "E-Ink" : r.title}</h3>
                <span className="status">{r.status[lang]}</span>
              </div>
              <div>
                <h4>{r.full}</h4>
                <p>
                  <b>{r.role[lang]}</b> · {r.text[lang]}
                </p>
                <span className="tools">{r.tags.join("  /  ")}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="about-area" id="about">
        <div className="wrap block">
          <div className="about">
            <div className="portrait-link">
              <img
                src="/images/xiuqi-portrait.webp"
                alt={z ? "张修齐个人照片" : "Portrait of Xiuqi Zhang"}
                width="360"
                height="545"
                loading="lazy"
              />
            </div>
            <div className="about-copy">
              <div className="section-title">
                <p className="kicker">{z ? "About me" : "Profile"}</p>
                <h2>{z ? "关于我" : "About me"}</h2>
              </div>
              <div className="prose">
                {profile.about.map((p) => (
                  <p key={p.en}>{p[lang]}</p>
                ))}
              </div>
            </div>
          </div>
          <div className="about-lower">
            <div className="schools">
              <h3>{z ? "教育与科研" : "Education and research"}</h3>
              {education.map((e) => (
                <div key={e.mark} id={e.mark} className="education">
                  <Seal lang={lang} name={e.mark} />
                  <div>
                    <h4>{e.name[lang]}</h4>
                    <span className="period">{e.date[lang]}</span>
                    <p>{e.note[lang]}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="credentials">
              <h3>{z ? "荣誉与奖项" : "Honors and awards"}</h3>
              <ul className="honors">
                {honors.map((h) => (
                  <li key={h.en}>
                    <Award size={18} />
                    {h[lang]}
                  </li>
                ))}
              </ul>
              <details id="skills">
                <summary>
                  {z ? "技术栈" : "Skills and tools"}
                  <Plus size={19} />
                </summary>
                {skills.map((s) => (
                  <div key={s.title.en} className="skill">
                    <h4>{s.title[lang]}</h4>
                    <p>{s.items.join(" · ")}</p>
                  </div>
                ))}
              </details>
            </div>
          </div>
        </div>
      </section>
      <Contact lang={lang} />
    </>
  );
}
