import { c } from "./projects";
export const profile = {
  name: c("张修齐", "Xiuqi Zhang"),
  github: "https://github.com/Origamii520",
  email: "zxq13204030517@163.com",
  about: [
    c(
      "我在东北大学计算机科学与工程学院读物联网工程。最初研究嵌入式 GPU 如何按时处理图像，后来开始给四足机器人接传感器、做导航。我关心的是，算法接入实机后能否按预期运行。",
      "I study Internet of Things Engineering at Northeastern University in China. My work started with scheduling vision tasks on embedded GPUs. I went on to integrate sensors and navigation on quadrupeds, testing how algorithms behave once they reach real hardware.",
    ),
    c(
      "我喜欢追踪一条指令落到硬件上的全过程。从相机拍到一帧图像，到机器人决定下一步往哪走，中间每个环节都值得在实机上验证。",
      "I like to follow a command all the way to the hardware. Between a camera capturing a frame and a robot choosing its next step, there’s a lot to test on the machine itself.",
    ),
  ],
};
export const roles = [
  {
    id: "moz1",
    name: "Moz1",
    title: c("相机适配与雷达接入", "Camera integration and lidar"),
    desc: c(
      "我为不同配置的 Moz1 适配多路相机，把采集端口与实际安装位置逐一对应。部署后，通过 ROS 2 检查每路画面的内容、尺寸和时间戳。",
      "I adapted the camera software for different Moz1 configurations, matching each input to its physical position. After deployment I checked the content, dimensions and timestamps of each stream in ROS 2.",
    ),
    extra: c(
      "补充激光雷达的开机启动流程，排查订阅端丢包，在导航运行环境中验证点云和 IMU 数据。",
      "I added automatic startup for lidar, investigated dropped packets at the subscriber and checked point clouds and IMU data in the navigation runtime.",
    ),
    tools: ["Linux", "C++", "ROS 2", "LiDAR"],
    url: "https://www.spirit-ai.com/products",
  },
  {
    id: "moz2",
    name: "Moz2",
    title: c("多传感器适配与实机部署", "Sensor integration and deployment"),
    desc: c(
      "相机手动启动能出图，整机重启却会缺路。我对照 Linux 设备注册和服务启动日志，补上设备就绪检查，重启实机后逐路验证首帧。",
      "I traced missing camera streams after a reboot by comparing Linux device registration with service startup. I added a readiness check before initialization and retested the feeds on hardware.",
    ),
    extra: c(
      "把超声测距数据接入 ROS 2，适配双激光雷达与深度相机，分别验证传感器启停后能否恢复数据。",
      "I connected ultrasonic range readings to ROS 2, adapted the sensor stack for dual lidar and a depth camera, and tested data recovery after restarting individual services.",
    ),
    tools: ["ROS 2", "RGB-D", "LiDAR", "Linux"],
    url: "https://www.spirit-ai.com/products#moz2",
  },
];
export const education = [
  {
    mark: "lab",
    date: c("2024.03 — 至今", "Mar 2024 — Present"),
    name: c(
      "辽宁省嵌入式系统重点实验室",
      "Liaoning Provincial Key Laboratory of Embedded Systems",
    ),
    note: c(
      "依托东北大学，研究 GPU 实时调度与嵌入式 AI 系统。",
      "Based at Northeastern University. Research in real-time GPU scheduling and embedded AI systems.",
    ),
  },
  {
    mark: "neu",
    date: c("2023.09 — 2027.06", "Sep 2023 — Jun 2027"),
    name: c("东北大学", "Northeastern University"),
    note: c(
      "计算机科学与工程学院 · 物联网工程本科，预计 2027 年 6 月毕业。",
      "B.Eng. in Internet of Things Engineering, School of Computer Science and Engineering. Expected June 2027.",
    ),
  },
  {
    mark: "pku",
    date: c("2027.09 · 拟入学", "Sep 2027 · Expected"),
    name: c("北京大学", "Peking University"),
    note: c(
      "软件与微电子学院 · 电子信息硕士，已接受推免拟录取通知。",
      "I’ve accepted a provisional offer of admission by recommendation to the master’s program in Electronic Information, School of Software and Microelectronics.",
    ),
  },
] as const;
export const skills = [
  {
    title: c("编程与系统", "Languages and systems"),
    items: ["C", "C++", "Python", "Linux", "Git", "Docker"],
  },
  {
    title: c("机器人", "Robotics"),
    items: [
      "ROS 2",
      "CycloneDDS",
      "Unitree SDK2",
      "RTAB-Map",
      "Nav2",
      "MuJoCo",
      "TF",
    ],
  },
  {
    title: c("嵌入式 AI", "Embedded AI"),
    items: ["PyTorch", "Jetson Orin", "AI Runtime", "MiniCPM"],
  },
];
export const honors = [
  c("2024 本科生国家奖学金", "2024 National Scholarship for Undergraduates"),
  c(
    "东北大学优秀学生标兵 · 校一等奖学金",
    "Northeastern University Outstanding Student Model · First-class University Scholarship",
  ),
  c(
    "2025 全国大学生物联网设计竞赛全国总决赛二等奖",
    "2025 National Undergraduate IoT Design Competition · Second Prize, National Finals",
  ),
  c(
    "2025 第二届全国创新工程大赛本科组三等奖",
    "2025 Second National Innovation Engineering Competition · Undergraduate Third Prize",
  ),
  c(
    "全国大学生英语竞赛三等奖",
    "National English Competition for College Students · Third Prize",
  ),
];
