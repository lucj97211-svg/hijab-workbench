(()=>{'use strict';if(typeof V==='undefined'||typeof MODS==='undefined'||typeof nav!=='function'||typeof render!=='function')return;
let inserted=false;
const baseRender=render;
render=function(){
 const me=window.LIVE?.user;
 if(me && !inserted){
  inserted=true;
  const i=MODS.findIndex(m=>m.id==='dash');
  MODS.splice(i>=0?i+1:0,0,{id:'samples-live',ix:'样',n:'样品单分析',s:'小满样品 · 跟进、输赢、转化'});
  V['samples-live']=()=>"<section id=\"realSamples\" class=\"prod-samples\"><div class=\"ptitle\"><div><h1>样品单分析</h1><p id=\"sampleScope\"></p></div></div><div id=\"metrics\" class=\"sampleMetrics\" aria-label=\"样品转化统计\"></div><div class=\"sampleControls\"><label>客户类型 <select id=\"cat\"><option value=\"\">全部</option><option>新客样品单</option><option>老客样品单</option></select></label></div><div id=\"rows\"></div><button type=\"button\" id=\"more\" class=\"btn\" hidden>加载更多</button><p id=\"message\" class=\"flash\" aria-live=\"polite\"></p><template id=\"card\"><article class=\"card\"><div class=\"row\"><div><h2></h2><small class=\"facts\"></small></div><span class=\"tag\"></span></div><button class=\"history-button\" type=\"button\">查看或填写跟进</button><section hidden><ol class=\"history\"></ol><form><label class=\"control\">状态<select name=\"status\"><option value=\"following\">跟进中</option><option value=\"lost\">输单</option><option value=\"won\">赢单（待核验）</option></select></label><label class=\"control note\">本次跟进记录<textarea name=\"note\" maxlength=\"1500\"></textarea></label><label class=\"control due\">下次跟进日期<input name=\"nextDate\" type=\"date\"></label><label class=\"control loss\" hidden>输单原因<textarea name=\"lossReason\" maxlength=\"500\"></textarea></label><label class=\"control bulk\" hidden>关联小满大货订单 ID<input name=\"bulkOrderId\" inputmode=\"numeric\" pattern=\"[0-9]+\"></label><button class=\"primary\" type=\"submit\">保存跟进</button></form></section></article></template></section>";
  const sheet=document.createElement('style');sheet.textContent="\n.prod-samples [hidden]{display:none!important}\n.prod-samples .sampleMetrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:9px 0 15px}\n.prod-samples .sampleMetrics>.card{border-top:2px solid #a58057;color:#344e43}\n.prod-samples .sampleControls{padding:8px 0}.prod-samples .sampleControls select{padding:6px 10px}\n.prod-samples .card{margin:8px 0}.prod-samples .row{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}\n.prod-samples h2{font-size:17px;color:#29453c}.prod-samples .facts{color:#53645c}\n.prod-samples .tag{background:#eee8d9;color:#685131}\n.prod-samples label.control{display:grid;gap:5px;max-width:510px;margin-top:8px}\n.prod-samples button,.prod-samples select,.prod-samples textarea,.prod-samples input{font:inherit;padding:8px;border:1px solid #ddded4;border-radius:8px;background:#fffdf8;color:#274238}\n.prod-samples button.primary{background:#285448;color:white;margin:8px 0}\n.prod-samples .history{padding-left:18px;margin:10px 0}.prod-samples .history li{padding:5px 0;border-bottom:1px solid #edeadf}\n.prod-samples .flash{color:#2c5b4c}.prod-samples .error{color:#8a302d}\n@media(max-width:600px){.prod-samples .sampleMetrics{grid-template-columns:1fr}.prod-samples button,.prod-samples select,.prod-samples textarea,.prod-samples input{min-height:42px}}\n";document.head.append(sheet);
  if(location.hash==='#samples' && typeof cur!=='undefined')cur='samples-live';
  nav();
 }
 if(typeof cur==='undefined'||cur!=='samples-live'||!me){baseRender();return;}
 baseRender();
 (()=>{
  
const el=id=>document.getElementById(id), q=(e,s)=>e.querySelector(s);
let records=[], cursor=null;
const labels={following:'跟进中',lost:'输单',won:'赢单（待核验）'};
const msgs={'login-required':'请先登录。','note-and-next-date-required':'跟进中必须写跟进记录和下次跟进日期。','loss-reason-required':'请填写输单原因。','linked-bulk-order-required':'请填关联大货单 ID，不能填本样品单。','not-found':'该样品单不在你的可见范围。','sample-module-not-enabled':'样品模块正在初始化。','sample-account-unmapped':'你的样品归属账号还未核对，请联系管理员。','identity-unavailable':'登录服务暂时不可用。','service-unavailable':'样品订单服务暂时不可用。','invalid-login':'测试账号或密码不正确。'};
function flash(text,error=false){el('message').textContent=text;el('message').className=error?'flash error':'flash'}
async function api(path, body) {
 const tk=sessionStorage.getItem('hijabWB_token'); if(!tk)throw Error('请先登录。'); const r=await fetch('https://wennuan-samples-api.pages.dev'+path,{method:body===undefined?'GET':'POST',credentials:'omit',cache:'no-store',
   headers:{authorization:'Bearer '+tk,...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Error(msgs[d.error]||'操作未成功，请重试。');return d;
}
async function metrics(){
 const {metrics:groups}=await api('/api/samples/metrics'), out=el('metrics');
 out.replaceChildren();
 for(const g of groups){
   const box=document.createElement('div');box.className='card';
   const title=document.createElement('strong');title.textContent=g.category;
   const text=document.createElement('div');text.textContent='已核验转化 '+g.converted+'/'+g.total+' · '+(g.rate===null?'暂无样品':new Intl.NumberFormat('zh-CN',{style:'percent',maximumFractionDigits:1}).format(g.rate))+' · 跟进 '+g.following+' · 输单 '+g.lost+' · 赢单待核验 '+g.wonPending;
   box.append(title,text);out.append(box);
 }
}
async function read(reset){
 if(reset){records=[];cursor=null;}
 const query=cursor?'?'+new URLSearchParams({beforeDate:cursor.date,beforeId:cursor.id}):'';
 const d=await api('/api/samples'+query);records.push(...d.rows);cursor=d.next;el('more').hidden=!cursor;render();if(reset)await metrics();
}
function render(){
 const cats=el('cat').value, rows=records.filter(r=>!cats||r.category===cats), out=el('rows');
 out.replaceChildren();if(!rows.length){const p=document.createElement('p');p.textContent='此筛选下没有样品单。';out.append(p);}
 for(const r of rows){
  const card=el('card').content.firstElementChild.cloneNode(true), panel=q(card,'section'), form=q(card,'form');
  q(card,'h2').textContent=r.customer||'样品单 '+r.orderNo;
  q(card,'.facts').textContent=[r.orderNo,r.date,r.country,r.owner||'归属待核对'].filter(Boolean).join(' · ');
  q(card,'.tag').textContent=r.category;
  const route='/api/samples/'+encodeURIComponent(r.orderId)+'/followups';
  async function history(){
    const d=await api(route); const list=q(card,'.history'); list.replaceChildren();
    if(!d.history.length){const item=document.createElement('li');item.textContent='还没有跟进记录。';list.append(item);}
    for(const f of d.history){const item=document.createElement('li');item.textContent=[labels[f.status],f.note,f.loss_reason,f.next_date&&'下次 '+f.next_date,f.bulk_order_id&&'关联大货 '+f.bulk_order_id].filter(Boolean).join(' · ');list.append(item);}
  }
  function toggle(){const state=form.elements.status.value;
    for(const [label,field,status] of [['.note','note','following'],['.due','nextDate','following'],['.loss','lossReason','lost'],['.bulk','bulkOrderId','won']]){
      const show=state===status;q(form,label).hidden=!show;form.elements[field].required=show;
    }
  }
  toggle();form.elements.status.onchange=toggle;
  q(card,'.history-button').onclick=async()=>{panel.hidden=!panel.hidden;if(!panel.hidden)try{await history()}catch(e){flash(e.message,true)}};
  form.onsubmit=async e=>{e.preventDefault();const save=q(form,'button');save.disabled=true;
    try{await api(route,Object.fromEntries(new FormData(form)));await history();await metrics();flash('跟进已保存。');}catch(e){flash(e.message,true)}finally{save.disabled=false}};
  out.append(card);
 }
}

  const role=me.role;
  el('sampleScope').textContent=role==='admin'?'小满真实样品单 · 全团队 · 含待确认归属':'小满真实样品单 · 仅本人';
  el('cat').onchange=render;
  el('more').onclick=()=>read(false).catch(e=>flash(e.message,true));
  read(true).catch(e=>flash(e.message,true));
 })();
};
window.addEventListener('hashchange',()=>{if(inserted&&location.hash==='#samples'&&window.LIVE?.user&&cur!=='samples-live')go('samples-live');});
if(window.LIVE?.user)render();
})();