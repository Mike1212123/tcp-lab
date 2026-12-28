// 每行保存该次交互结束时的双端状态。方向 1 向右，-1 向左，0 为本地事件。
function trace(n, loss) {
  if (!Number.isInteger(n) || n < 1 || n > 1460) throw RangeError("1–1460 B");
  const rows = [],
    end = 101 + n,
    up = "ESTABLISHED";
  function add(
    phase,
    dir,
    flag,
    seq,
    ack,
    left,
    right,
    note,
    len = 0,
    lost = false,
  ) {
    const bits =
      (ack === null ? 0 : 16) |
      (flag.includes("SYN") ? 2 : 0) |
      (flag.includes("FIN") ? 1 : 0);
    rows.push({
      bits,
      phase,
      dir,
      flag,
      seq,
      ack,
      left,
      right,
      note,
      len,
      lost,
    });
  }
  add(
    0,
    1,
    "SYN",
    100,
    null,
    "SYN-SENT",
    "SYN-RECEIVED",
    "客户端选择初始序号 100。服务器收到 SYN，准备确认。",
  );
  add(
    0,
    -1,
    "SYN + ACK",
    500,
    101,
    up,
    "SYN-RECEIVED",
    "SYN 占用一个序号。服务器确认 101，同时发出自己的初始序号 500。",
  );
  add(
    0,
    1,
    "ACK",
    101,
    501,
    up,
    up,
    "客户端确认 501。纯 ACK 不占序号，下一段仍从 101 开始。",
  );
  if (loss) {
    add(
      1,
      1,
      "DATA + ACK",
      101,
      501,
      up,
      up,
      "首次发送途中丢失。服务器仍在等待第 101 字节。",
      n,
      true,
    );
    add(
      1,
      0,
      "RTO",
      null,
      null,
      up,
      up,
      "重传计时器到期。发送端没有收到确认，将重发相同的字节范围。",
    );
  }
  add(
    1,
    1,
    loss ? "重传 + ACK" : "DATA + ACK",
    101,
    501,
    up,
    up,
    (loss ? "沿用原序号。" : "") +
      "收到字节 101 至 " +
      (end - 1) +
      "，共 " +
      n +
      " B。",
    n,
  );
  add(
    1,
    -1,
    "ACK",
    501,
    end,
    up,
    up,
    "确认号指向下一个期望字节。101 + " + n + " = " + end + "。",
  );
  add(
    2,
    1,
    "FIN + ACK",
    end,
    501,
    "FIN-WAIT-1",
    "CLOSE-WAIT",
    "客户端结束发送。服务器收到 FIN，仍可向客户端发送数据。",
  );
  add(
    2,
    -1,
    "ACK",
    501,
    end + 1,
    "FIN-WAIT-2",
    "CLOSE-WAIT",
    "FIN 占一个序号。服务器确认客户端的关闭请求。",
  );
  add(
    2,
    -1,
    "FIN + ACK",
    501,
    end + 1,
    "TIME-WAIT",
    "LAST-ACK",
    "服务器也结束发送。客户端收到 FIN，进入等待阶段并发回最后的确认。",
  );
  add(
    2,
    1,
    "ACK",
    end + 1,
    502,
    "TIME-WAIT",
    "CLOSED",
    "服务器收到确认后关闭。客户端暂时保留状态，以便再次确认重发的 FIN。",
  );
  add(
    2,
    0,
    "2 MSL",
    null,
    null,
    "CLOSED",
    "CLOSED",
    "模拟等待两倍报文段最大生存时间结束。双方均已关闭。",
  );
  return rows;
}
if (typeof module !== "undefined") module.exports = trace;
