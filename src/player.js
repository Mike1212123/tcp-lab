const el=id=>document.getElementById(id)
let rows,index,timer
const phases=['三次握手','数据传输','四次挥手']
function show(i){
  index=i
  const r=rows[i]
  el('tabs').innerHTML=phases.map((s,j)=>'<span class="'+(j===r.phase?'active':'')+'">0'+(j+1)+'　'+s+'</span>').join('')
  for(const key of ['left','right','note','flag'])el(key).textContent=r[key]
  el('nums').textContent=r.dir?'SEQ '+r.seq+'   ACK '+(r.ack??'—')+(r.len?'   '+r.len+' B':''):'本地计时'
  const p=el('packet')
  p.getAnimations().forEach(a=>a.cancel())
  p.hidden=!r.dir
  p.style.background=r.lost?'#ff855d':'#63f2c9'
  p.animate([{left:r.dir===1?'0%':'100%'},{left:r.lost?'50%':r.dir===1?'100%':'0%',opacity:r.lost?0:1}],{duration:1250/rate(),fill:'forwards'})
  if(r.lost)el('flag').textContent+=' × 丢失'
  el('count').textContent=(i+1)+' / '+rows.length
  el('prev').disabled=!i
  el('next').disabled=i===rows.length-1
  el('log').innerHTML=rows.slice(0,i+1).map((x,j)=>'<tr class="'+(i===j?'current':'')+'" data-step="'+j+'">'+[j+1,x.dir===1?'客户 → 服务':x.dir?'服务 → 客户':'本地',x.flag,x.seq??'—',x.ack??'—',x.len,x.lost?'丢失':x.dir?'送达':'到期'].map(v=>'<td>'+v+'</td>').join('')+'</tr>').reverse().join('')
}
function rate(){return parseInt(el('speed').value)}
function stop(){clearTimeout(timer);timer=null;el('play').textContent='▶ 播放'}
function run(i){
  show(i)
  el('play').textContent='Ⅱ 暂停'
  timer=setTimeout(()=>i+1<rows.length?run(i+1):stop(),2700/rate())
}
function reset(){stop();rows=trace(+el('size').value,!!el('scene').selectedIndex);show(0)}
el('play').onclick=()=>{
 if(timer){stop();el('packet').getAnimations().forEach(a=>a.pause())}
 else run(index===rows.length-1?0:index)
}
el('prev').onclick=()=>{stop();show(index-1)}
el('next').onclick=()=>{stop();show(index+1)}
el('log').onclick=e=>{stop();show(+e.target.closest('tr').dataset.step)}
el('scene').onchange=el('size').onchange=el('reset').onclick=reset
reset()
