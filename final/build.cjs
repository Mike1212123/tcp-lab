const fs = require("node:fs");
const read = (f) => fs.readFileSync("src/" + f, "utf8");
const html = read("page.html")
  .replace("/*STYLE*/", () => read("style.css"))
  .replace("/*APP*/", () =>
    ["engine", "packet", "visual", "inspect", "experiments", "app"]
      .map((f) => read(f + ".js"))
      .join("\n;\n"),
  );
fs.writeFileSync("TCP实验室.html", html);
// 预置实验与浏览器共用计算入口。
const { simulate } = require("./src/engine.js");
const { stats, columns } = require("./src/experiments.js");
const csv = (file, rows) =>
  fs.writeFileSync(
    "docs/" + file + ".csv",
    "\uFEFF" + rows.map((r) => r.join(",")).join("\r\n") + "\r\n",
  );
csv("性能对照", [columns, ...stats(simulate)]);
csv("重传对照", [
  [
    "窗口 MSS",
    "场景",
    "RTT ms",
    "RTO ms",
    "数据阶段 ms",
    "快速重传",
    "超时重传",
  ],
  ...[4, 6].flatMap((w) =>
    ["normal", "fast"].map((mode) => {
      const r = simulate({ w, mode });
      return [
        w,
        mode === "normal" ? "正常" : "丢第2段",
        r.rtt,
        r.rto,
        r.duration,
        r.fast,
        r.retries - r.fast,
      ];
    }),
  ),
]);
