// 同一批段共享一个 RTT；同一时刻按线序处理。只在首次发送时注入丢包。
function simulate({
  mode = "fast",
  mss = 128,
  w = 6,
  n = 12,
  rtt = 40,
  rto = 240,
  drop = 2,
  rate = 0,
  seed = 42,
} = {}) {
  if (
    ![w, n, mss, rtt, rto, drop].every(Number.isInteger) ||
    w < 1 ||
    w > 32 ||
    mss < 1 ||
    mss > 1460 ||
    n < 1 ||
    n > 256 ||
    rtt < 1 ||
    rto <= rtt
  )
    throw RangeError("参数超出教学模型范围");
  let events = [],
    time = 0,
    left = "CLOSED",
    right = "LISTEN",
    base = 0,
    next = 0,
    rcv = 0,
    dup = 0,
    retries = 0,
    fast = 0,
    delivered = new Set();
  const rng = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const seq = (i) => 101 + i * mss;
  function emit(stage, dir, flag, s, a, note, extra = {}) {
    const bits = dir
      ? (a == null ? 0 : 16) |
        (flag.includes("SYN") ? 2 : 0) |
        (flag.includes("FIN") ? 1 : 0)
      : 0;
    events.push({
      time,
      stage,
      dir,
      flag,
      seq: s,
      ack: a,
      bits,
      note,
      len: 0,
      left,
      right,
      base,
      next,
      rcv,
      dup,
      retries,
      fast,
      win: w * mss,
      buffer: [...delivered].filter((x) => x >= rcv),
      ...extra,
    });
  }
  const half = () => (time += rtt / 2);
  left = "SYN-SENT";
  if (mode === "syn") {
    half();
    emit(0, 1, "SYN", 100, null, "首个 SYN 在路上丢失，服务器仍在监听。", {
      lost: true,
    });
    time = rto;
    emit(0, 0, "RTO", null, null, "连接计时器到期，客户端用相同初始序号重试。");
  }
  half();
  right = "SYN-RECEIVED";
  emit(
    0,
    1,
    "SYN",
    100,
    null,
    "客户端以 100 为初始序号请求连接。服务器收到 SYN，准备应答。",
    { retry: mode === "syn" },
  );
  half();
  left = "ESTABLISHED";
  emit(
    0,
    -1,
    "SYN + ACK",
    500,
    101,
    "服务器确认 101，同时给出自己的初始序号 500。客户端已建立连接，服务器仍在等待确认。",
  );
  half();
  right = "ESTABLISHED";
  emit(
    0,
    1,
    "ACK",
    101,
    501,
    "确认号 501 表示已收到服务器的 SYN。纯 ACK 不占序号，两端现在都已建立连接。",
  );
  const start = time;
  function data(k, lost, reason) {
    if (!reason) next++;
    else retries++;
    const disorder = k > rcv;
    if (!lost) {
      delivered.add(k);
      while (delivered.has(rcv)) rcv++;
    }
    const label = "第 " + (k + 1) + " 段";
    emit(
      1,
      1,
      reason || "DATA",
      seq(k),
      501,
      lost
        ? label + "在路由器处丢失，接收端未收到该段。"
        : disorder
          ? label + "乱序到达，先缓存。仍期待序号 " + seq(rcv) + "。"
          : label +
            "送达，连续字节已收到 " +
            (seq(rcv) - 1) +
            "，下一期望序号为 " +
            seq(rcv) +
            "。",
      { k, len: mss, lost, retry: !!reason, disorder: disorder && !lost },
    );
    return rcv;
  }
  function acknowledge(to) {
    if (to === base) dup++;
    else {
      base = to;
      dup = 0;
    }
    emit(
      1,
      -1,
      dup ? "DUP ACK" : "ACK",
      501,
      seq(to),
      dup
        ? "第 " +
            dup +
            " 个重复确认，缺口仍在 " +
            seq(to) +
            "。" +
            (dup === 3 ? "达到快速重传阈值。" : "")
        : "累计确认到 " +
            (seq(to) - 1) +
            "，发送窗口左沿移至 " +
            seq(to) +
            "。",
    );
  }
  while (base < n) {
    const limit = Math.min(base + w, n),
      acks = [];
    half();
    for (let k = next; k < limit; k++) {
      const lost =
        mode === "bench"
          ? rng() < rate
          : mode === "timeout"
            ? k === limit - 1 && base === 0
            : mode === "fast" && k === drop - 1;
      const to = data(k, lost, "");
      if (!lost) acks.push(to);
    }
    half();
    acks.forEach(acknowledge);
    while (base < limit) {
      const quick = dup >= 3;
      if (quick) fast++;
      else {
        time += rto - rtt;
        emit(
          1,
          0,
          "RTO",
          null,
          null,
          "未收到足够的重复确认。等待重传计时器到期，补发序号 " +
            seq(base) +
            "。",
        );
      }
      half();
      const to = data(base, false, quick ? "快速重传" : "超时重传");
      half();
      acknowledge(to);
    }
  }
  const duration = time - start,
    end = seq(n);
  half();
  left = "FIN-WAIT-1";
  right = "CLOSE-WAIT";
  emit(
    2,
    1,
    "FIN + ACK",
    end,
    501,
    "客户端结束发送。服务器仍可向客户端发送剩余数据。",
  );
  half();
  left = "FIN-WAIT-2";
  emit(
    2,
    -1,
    "ACK",
    501,
    end + 1,
    "FIN 消耗一个序号，服务器先确认客户端关闭。",
  );
  half();
  left = "TIME-WAIT";
  right = "LAST-ACK";
  emit(
    2,
    -1,
    "FIN + ACK",
    501,
    end + 1,
    "服务器也结束发送，等待客户端的最后确认。",
  );
  if (mode === "fin") {
    half();
    emit(2, 1, "ACK", end + 1, 502, "最后的确认丢失。服务器未能关闭。", {
      lost: true,
    });
    time += rto - rtt / 2;
    emit(
      2,
      -1,
      "FIN + ACK",
      501,
      end + 1,
      "服务器超时重发 FIN，客户端重新确认并重启等待。",
      { retry: true },
    );
  }
  half();
  right = "CLOSED";
  emit(
    2,
    1,
    "ACK",
    end + 1,
    502,
    "服务器收到最后的 ACK，客户端继续等待，以便应答可能重发的 FIN。",
  );
  time += 120000;
  left = "CLOSED";
  emit(
    2,
    0,
    "2 MSL",
    null,
    null,
    "本例取 MSL 为 60 秒。等待压缩演示，双方均已关闭。",
  );
  return {
    events,
    n,
    w,
    mss,
    rtt,
    rto,
    duration,
    retries,
    fast,
    efficiency: (n / (n + retries)) * 100,
    goodput: (n * mss * 8) / duration,
  };
}
// 独立的 Reno 教学曲线：每轮更新一次，快速恢复另记进入和退出两个采样点。
function reno(actions) {
  let cwnd = 1,
    ssthresh = 8,
    history = [{ cwnd, ssthresh, state: "慢开始" }];
  for (const action of actions) {
    let state;
    if (action === "ok") {
      state = cwnd < ssthresh ? "慢开始" : "拥塞避免";
      cwnd = cwnd < ssthresh ? Math.min(2 * cwnd, ssthresh) : cwnd + 1;
    } else {
      ssthresh = Math.max(2, Math.floor(cwnd / 2));
      if (action === "dup") {
        history.push({
          cwnd: ssthresh + 3,
          ssthresh,
          state: "快重传 / 快恢复",
        });
        cwnd = ssthresh;
        state = "恢复完成";
      } else {
        cwnd = 1;
        state = "超时回退";
      }
    }
    history.push({ cwnd, ssthresh, state });
  }
  return history;
}
if (typeof module !== "undefined") module.exports = { simulate, reno };
