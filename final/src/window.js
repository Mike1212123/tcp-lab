function windowView() {
  const e = currentEvent();
  function strip(receiver) {
    return (
      '<div class="strip">' +
      Array.from({ length: run.n }, (_, i) => {
        const kind = receiver
          ? i < e.rcv
            ? "done"
            : e.buffer.includes(i)
              ? "cache"
              : ""
          : i < e.base
            ? "done"
            : i < e.next
              ? "flight"
              : i < e.base + run.w
                ? "ready"
                : "";
        return (
          '<div class="' +
          kind +
          (e.k === i ? " mark" : "") +
          '">' +
          (i + 1) +
          "<small>" +
          (101 + i * run.mss) +
          "</small></div>"
        );
      }).join("") +
      "</div>"
    );
  }
  return (
    '<article><div class="rowTitle"><h3>发送窗口 · ' +
    run.w +
    " MSS</h3><small>上行段号 / 下行起始序号</small></div>" +
    strip(false) +
    '<div class="legend"><span class="b">■ 已确认</span><span class="a">■ 在途或待确认</span><span>□ 可发送</span><span class="muted">■ 窗外</span></div><h3>接收缓存 · 下一期望序号 ' +
    (101 + e.rcv * run.mss) +
    "</h3>" +
    strip(true) +
    '<div class="legend"><span class="b">■ 连续到达</span><span class="bad">■ 乱序缓存</span><span class="muted">■ 未收到</span></div><p>' +
    e.note +
    '</p><div class="links">' +
    jumpBtn(
      "首段",
      run.events.findIndex((x) => x.len),
    ) +
    run.events
      .map((x, i) =>
        x.len && (x.lost || x.retry)
          ? jumpBtn(x.lost ? "首次缺口" : "补发", i)
          : "",
      )
      .join("") +
    link("恢复路径", 2) +
    "</div></article>"
  );
}
