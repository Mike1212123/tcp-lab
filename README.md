# TCP Lab · 课题三 传输层工作机制分析
陈榕、李耀阳、李世俊共三人，周期四天。目标是用可操作的 TCP 动画解释连接建立、按字节编号与确认、重传、连接释放、报文格式与校验和。
解压整个目录后用 Chrome 或 Edge 打开 index.html。无需安装依赖、联网或启动服务器。开发验证用 Node.js 18+ 执行 node --test tests/*.cjs。
先读 HANDOFF.md 接力。中期检查材料在 docs/，代码在 src/，回归用例在 tests/。学号、账号凭证和签名不进仓库。

## 当前版本
直接打开 TCP初稿.html 即可离线演示。选“首次数据段丢失”和 1 B，点第 6 步，再选“校验和”并翻转 1 位。检查结果从 FFFF 变为 FEFF，恢复后通过。
当前报告为 docs/中期检查报告-第四版.docx 和同名 PDF。开发时修改 index.html 和 src/，运行 node scripts/export.cjs 重新导出单文件。

## 最终版 · 连接全流程、滑动窗口、丢包与重传
[独立离线页面](final/TCP实验室.html) · [实验与说明](final/README.md) · [三人现场演示](final/docs/现场演示.md) · [最新交接](final/HANDOFF.md)。中期检查使用根目录单文件和第四版报告。

## 当前检查与答辩材料
[中期检查报告第四版](docs/中期检查报告-第四版.docx) · [当前最终版演示指南](final/docs/现场演示.md)。第三版及更早的报告仅供存档。
