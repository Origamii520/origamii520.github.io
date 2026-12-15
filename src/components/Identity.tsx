import type { ReactNode } from "react";
import type { Lang } from "../data/projects";

export function Crane() {
  return (
    <svg className="crane" aria-hidden="true" viewBox="0 0 44 36">
      <path fill="#4369fb" d="M1 14 11 10 20 19 17 25 10 13Z" />
      <path fill="#193dc2" d="M10 13 20 19 17 25Z" />
      <path fill="#789aff" className="back-wing" d="M17 21 12 2 31 18 24 29Z" />
      <path fill="#1944dd" d="M16 23 43 15 26 32Z" />
      <path fill="#2655ff" className="front-wing" d="M17 23 36 1 26 32Z" />
      <path fill="#132e9c" d="M17 23 26 32 21 34Z" />
    </svg>
  );
}

// GitHub mark from Simple Icons, used for outbound repository links.
export function GitHub({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      viewBox="0 0 24 24"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function External({
  href,
  children,
  className,
  label,
  title,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  label?: string;
  title?: string;
}) {
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={title}
    >
      {children}
    </a>
  );
}

export function Seal({ name, lang }: { name: keyof typeof marks; lang: Lang }) {
  const [file, url, zh, en] = marks[name];
  const text = lang === "zh" ? zh : en;
  return (
    <External
      className={"school-seal " + name}
      href={url}
      label={text}
      title={text}
    >
      <img
        src={"/images/" + file}
        loading="lazy"
        alt=""
        width={name === "robonix" ? 96 : 46}
        height="46"
        decoding="async"
      />
    </External>
  );
}

const marks = {
  spirit: [
    "compact/spirit-ai.webp",
    "https://www.spirit-ai.com/",
    "千寻智能官网",
    "Spirit AI website",
  ],
  syswonder: [
    "compact/syswonder-logo.webp",
    "https://syswonder.org/",
    "Syswonder 开源社区",
    "Syswonder community",
  ],
  robonix: [
    "robonix-logo.svg",
    "https://robonix.ai/",
    "Robonix 官网",
    "Robonix website",
  ],
  neu: [
    "compact/neu-logo.webp",
    "https://www.neu.edu.cn/",
    "东北大学官网",
    "Northeastern University website",
  ],
  lab: [
    "compact/neu-logo.webp",
    "https://www.neu.edu.cn/kxyj/yjjg.htm",
    "依托单位 · 东北大学研究机构名录",
    "Host institution · NEU research directory",
  ],
  pku: [
    "compact/pku-logo.webp",
    "https://www.pku.edu.cn/",
    "北京大学官网",
    "Peking University website",
  ],
};
