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
    title: c(
      "多路视觉采集与雷达数据交付",
      "Camera acquisition and lidar delivery",
    ),
    desc: c(
      "我把相机的物理位置、采集端口和 ROS 2 图像话题逐一对应。在 C++ 采集层查询 V4L2 能力，用连续有效帧筛选可用模式，让上层按约定的尺寸和时间戳接收图像。",
      "I mapped each camera to a physical position, capture port and ROS 2 topic. In the C++ capture layer I combined V4L2 capability queries with consecutive-frame checks, keeping output dimensions independent of the native capture mode.",
    ),
    extra: c(
      "我也负责激光雷达随整机启动和数据接入。从设备发现、网口识别到点云分帧，逐层排查异常，再用导航团队的容器验证点云与 IMU 的到达间隔。",
      "I worked on lidar discovery, network interface selection and point-cloud frame boundaries. I measured the arrival intervals of point clouds and IMU messages inside the navigation team's container.",
    ),
    tools: ["C++", "V4L2", "GMSL", "ROS 2", "LiDAR"],
    url: "https://www.spirit-ai.com/products",
  },
  {
    id: "moz2",
    name: "Moz2",
    title: c(
      "多传感器中间件与整机集成",
      "Sensor middleware and robot integration",
    ),
    desc: c(
      "我将串口和控制器上报的超声数据接到同一套 ROS 2 接口，保留各探头的时间戳和有效性，提供单路距离与汇总消息。上层可以沿用同样的订阅方式切换硬件配置。",
      "I unified serial and controller-reported ultrasonic readings behind a ROS 2 interface. Per-sensor distances and aggregate messages retain timestamps and validity flags, so consumers can keep the same subscriptions across configurations.",
    ),
    extra: c(
      "围绕双激光雷达、深度相机和多路图像采集，我维护分机型配置，处理设备注册与服务启动的时序依赖。用整包部署到不同装配的机器人，按通道核对首帧、帧率及启停后的恢复情况。",
      "I integrated dual lidar, depth and multi-camera streams across hardware variants. I addressed startup dependencies, deployed full builds and checked first frames, sustained rates and restart behavior per channel.",
    ),
    tools: ["C++", "Linux", "ROS 2", "RGB-D", "IMU"],
    url: "https://www.spirit-ai.com/products#moz2",
  },
] as const;

export const engineering = [
  {
    name: c("软硬件联调", "Hardware integration"),
    title: c(
      "从接线表到一帧可信的图像",
      "From the wiring table to a verified frame",
    ),
    text: c(
      "我和装配、板级驱动及供应商工程师确认设备端点，对照逐路遮挡结果校准镜头角色。遇到驱动接受参数却返回异常帧的情况，我加入试采和模式回退，再对照图像与相机参数的同源时间戳，排除通道错配。",
      "I worked with assembly engineers, driver teams and vendors to reconcile device endpoints with lens-occlusion tests. When a driver accepted a mode but returned bad frames, I added trial capture and fallback, then paired images with camera metadata by source timestamp.",
    ),
    outcome: c(
      "交付物 · 机型配置、采集模式选择与逐路验收方法",
      "Delivered · Device profiles, mode selection and per-camera checks",
    ),
  },
  {
    name: c("中间件与接口", "Interfaces"),
    title: c(
      "让导航和应用读到一致的状态",
      "Making robot state usable by applications",
    ),
    text: c(
      "我把导航系统的 ROS 2 状态消息封装成 MCP 查询工具，与上游确认字段含义，为调用方整理状态映射和接口说明。通过隔离的 ROS 2 输入与真实 MCP 客户端逐项核对请求和返回值，验证从消息发布到工具调用的完整查询链路。",
      "I exposed navigation state as an MCP tool, agreed on field semantics with the ROS 2 publisher and documented the mapping for client developers. I exercised the query with isolated ROS 2 input and a real MCP client, checking the returned values against the published state.",
    ),
    outcome: c(
      "交付物 · 状态查询接口、调用示例与验证记录",
      "Delivered · A status tool, client examples and verification notes",
    ),
  },
  {
    name: c("跨团队交付", "Field delivery"),
    title: c(
      "在使用方的环境里复现问题",
      "Reproducing failures where the data is consumed",
    ),
    text: c(
      "我对接导航、数采与外部合作方，处理设备接入、数据缺失和版本联调。一次雷达在宿主机出数、容器里却断续丢帧，我用同版镜像复现，结合接收缓冲丢包计数定位瓶颈，调整后逐帧核验有效点云。面向客户，我把超声接口整理成可直接复测的读取指南。",
      "I support navigation, data collection and partner integrations. When lidar data arrived on the host but dropped inside a container, I reproduced it in the consumer’s image, traced receive-buffer drops and verified valid clouds after tuning. I also wrote a customer guide for reading ultrasonic data.",
    ),
    outcome: c(
      "交付物 · 整包部署、订阅端复验与客户接入指南",
      "Delivered · Deployment checks, subscriber validation and integration guides",
    ),
  },
  {
    name: c("部署与可靠性", "Reliability"),
    title: c(
      "让不同配置的机器人用同一套软件启动",
      "One startup path across hardware variants",
    ),
    text: c(
      "针对不同装配下网口与雷达的绑定差异，我通过设备响应和身份信息识别连接关系，把配置步骤接入软件包启动流程。我还排查升级中断后新旧配置程序争用的问题，为异常恢复补充回归用例，区分软件测试、设备启停与整机冷启动的验收范围。",
      "I used sensor responses and device identity to match lidar units to network interfaces, then integrated configuration into package startup. I investigated contention between legacy and packaged setup after interrupted upgrades, added regression cases and separated software checks from device restarts and cold-boot validation.",
    ),
    outcome: c(
      "交付物 · 设备发现、启动配置与异常恢复测试",
      "Delivered · Device discovery, startup configuration and recovery tests",
    ),
  },
] as const;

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
    date: c("2027.09 · 入学", "Starting Sep 2027"),
    name: c("北京大学", "Peking University"),
    note: c(
      "软件与微电子学院 · 电子信息硕士，已接受推免录取通知。",
      "I’ve accepted an offer of admission by recommendation to the master’s program in Electronic Information, School of Software and Microelectronics.",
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
