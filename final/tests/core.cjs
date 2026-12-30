const test = require("node:test"),
  assert = require("node:assert/strict");
const { simulate } = require("../src/engine.js");
for (const mode of ["normal", "syn", "fast", "timeout", "fin"])
  test(mode, () => {
    for (const w of [1, 4, 6, 8]) {
      const run = simulate({ mode, w, mss: 63 });
      const e = run.events;
      assert.equal(e.at(-1).left, "CLOSED");
      assert.equal(e.at(-1).right, "CLOSED");
      assert.equal(e.at(-1).base, 12);
      assert.equal(run.retries, e.filter((x) => x.lost && x.len).length);
      for (const x of e) {
        assert.ok(x.next - x.base <= w && x.base <= x.rcv);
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
        assert.equal(original.seq, retry.seq);
        assert.equal(original.len, retry.len);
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
