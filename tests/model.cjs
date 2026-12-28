const test = require("node:test"),
  assert = require("node:assert/strict"),
  trace = require("../src/model.js");
for (const n of [1, 64, 128, 1460])
  for (const loss of [false, true])
    test(n + " B loss=" + loss, () => {
      const t = trace(n, loss);
      assert.deepEqual(
        t.slice(0, 3).map((x) => x.ack),
        [null, 101, 501],
      );
      assert.equal(t.length, loss ? 12 : 10);
      assert.deepEqual(
        t.filter((x) => x.len).map((x) => x.seq),
        loss ? [101, 101] : [101],
      );
      assert.equal(t.filter((x) => x.lost).length, +loss);
      assert.equal(t.at(-6).ack, 101 + n);
      assert.equal(t.at(-4).ack, 102 + n);
      assert.equal(t.at(-2).ack, 502);
      assert.deepEqual([t.at(-1).left, t.at(-1).right], ["CLOSED", "CLOSED"]);
    });
test("边界", () => {
  for (const n of [0, 1461, 1.5]) assert.throws(() => trace(n, false));
});
