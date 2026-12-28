const test=require('node:test'),assert=require('node:assert/strict')
const trace=require('../src/model.js'),{sum16,segment}=require('../src/checksum.js')
test('反码和与奇数补零',()=>{
 assert.equal(sum16([0,1,242,3,244,245,246,247]).sum,0xddf2)
 assert.equal(sum16([255,255,255,255,0,1]).sum,1)
 assert.equal(sum16([65]).check,0xbeff)
})
test('方向、长度、标志与本地事件',()=>{
 const t=trace(1,false)
 assert.deepEqual(t.map(r=>r.bits),[2,18,16,16,16,17,16,17,16,0])
 assert.equal(segment(t.at(-1)),null)
 assert.equal(segment(t[1]).src.port,8080)
 assert.equal(segment(t[3]).bytes.length,33)
})
for(const n of [1,63,64,128,1460])test(n+' B 完整报文复算、翻位与重传',()=>{
 const t=trace(n,true)
 for(const r of t.filter(r=>r.dir)){
  const p=segment(r)
  assert.equal(p.receive.sum,65535)
  assert.notEqual(segment(r,true).receive.sum,65535)
  assert.equal(p.bytes[10]*256+p.bytes[11],20+r.len)
 }
 assert.deepEqual(segment(t[3]).bytes,segment(t[5]).bytes)
})
