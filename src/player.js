const $ = (id) => document.getElementById(id);
const phases = ["三次握手", "数据传输", "四次挥手"];
const hex = (v, n = 4) => v.toString(16).toUpperCase().padStart(n, "0");
const dump = (bytes) => Array.from(bytes, (v) => hex(v, 2)).join(" ");
const num = (i) => String(i + 1).padStart(2, "0");
let rows,
  index,
  tab = 0,
  chosen = 2,
  flip = false,
  running = false,
  clock,
  motion;
function header(r, p) {
  const fields = [
    [
      16,
      "源端口",
      p.src.port,
      "标识发送进程，源地址为 " + p.src.ip.join(".") + "。",
    ],
    [
      16,
      "目的端口",
      p.dst.port,
      "标识接收进程，目的地址为 " + p.dst.ip.join(".") + "。",
    ],
    [
      32,
      "序号 SEQ",
      r.seq,
      r.len
        ? "本段覆盖字节 " + r.seq + " 至 " + (r.seq + r.len - 1) + "。"
        : r.bits & 3
          ? "SYN 或 FIN 占用一个序号。"
          : "纯 ACK 不占用序号。",
    ],
    [
      32,
      "确认号 ACK",
      r.ack ?? 0,
      r.ack === null
        ? "ACK 标志未设置，字段填零，不作确认。"
        : "对方下次应发送的字节序号。此前的连续字节均已确认。",
    ],
    [4, "偏移", 5, "以 32 位字为单位。5 × 4 = 20 字节，不带选项。"],
    [4, "保留", 0, "本实验按 RFC 9293 基本格式，未使用扩展。"],
    [
      8,
      "控制位",
      "0x" + hex(r.bits, 2),
      "CWR ECE URG ACK PSH RST SYN FIN<br>" +
        r.bits.toString(2).padStart(8, "0").split("").join("　") +
        "<br>置位项：" +
        ["FIN", "SYN", "RST", "PSH", "ACK", "URG", "ECE", "CWR"]
          .filter((_, i) => r.bits & (1 << i))
          .join("、") +
        "。",
    ],
    [
      16,
      "窗口",
      8192,
      "接收方通告的可接收字节数。本实验固定窗口，不模拟缩放。",
    ],
    [
      16,
      "校验和",
      "0x" + hex(p.send.check),
      "覆盖 IPv4 伪首部、TCP 首部及载荷。切换校验和页可检查每次加法。",
    ],
    [16, "紧急指针", 0, "URG 为零，紧急指针无效。"],
  ];
  const [width, name, val, desc] = fields[chosen];
  return (
    '<div class="line"><b>基本首部 · 20 B</b><small class="muted">每行 32 位，点击字段查看说明</small></div><div class="bits"><span>0</span><span>8</span><span>16</span><span>24</span><span>31</span></div><div class="grid">' +
    fields
      .map(
        ([w, k, v], i) =>
          '<button style="grid-column:span ' +
          w +
          '" data-field="' +
          i +
          '" class="' +
          (chosen === i ? "chosen" : "") +
          '">' +
          k +
          "<code>" +
          v +
          "</code></button>",
      )
      .join("") +
    '</div><div class="info"><b>' +
    name +
    " · " +
    width +
    " 位</b>" +
    desc +
    '</div><div class="muted">线上首部字节 · 十六进制</div><div class="hex">' +
    dump(p.bytes.slice(12, 32)) +
    "</div>"
  );
}
function calculation(r, p) {
  const ok = p.receive.sum === 65535;
  const parts = ["伪首部", "首部", "数据"];
  const steps = (list) =>
    list
      .map(
        ({ before, word, raw, sum }, i) =>
          "<tr><td>" +
          parts[i < 6 ? 0 : i < 16 ? 1 : 2] +
          " " +
          (i + 1) +
          "</td><td>" +
          hex(before) +
          "</td><td>" +
          hex(word) +
          "</td><td>" +
          hex(raw) +
          "</td><td>" +
          hex(sum) +
          "</td></tr>",
      )
      .join("");
  return (
    "<b>① 组合校验输入</b><p>IPv4 伪首部 12 B ＋ 基本首部 20 B ＋ 数据 " +
    r.len +
    ' B</p><div class="info hex">' +
    p.src.ip.join(".") +
    " → " +
    p.dst.ip.join(".") +
    "<br>协议 6 · TCP 长度 " +
    (20 + r.len) +
    " B<br>" +
    dump(p.bytes.slice(0, 12)) +
    "</div>" +
    '<p class="muted">伪首部仅参与计算。载荷按 A 到 Z 循环填充。' +
    (r.len % 2 ? "末尾补 00 参与求和，不发送补位。" : "") +
    "</p>" +
    '<details><summary>查看首部与载荷字节</summary><div class="hex scroll">' +
    dump(p.bytes.slice(12, 28)) +
    " 00 00 " +
    dump(p.bytes.slice(30)) +
    "</div></details>" +
    '<b>② 校验位置零，按 16 位反码相加</b><p>高位进位加回低 16 位，再对总和逐位取反。</p><div class="info hex">~0x' +
    hex(p.send.sum) +
    ' = <b style="display:inline;color:#2056c8">0x' +
    hex(p.send.check) +
    "</b></div>" +
    '<b>③ 填回校验和，复算验证</b><p class="' +
    (ok ? "good" : "bad") +
    '">0x' +
    hex(p.receive.sum) +
    (ok ? "　校验通过" : "　校验失败，应丢弃") +
    "</p>" +
    '<div class="muted">' +
    (r.lost ? "该段已丢失，仅验证本地副本。" : "验证副本，不改变时序。") +
    (flip ? (r.len ? "首个载荷字节 41 → 40。" : "窗口低字节 00 → 01。") : "") +
    '</div><button id="flip">' +
    (flip ? "恢复原始副本" : "翻转 1 位") +
    "</button>" +
    ["发送端", "验证端"]
      .map(
        (name, i) =>
          "<details><summary>" +
          name +
          "逐字计算 · " +
          p.send.steps.length +
          ' 次加法（十六进制）</summary><div class="scroll"><table><thead><tr><th>来源<th>前值<th>加数<th>原和<th>回卷后</tr></thead><tbody>' +
          steps((i ? p.receive : p.send).steps) +
          "</tbody></table></div></details>",
      )
      .join("")
  );
}
function inspect() {
  const r = rows[index];
  Array.from($("tabs").children).forEach((b, i) =>
    b.classList.toggle("active", i === tab),
  );
  if (tab === 2) {
    $("detail").innerHTML =
      '<div class="muted">当前已执行的步骤 · 点击记录回放</div><div class="scroll"><table><thead><tr><th>序<th>事件<th>SEQ<th>ACK<th>字节<th>结果</tr></thead><tbody>' +
      rows
        .slice(0, index + 1)
        .map(
          (x, j) =>
            '<tr data-j="' +
            j +
            '" class="' +
            (j === index ? "selected" : "") +
            '"><td>' +
            num(j) +
            "</td><td>" +
            x.flag +
            "</td><td>" +
            (x.seq ?? "—") +
            "</td><td>" +
            (x.ack ?? "—") +
            "</td><td>" +
            x.len +
            "</td><td>" +
            (x.lost ? "丢失" : x.dir ? "送达" : "到期") +
            "</td></tr>",
        )
        .reverse()
        .join("") +
      "</tbody></table></div>";
  } else if (!r.dir) {
    $("detail").innerHTML =
      "<b>" +
      r.flag +
      ' · 本地事件</b><p>本步没有发送 TCP 段，因此没有首部或校验和。</p><br><button data-j="' +
      (index - 1) +
      '">查看上一报文</button>';
  } else {
    const p = segment(r, flip);
    $("detail").innerHTML = tab === 0 ? header(r, p) : calculation(r, p);
  }
}
const icons = [
  '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M6 21h12"/>',
  '<rect x="3" y="2" width="18" height="9" rx="2"/><rect x="3" y="13" width="18" height="9" rx="2"/><path d="M6 6h3M6 17h3"/>',
];
function render(i) {
  clock?.cancel();
  motion?.cancel();
  index = i;
  flip = false;
  const r = rows[i];
  $("phases").innerHTML = phases
    .map(
      (t, j) =>
        '<button class="' +
        (j === r.phase ? "active" : "") +
        '" data-j="' +
        rows.findIndex((x) => x.phase === j) +
        '"><em>0' +
        (j + 1) +
        "</em>" +
        t +
        "</button>",
    )
    .join("");
  $("hosts").innerHTML = hosts
    .map(
      (h, j) =>
        '<div><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7">' +
        icons[j] +
        "</svg>" +
        (j ? "服务器" : "客户端") +
        "<small>" +
        h.ip.join(".") +
        ":" +
        h.port +
        "</small><code>" +
        (j ? r.right : r.left) +
        "</code></div>",
    )
    .join("");
  $("timeline").innerHTML = rows
    .map(
      (x, j) =>
        '<button data-j="' +
        j +
        '" class="row ' +
        (j === i ? "current" : j > i ? "future" : "") +
        (x.lost
          ? " fail"
          : x.dir === -1
            ? " reverse"
            : !x.dir
              ? " local"
              : "") +
        '"><span>' +
        num(j) +
        "</span><b>" +
        x.flag +
        (x.len ? " · " + x.len + " B" : "") +
        "<small>" +
        (x.dir
          ? "Seq " +
            x.seq +
            (x.ack !== null ? "　Ack " + x.ack : "") +
            (x.lost ? "　丢失" : "")
          : j === rows.length - 1
            ? "等待结束"
            : "重传超时") +
        "</small></b>" +
        (x.dir ? "<i>" + (i === j ? "<u></u>" : "") + "</i>" : "") +
        "</button>",
    )
    .join("");
  $("step").textContent = "STEP " + num(i) + " / " + rows.length;
  $("direction").textContent =
    r.dir === 1
      ? "客户端 → 服务器"
      : r.dir
        ? "服务器 → 客户端"
        : "客户端 · 本地计时";
  $("flag").textContent =
    r.flag + (r.lost ? "　途中丢失" : r.len ? "　" + r.len + " B" : "");
  $("note").textContent = r.note;
  $("prev").disabled = !i;
  $("next").disabled = i === rows.length - 1;
  $("count").textContent = num(i) + " / " + rows.length;
  inspect();
  const packet = document.querySelector(".current i u");
  if (packet)
    motion = packet.animate(
      [{ left: "0%" }, { left: "100%", opacity: r.lost ? 0 : 1 }],
      { duration: 1550, fill: "forwards" },
    );
  else motion = null;
  clock = $("count").animate([{ opacity: 1 }, { opacity: 1 }], 2800);
  clock.onfinish = () => {
    if (running) {
      if (index + 1 < rows.length) render(index + 1);
      else statusPlay(false);
    }
  };
  rate();
}
function rate() {
  for (const a of [clock, motion])
    if (a) a.playbackRate = parseFloat($("speed").value);
}
function statusPlay(on) {
  running = on;
  $("play").textContent = on ? "Ⅱ　暂停" : "▶　播放";
}
function jump(i) {
  statusPlay(false);
  render(i);
}
function reset() {
  rows = trace(parseInt($("size").value), !!$("scene").selectedIndex);
  jump(0);
}
$("play").onclick = () => {
  if (running) {
    statusPlay(false);
    clock.pause();
    motion?.pause();
  } else {
    statusPlay(true);
    if (clock.playState === "paused") {
      clock.play();
      if (motion?.currentTime < 1550) motion.play();
    } else render(index === rows.length - 1 ? 0 : index);
  }
};
$("prev").onclick = () => jump(index - 1);
$("next").onclick = () => jump(index + 1);
$("reset").onclick = $("size").onchange = $("scene").onchange = reset;
$("speed").onchange = rate;
$("help").onclick = () => {
  if (running) $("play").click();
  $("guide").showModal();
};
function halt() {
  if (running) $("play").click();
}
Array.from($("tabs").children).forEach(
  (b, j) =>
    (b.onclick = () => {
      halt();
      tab = j;
      inspect();
    }),
);
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-j],[data-field],#flip");
  if (!target) return;
  if (target.hasAttribute("data-j")) jump(+target.dataset.j);
  else {
    halt();
    if (target.id === "flip") flip = !flip;
    else chosen = +target.dataset.field;
    inspect();
  }
});
document.addEventListener("keydown", (e) => {
  if ($("guide").open || e.target.closest("select,input,summary")) return;
  if (e.key === "ArrowRight") $("next").click();
  else if (e.key === "ArrowLeft") $("prev").click();
  else if (e.code === "Space" && !e.target.closest("button")) $("play").click();
  else return;
  e.preventDefault();
});
reset();
