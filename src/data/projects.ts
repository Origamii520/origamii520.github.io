export type Lang = "zh" | "en";
export type Copy = { zh: string; en: string };
export const c = (zh: string, en: string): Copy => ({ zh, en });
const go2 = "https://github.com/syswonder/robot-unitree-go2";
const sim = go2 + "-mujoco";
const sport =
  "https://github.com/syswonder/skill-unitree-go2-sport-actions-rbnx";
const catalog = "https://packages.robonix.ai/robots/robonix.robot.unitree.go2/";

export const projects = [
  {
    id: "navigation",
    category: "Systems",
    title: c("语音导航与自主返航", "Voice navigation and return"),
    short: c(
      "说出地点，让 Go2 自主前往并返回起点。",
      "Send Go2 to a named place and back by voice.",
    ),
    role: c(
      "主要开发者 · Go2 开源项目维护者",
      "Core developer · Go2 maintainer",
    ),
    stack: ["ROS 2", "C++", "RTAB-Map", "Nav2", "Unitree SDK2"],
    source: go2,
    patch: go2 + "/pull/1",
    docs: catalog,
    system: "Robonix · Go2",
    summary: c(
      "我把相机、激光雷达、里程计和 IMU 接入 ROS 2，调通地图与坐标变换，让中文地点指令能交给 Nav2 规划路径。",
      "I connected camera, lidar, odometry and IMU data to ROS 2 and aligned the map and frame transforms so Nav2 could plan routes to places named in Chinese.",
    ),
    details: c(
      "从语音解析出地标后，Robonix 将目标交给 Nav2，速度指令经检查后再发送至底盘。我参与了通信故障排查和停止逻辑的实现，并在真实 Go2 上验证了语音导航与自主返航。",
      "Robonix resolves a spoken landmark and passes it to Nav2. Velocity commands are checked before they reach the chassis. I worked on communication faults and stop handling, then tested voice navigation and autonomous return on a physical Go2.",
    ),
  },
  {
    id: "tracking",
    category: "Robotics",
    title: c("视觉跟随与距离控制", "Visual following and distance control"),
    short: c(
      "用视觉判断方向，用深度信息估计距离。",
      "Combine visual steering with depth estimates.",
    ),
    role: c(
      "模型部署与实机接口适配",
      "Model deployment and hardware integration",
    ),
    stack: ["MiniCPM-RobotTrack", "RGB-D", "Jetson", "Linux"],
    source: go2,
    patch: go2 + "/pull/6",
    docs: "https://github.com/OpenBMB/MiniCPM-Robot",
    system: "MiniCPM-RobotTrack",
    summary: c(
      "我将 OpenBMB 的 MiniCPM-RobotTrack 接到 Go2 的相机和底盘接口，用模型的转向输出跟踪目标，再用对齐的深度图估计人与机器人的距离。",
      "I connected OpenBMB’s MiniCPM-RobotTrack to Go2’s camera and chassis. The model guides steering while aligned depth images estimate the distance to the person.",
    ),
    details: c(
      "在实机上验证视觉跟随后，我进一步实现了可选的定距控制，让机器人依据距离误差调整前进速度。运行中可以通过中文指令调整跟随距离。视频展示实机跟随，增补的定距逻辑可在代码中查看。",
      "After testing visual following on hardware, I added an optional distance controller. It adjusts forward speed using the range error and accepts changes to the desired distance in Chinese. The clip shows visual tracking. The linked code documents the later distance-control work.",
    ),
  },
  {
    id: "simulation",
    category: "Systems",
    title: c("MuJoCo 四足机器人仿真", "Quadruped simulation in MuJoCo"),
    short: c(
      "在虚拟场地复现步态、坡道和障碍场景。",
      "Test locomotion on ramps and obstacles in simulation.",
    ),
    role: c("仿真适配与系统集成", "Simulation and systems integration"),
    stack: ["MuJoCo", "ROS 2", "Python", "WebSocket"],
    source: sim,
    patch: sim + "/pull/2",
    docs: sim + "#readme",
    system: "MuJoCo · Go2",
    summary: c(
      "我参与了 Go2 仿真本体与传感器接口适配，并在原生 MuJoCo 中加入可复用的庭院场景，用台阶、坡道和绕桩测试不同动作。",
      "I helped integrate the simulated Go2 and its sensors, and added a reusable native MuJoCo courtyard with stairs, ramps and a slalom for testing motion.",
    ),
    details: c(
      "仿真端向 ROS 2 提供里程计、IMU、激光雷达和 RGB-D 数据，便于复现建图、导航与动作接口问题。这段录像来自仿真环境，动作的实机表现需要另行验证。",
      "The simulation provides odometry, IMU, lidar and RGB-D streams for testing mapping, navigation and action interfaces through ROS 2. The clip was recorded in simulation. Hardware performance requires separate testing.",
    ),
  },
  {
    id: "sport",
    category: "Robotics",
    title: c("语音控制运动技能", "Voice-controlled motion skills"),
    short: c(
      "让打招呼、伸懒腰等动作能被单独调用。",
      "Give gestures such as waving and stretching their own commands.",
    ),
    role: c("运动技能封装与实机联调", "Motion skills and hardware testing"),
    stack: ["Unitree Sport SDK", "Robonix Skills", "Python"],
    source: sport,
    patch: sport + "/pull/1",
    docs: sport + "#readme",
    system: "Robonix Skills · Go2",
    summary: c(
      "我把打招呼、伸懒腰等七项动作封装为可独立调用的技能。每项都支持执行、查询状态和取消，共用一个底层服务来协调底盘使用。",
      "I packaged seven motions, including a greeting and a stretch, as independently callable skills. Each supports execution, status queries and cancellation through a shared service that coordinates access to the chassis.",
    ),
    details: c(
      "我参与了动作冲突处理、状态反馈和实机调试。视频记录语音触发的实机动作，当前开源包中每项技能的接口和使用方式见项目文档。",
      "I worked on conflicting commands, status feedback and hardware tests. The recording shows voice-triggered actions on Go2. The docs describe the current interface for each skill.",
    ),
  },
];
