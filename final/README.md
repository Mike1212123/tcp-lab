# TCP Lab · 最终版
双击 **TCP实验室.html**，页面已内嵌全部脚本和样式，无外部依赖。按“实验指南”操作。中期版在仓库上一级的 TCP初稿.html，两者可独立运行。

- docs/现场演示.md 给出三人演示顺序、操作和预期。
- docs/性能对照.csv 来自预设 5 组模型运行。docs/重传对照.csv 对比同一窗口丢包前后。
- src/engine.js 生成事件快照和独立 Reno 轨迹，packet.js 编码伪首部与基本首部，visual.js 绘制拓扑，inspect.js 处理滑窗与字段，experiments.js 计算对照数据，app.js 控制播放。
- 在 final 目录使用 Node.js 18+ 执行 node --test tests/*.cjs 和 node build.cjs。无需 npm install。修改源码后重新生成单文件。
- 答辩边界：本项目仿真 TCP，未抓取真实网络。主流程为 12 个等长段，窗口固定、首发可丢失、补发必达、同一批段按顺序在同一时间戳处理。缺口补齐后再发下一批。性能实验不计首部、带宽、链路争用、握手或释放。Reno 曲线为独立简化模型。路由器演示预置两个 /24 网段和静态邻居信息。
