const fs = require("node:fs");
const read = (path) => fs.readFileSync(path, "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
    (_, file) => "<style>" + read(file) + "</style>",
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) => "<script>" + read(file) + "</script>",
  );
if (/<script src=|<link rel="stylesheet"/.test(html))
  throw Error("残留外部依赖");
fs.writeFileSync("TCP初稿.html", html);
