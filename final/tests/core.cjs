const test = require("node:test"),
  assert = require("node:assert/strict");
const { simulate, reno } = require("../src/engine.js"),
  { segment } = require("../src/packet.js");
for (const mode of ["normal", "syn", "fast", "timeout", "fin", "bench"])
  test(mode, () => {
    for (const w of [1, 4, 6, 8]) {
      const run = simulate({ mode, w, rate: 0.2, mss: 63 });
      const e = run.events;
      assert.equal(e.at(-1).left, "CLOSED");
      assert.equal(e.at(-1).right, "CLOSED");
      assert.equal(e.at(-1).base, 12);
      assert.equal(run.retries, e.filter((x) => x.lost && x.len).length);
      for (const x of e) {
        assert.ok(x.next - x.base <= w && x.base <= x.rcv);
        if (x.dir) {
          assert.equal(segment(x).receive.sum, 65535);
          assert.notEqual(segment(x, true).receive.sum, 65535);
        }
      }
    }
  });
test("缺口补齐后确认跳跃", () => {
  const f = simulate(),
    i = f.events.findIndex((x) => x.flag === "快速重传");
  assert.ok(i > 0);
  assert.equal(f.events[i].seq, 229);
  assert.equal(f.events[i + 1].ack, 869);
  assert.equal(simulate({ w: 4 }).fast, 0);
  assert.equal(simulate({ mode: "timeout" }).duration - f.duration, 200);
});
test("可复现与拥塞回退", () => {
  const opts = { mode: "bench", rate: 0.1, n: 100 };
  assert.deepEqual(simulate(opts), simulate(opts));
  assert.deepEqual(
    reno(["ok", "ok", "ok", "dup", "timeout"]).map((x) => x.cwnd),
    [1, 2, 4, 8, 7, 4, 1],
  );
});
test("穷举 4 档窗口 × 12 个缺口 × 5 档段长", () => {
  for (const w of [2, 4, 6, 8])
    for (let drop = 1; drop <= 12; drop++)
      for (const mss of [1, 64, 128, 512, 1460]) {
        const x = simulate({ w, drop, mss }),
          limit = Math.min(Math.ceil(drop / w) * w, 12);
        assert.equal(x.fast, Number(limit - drop >= 3));
        assert.equal(x.retries, 1);
        assert.equal(x.duration, Math.ceil(12 / w) * 40 + (x.fast ? 40 : 240));
        const original = x.events.find((e) => e.lost),
          retry = x.events.find((e) => e.retry);
        assert.deepEqual(segment(original).bytes, segment(retry).bytes);
        assert.equal(x.events.at(-6).ack, 101 + 12 * mss);
      }
});
test("丢失最后确认，重发 FIN 并等待 2 MSL", () => {
  const t = simulate({ mode: "fin" }).events;
  assert.equal(t.at(-4).lost, true);
  assert.equal(t.at(-3).flag, "FIN + ACK");
  assert.equal(t.at(-3).seq, t.at(-5).seq);
  assert.equal(t.at(-1).time - t.at(-2).time, 120000);
});
test("100 段基准组和极限丢包", () => {
  const good = simulate({ mode: "bench", n: 100, w: 4, mss: 512, rtt: 20 });
  assert.equal(good.duration, 500);
  assert.equal(good.goodput, 819.2);
  const bad = simulate({ mode: "bench", n: 100, rate: 1 });
  assert.equal(bad.retries, 100);
  assert.equal(bad.efficiency, 50);
});
