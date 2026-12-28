const test=require('node:test'),assert=require('node:assert/strict')
const {simulate,reno}=require('../src/engine.js'),{segment}=require('../src/packet.js')
for(const mode of ['normal','syn','fast','timeout','fin','bench'])test(mode,()=>{
 for(const w of [1,4,6,8]){
  const run=simulate({mode,w,rate:.2,mss:63})
  const e=run.events
  assert.equal(e.at(-1).left,'CLOSED');assert.equal(e.at(-1).right,'CLOSED')
  assert.equal(e.at(-1).base,12)
  assert.equal(run.retries, e.filter(x=>x.lost&&x.len).length)
  for(const x of e){
   assert.ok(x.next-x.base<=w && x.base<=x.rcv)
   if(x.dir){assert.equal(segment(x).receive.sum,65535);assert.notEqual(segment(x,true).receive.sum,65535)}
  }
 }
})
test('缺口补齐后确认跳跃',()=>{
 const f=simulate(),i=f.events.findIndex(x=>x.flag==='快速重传')
 assert.ok(i>0);assert.equal(f.events[i].seq,229);assert.equal(f.events[i+1].ack,869)
 assert.equal(simulate({w:4}).fast,0)
 assert.equal(simulate({mode:'timeout'}).duration-f.duration,200)
})
test('可复现与拥塞回退',()=>{
 const opts={mode:'bench',rate:.1,n:100};assert.deepEqual(simulate(opts),simulate(opts))
 assert.deepEqual(reno(['ok','ok','ok','dup','timeout']).map(x=>x.cwnd),[1,2,4,8,7,4,1])
})
