// IPv4 伪首部与 TCP 基本首部都按网络字节序排列。
function sum16(bytes) {
  let sum = 0;
  const steps = [];
  for (let i = 0; i < bytes.length; i += 2) {
    const word = bytes[i] * 256 + (bytes[i + 1] ?? 0),
      before = sum,
      raw = sum + word;
    sum = (raw & 65535) + (raw >>> 16);
    steps.push({ word, before, raw, sum });
  }
  return { steps, sum, check: 65535 - sum };
}
const hosts = [
  { ip: [192, 168, 1, 10], port: 49152 },
  { ip: [192, 168, 2, 20], port: 8080 },
];
function segment(r, flip = false) {
  if (!r.dir) return null;
  const [src, dst] = r.dir === 1 ? hosts : [...hosts].reverse();
  const bytes = new Uint8Array(32 + r.len),
    v = new DataView(bytes.buffer);
  bytes.set([...src.ip, ...dst.ip, 0, 6]);
  v.setUint16(10, 20 + r.len);
  v.setUint16(12, src.port);
  v.setUint16(14, dst.port);
  v.setUint32(16, r.seq);
  v.setUint32(20, r.ack ?? 0);
  bytes[24] = 0x50;
  bytes[25] = r.bits;
  v.setUint16(26, r.win ?? 8192);
  for (let n = 0; n < r.len; n++) bytes[n + 32] = 65 + ((r.seq - 101 + n) % 26);
  const send = sum16(bytes);
  v.setUint16(28, send.check);
  const wire = bytes.slice();
  if (flip) wire[r.len ? 32 : 27] ^= 1;
  return { src, dst, bytes, wire, send, receive: sum16(wire) };
}
if (typeof module !== "undefined") module.exports = { sum16, segment };
