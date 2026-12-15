import { c } from "./projects";
export const research = [
  {
    id: "frame",
    title: "FRAME",
    full: "Criticality-Aware RoI Batch Scheduling for Real-Time Embedded GPU Perception",
    status: c("已投稿 · EMSOFT 2026", "Submitted · EMSOFT 2026"),
    role: c("核心参与成员", "Core research contributor"),
    text: c(
      "我参与设计在线调度与图像缩放策略，按感兴趣区域（RoI）的大小和任务关键度组织批处理。在论文报告的高负载实验配置下，截止时间错失率最多降低了 65%。",
      "Contributed to online RoI batch scheduling and resizing strategies that reconcile variable RoI sizes, task criticality and hard deadlines. Deadline misses were reduced by up to 65% in the reported high-load experimental configurations.",
    ),
    tags: ["C++", "Python", "Jetson Orin", "Real-Time Systems"],
  },
  {
    id: "aios",
    title: "Embedded AIOS",
    full: "System Architecture and Orchestration in Embedded AIOS: A Survey",
    status: c(
      "英文稿基本完成 · 拟投 JSA / ACM TECS",
      "Manuscript largely complete · intended for JSA / ACM TECS",
    ),
    role: c("第一作者", "First author"),
    text: c(
      "从硬件抽象、模型执行到智能体运行时，我梳理了嵌入式 AI 系统如何分配计算资源、调度任务并管理上下文。",
      "I survey how embedded AI systems allocate resources, schedule tasks and manage context across hardware abstractions, model execution and agent runtimes.",
    ),
    tags: ["AI Runtime", "Embedded AI", "System Architecture"],
  },
  {
    id: "ink",
    title: "水墨丹青 / E-Ink",
    full: "Connected E-Ink Information Display System",
    status: c(
      "国家级大创结项 · 2024.11—2026.04",
      "Completed national undergraduate innovation project · 2024.11–2026.04",
    ),
    role: c("项目负责人", "Project lead"),
    text: c(
      "我负责 ESP 终端与 SPI 屏幕刷新、基于 Node.js 的管理页面和华为云 IoTDA 接入。项目获全国大学生物联网设计竞赛全国总决赛二等奖，取得两项电子纸系统相关软件著作权。",
      "Led ESP device integration, SPI display updates, Node.js/Web management and Huawei Cloud IoTDA connectivity. The project received second prize in the national IoT design competition finals and two e-paper software copyright registrations.",
    ),
    tags: ["ESP", "SPI", "Node.js", "IoTDA"],
  },
];
