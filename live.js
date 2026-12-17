/* ============================================================
   live.js — 把 GitHub Pages 版工作台接到后端真实数据
   - 网页本身不含任何真实数据；登录后从后端按权限读取
   - 小满：订单 / 商机 / 客户（业务员只拿到自己的）
   - 国际站：店铺整体数据（仅组长、管理者）
   ============================================================ */
(function () {
  const API = 'https://hijab-workbench.wennuan-wb.workers.dev';
  const TK = 'hijabWB_token';
  const LIVE = { user: null, xm: null, icbu: null, err: '', who: '全部' };
  window.LIVE = LIVE;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
  const pct = (n) => (n == null ? '—' : (n * 100).toFixed(1) + '%');
  const NAME = { curry: 'Curry', beryl: 'Beryl', susin: 'Susin', peri: 'Peri', julie: 'Julie', fleix: 'Fleix', kevin: 'Kevin', melody: 'Melody' };

  async function call(p, opt = {}) {
    const t = sessionStorage.getItem(TK);
    const r = await fetch(API + p, { ...opt, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}), ...(opt.headers || {}) } });
    let j = {};
    try { j = await r.json(); } catch {}
    return { status: r.status, ...j };
  }

  /* ---------------- 登录层 ---------------- */
  const css = document.createElement('style');
  css.textContent = `
  #lg{position:fixed;inset:0;background:linear-gradient(135deg,#0f3d2e,#14532d);display:flex;align-items:center;justify-content:center;z-index:999}
  #lg .bx{background:#fff;border-radius:14px;padding:30px 32px;width:340px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
  #lg h2{margin:0 0 4px;font-size:20px}#lg p{margin:0 0 18px;color:#6b7280;font-size:13px}
  #lg input{width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;margin-bottom:10px;font-size:14px}
  #lg button{width:100%;padding:11px;border:0;border-radius:8px;background:#15803d;color:#fff;font-size:15px;cursor:pointer}
  #lg .er{color:#dc2626;font-size:13px;min-height:18px;margin-top:8px}
  .live{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;border-radius:10px;padding:9px 14px;margin-bottom:14px;font-size:13px}
  .live.w{background:#fffbeb;border-color:#fde68a;color:#92400e}
  .ubar{display:flex;align-items:center;gap:8px;padding:10px 14px;border-top:1px solid rgba(255,255,255,.12);font-size:12.5px;color:#d1fae5}
  .ubar b{color:#fff}.ubar a{margin-left:auto;color:#a7f3d0;cursor:pointer}
  .tb td.num{text-align:right;font-variant-numeric:tabular-nums}
  `;
  document.head.appendChild(css);

  function showLogin(msg) {
    let el = document.getElementById('lg');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lg';
      el.innerHTML = `<form class="bx"><h2>头巾 B2B 控制台</h2><p>登录后读取小满与国际站数据，每人只看到自己的数据</p>
        <input id="lgU" placeholder="账号（如 curry）" autocomplete="username"><input id="lgP" type="password" placeholder="密码" autocomplete="current-password">
        <button type="submit">登录</button><div class="er" id="lgE"></div></form>`;
      document.body.appendChild(el);
      el.querySelector('form').onsubmit = async (e) => {
        e.preventDefault();
        const b = el.querySelector('button');
        b.disabled = true; b.textContent = '登录中…';
        document.getElementById('lgE').textContent = '';
        try {
          const r = await call('/api/login', { method: 'POST', body: JSON.stringify({ user: document.getElementById('lgU').value, pass: document.getElementById('lgP').value }) });
          if (!r.ok) throw new Error(r.msg || '登录失败');
          sessionStorage.setItem(TK, r.token);
          el.remove();
          await boot();
        } catch (er) {
          document.getElementById('lgE').textContent = er.message === 'Failed to fetch' ? '连不上数据服务器（国内网络需开代理或绑定自有域名）' : er.message;
        } finally { b.disabled = false; b.textContent = '登录'; }
      };
    }
    document.getElementById('lgE').textContent = msg || '';
  }

  window.liveLogout = () => { sessionStorage.removeItem(TK); call('/api/logout'); location.reload(); };

  async function load() {
    const xm = await call('/api/xm');
    if (xm.status === 401) return false;
    LIVE.xm = xm.ok ? xm : null;
    LIVE.err = xm.ok ? '' : xm.msg || '小满数据读取失败';
    if (['lead', 'admin'].includes(LIVE.user.role)) {
      const ic = await call('/api/icbu');
      LIVE.icbu = ic.ok === false ? null : ic;
    }
    return true;
  }

  async function boot() {
    let me;
    try { me = await call('/api/me'); } catch { return showLogin('连不上数据服务器（国内网络需开代理或绑定自有域名）'); }
    if (!me.ok) return showLogin();
    LIVE.user = me.user;
    if (!(await load())) return showLogin('登录已过期，请重新登录');
    const sf = document.querySelector('.sfoot');
    if (sf && !document.querySelector('.ubar')) sf.insertAdjacentHTML('afterend', `<div class="ubar">👤 <b>${esc(me.user.name)}</b> · ${esc(me.user.title || me.user.role)}<a onclick="liveLogout()">退出</a></div>`);
    document.getElementById('brandName').textContent = '头巾 B2B 控制台 · ' + me.user.name;
    render();
  }

  /* 重新拉取按钮 → 真重新读取 */
  window.liveReload = async () => { toast('正在重新读取…'); await load(); render(); toast('已更新'); };
  const _head = window.head;
  window.head = head = (t, p) => _head(t, p).replace(`toast('已重新拉取（接入数据后生效）')`, 'liveReload()');

  /* ---------------- 数据视图 ---------------- */
  const owners = () => Object.keys(LIVE.xm?.owners || {});
  function pick() {
    const O = LIVE.xm?.owners || {};
    const ks = LIVE.who === '全部' ? owners() : [LIVE.who].filter((k) => O[k]);
    const m = { orders: [], opps: [], customers: [], kpi: {} };
    for (const k of ks) {
      const b = O[k];
      m.orders.push(...b.orders.map((x) => ({ ...x, owner: k })));
      m.opps.push(...b.opps.map((x) => ({ ...x, owner: k })));
      m.customers.push(...b.customers.map((x) => ({ ...x, owner: k })));
      for (const [kk, v] of Object.entries(b.kpi)) m.kpi[kk] = (m.kpi[kk] || 0) + (Number(v) || 0);
    }
    m.orders.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return m;
  }
  function whoBar() {
    const ks = owners();
    if (ks.length <= 1) return '';
    return `<div class="row"><label>业务员:</label><div class="pills">${['全部', ...ks].map((k) => `<span class="pill ${k === LIVE.who ? 'on' : ''}" onclick="LIVE.who='${k}';render()">${k === '全部' ? '全部（' + ks.length + ' 人）' : NAME[k] || k}</span>`).join('')}</div></div>`;
  }
  function srcBar(extra = '') {
    if (!LIVE.xm) return `<div class="live w">⚠ ${esc(LIVE.err || '小满数据未就绪')}</div>`;
    const m = LIVE.xm.meta;
    return `<div class="live">✅ 小满真实数据 · 同步于 ${new Date(m.synced_at).toLocaleString('zh-CN')} · 订单窗口 ${esc(m.order_window)}${extra}</div>`;
  }
  const own = (k) => `<span class="tag t-gr">${esc(NAME[k] || k)}</span>`;
  const stTag = (s) => `<span class="tag ${s === '待发货' ? 't-y' : s === '售后' ? 't-r' : s === '交易成功' || s === '已发货' ? 't-g' : 't-gr'}">${esc(s)}</span>`;
  const multi = () => LIVE.who === '全部' && owners().length > 1;

  const DEMO_NOTE = `<div class="demo">ℹ️ 本模块为示例数据：小满与国际站接口暂无此类数据（如竞店排位、色卡库存、生产交期、节庆、话术），需手工维护或后续接入。</div>`;
  const wrapDemo = (fn) => () => fn().replace(demo, DEMO_NOTE);

  const V0 = { ...V };
  ['m2', 'm3', 'm5', 'm6', 'm7', 'm10', 'm12', 'm14'].forEach((k) => { if (V0[k]) V[k] = wrapDemo(V0[k]); });

  /* 今日驾驶舱 */
  V.dash = () => {
    if (!LIVE.xm) return V0.dash();
    const d = pick(), k = d.kpi;
    const late = d.orders.filter((o) => o.status === '待发货' && o.date && (Date.now() - new Date(o.date)) / 864e5 > 30);
    const stale = d.opps.filter((o) => o.active && (o.stayDays ?? 0) > 10);
    const nextDue = d.opps.filter((o) => o.active && o.next && o.next <= new Date().toISOString().slice(0, 10)).sort((a, b) => a.next.localeCompare(b.next));
    const sleep = d.customers.filter((c) => c.cycle && c.since > c.cycle * 1.5 && c.orders >= 2).sort((a, b) => b.amt - a.amt);
    const f = nextFest();
    return head('今日驾驶舱', '打开就知道今天先做什么 · ' + new Date().toLocaleDateString('zh-CN')) + whoBar() + srcBar() +
      `<div class="todo"><b>⚠ 今日必办清单</b>
        <span class="ti r"><em>待发货超 30 天</em>${late.length} 单 ↗</span>
        <span class="ti y"><em>售后中</em>${k.after_sale || 0} 单 ↗</span>
        <span class="ti p"><em>商机今日该跟进</em>${nextDue.length} 个 ↗</span>
        <span class="ti b"><em>老客超期未返单</em>${sleep.length} 个 ↗</span></div>
      <div class="g4">
        <div class="card kpi"><div class="t">本月下单金额</div><div class="v">${money(k.amount_month)}</div><div class="s">${k.orders_month || 0} 单（不含取消）</div><div class="f">小满订单金额，非回款口径</div></div>
        <div class="card kpi y"><div class="t">待发货</div><div class="v">${k.wait_ship || 0}</div><div class="s">其中超 30 天 ${k.wait_ship_30 || 0} 单</div><div class="f">近 120 天下单</div></div>
        <div class="card kpi g"><div class="t">活跃商机</div><div class="v">${k.opp_open || 0}</div><div class="s">预计 ${money(k.opp_open_amt)}</div><div class="f">近 180 天创建或跟进过</div></div>
        <div class="card kpi r"><div class="t">商机停留 >10 天</div><div class="v">${k.opp_stale10 || 0}</div><div class="s">另有遗留商机 ${k.opp_legacy || 0} 个</div><div class="f">遗留 = 半年无跟进，只计数</div></div>
      </div>
      <div class="split"><div class="card"><div class="ch"><h3>🚨 红灯预警</h3><span class="chip">来自小满</span></div><div class="lst">
        <div><div class="hd">📦 待发货超 30 天 <span class="tag t-r">${late.length} 单</span></div><div class="im">${late.slice(0, 10).map((o) => esc(o.no) + '（' + esc(o.cust || '—') + '，' + o.date + '）').join('；') || '无'}</div></div>
        <div><div class="hd">⏳ 商机停留超 10 天 <span class="tag t-y">${stale.length} 个</span></div><div class="im">${stale.slice(0, 10).map((o) => esc(o.cust || o.name) + ' · ' + esc(o.stage) + ' ' + o.stayDays + '天').join('；') || '无'}</div></div>
        <div><div class="hd">👥 老客超期未返单 <span class="tag t-y">${sleep.length} 个</span></div><div class="im">${sleep.slice(0, 10).map((c) => esc(c.name) + '（周期 ' + c.cycle + ' 天，已 ' + c.since + ' 天）').join('；') || '无'}</div></div>
      </div></div>
      <div><div class="card" style="margin-bottom:16px"><div class="ch"><h3>🌙 节庆倒计时</h3><span class="chip">日期为预估</span></div>
        ${f ? `<div style="font-weight:700;font-size:16px">${f.n}</div><div class="mut">预计 ${f.d}</div><div style="display:flex;gap:18px;margin:12px 0"><div><div class="cd">${days(f.d)}</div><div class="mut">距节日 / 天</div></div><div><div class="cd" style="color:#dc2626">${days(addD(f.d, -60))}</div><div class="mut">距大货截单 / 天</div></div></div>` : ''}</div>
      ${LIVE.icbu ? `<div class="card"><div class="ch"><h3>🏪 国际站店铺（近 30 天）</h3><span class="chip">截至 ${esc(LIVE.icbu.meta?.data_advisory_date)}</span></div><table class="tb">
        <tr><td>GMV</td><td class="num"><b>${money(LIVE.icbu.metrics_30d?.gmv_usd)}</b></td></tr><tr><td>支付订单</td><td class="num">${LIVE.icbu.metrics_30d?.paid_order_cnt}</td></tr>
        <tr><td>访客 UV</td><td class="num">${LIVE.icbu.metrics_30d?.visitor_uv}</td></tr><tr><td>询盘</td><td class="num">${LIVE.icbu.metrics_30d?.inquiry_cnt}</td></tr>
        <tr><td>5 分钟回复率</td><td class="num">${pct(LIVE.icbu.service?.fast5min_reply_rate_30d)}</td></tr></table></div>` : ''}
      </div></div>`;
  };

  /* 经营大盘：国际站 + 小满订单 */
  V.m1 = () => {
    const I = LIVE.icbu;
    const d = LIVE.xm ? pick() : null;
    let h = head('经营大盘与买家', '国际站店铺数据 · 小满订单') + whoBar() + srcBar();
    if (I) {
      const M = I.metrics_30d || {};
      h += `<div class="live">✅ 国际站真实数据 · ${esc(I.meta?.shop_name)} · 数据截至 ${esc(I.meta?.data_advisory_date)}（快照，非实时）</div>
      <div class="g4">
        <div class="card kpi"><div class="t">近 30 天 GMV</div><div class="v">${money(M.gmv_usd)}</div><div class="s">环比 ${pct(M.gmv_coc)}</div><div class="f">支付订单 ${M.paid_order_cnt}</div></div>
        <div class="card kpi"><div class="t">访客 UV</div><div class="v">${(M.visitor_uv || 0).toLocaleString()}</div><div class="s">PV ${(M.shop_pv || 0).toLocaleString()}</div><div class="f">搜索点击率 ${pct(M.search_ctr)}</div></div>
        <div class="card kpi g"><div class="t">询盘 / 商机</div><div class="v">${M.inquiry_cnt} / ${M.opportunity_cnt}</div><div class="s">TM 咨询 ${M.tm_uv}</div><div class="f">访客→商机 ${pct(M.uv_to_ab_rate)}</div></div>
        <div class="card kpi y"><div class="t">广告花费</div><div class="v">${money(I.ads_30d?.spend)}</div><div class="s">商机成本 ${money(I.ads_30d?.opportunity_cost)}</div><div class="f">广告商机 ${I.ads_30d?.opportunity_cnt}</div></div>
      </div>
      <div class="split"><div class="card"><div class="ch"><h3>🚦 流量渠道（近 30 天）</h3></div><table class="tb"><tr><th>渠道</th><th>UV</th><th>占比</th><th>商机</th><th>转化</th></tr>
        ${(I.channels_30d || []).slice(0, 10).map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="num">${c.uv}</td><td class="num">${c.uv_share_pct}%</td><td class="num">${c.opportunity_cnt}</td><td class="num">${pct(c.opp_conv_rate)}</td></tr>`).join('')}</table></div>
      <div class="card"><div class="ch"><h3>🌍 国家 Top10</h3></div><table class="tb"><tr><th>国家</th><th>UV</th><th>商机 UV</th></tr>
        ${(I.regions_top10 || []).map((r) => `<tr><td><b>${esc(r.country)}</b></td><td class="num">${r.uv}</td><td class="num">${r.opp_uv}</td></tr>`).join('')}</table></div></div>`;
    } else if (LIVE.user && !['lead', 'admin'].includes(LIVE.user.role)) {
      h += `<div class="live w">店铺整体数据（GMV、流量、广告）仅组长和管理者可见，下方为你本人的小满订单。</div>`;
    }
    if (d) {
      const byM = {};
      d.orders.filter((o) => o.status !== '交易取消').forEach((o) => { const m = (o.date || '').slice(0, 7); if (m) { byM[m] = byM[m] || [0, 0]; byM[m][0]++; byM[m][1] += o.amt; } });
      const ms = Object.keys(byM).sort().slice(-5);
      const mx = Math.max(1, ...ms.map((m) => byM[m][1]));
      const byC = {};
      d.orders.forEach((o) => { const c = o.country || '未知'; byC[c] = (byC[c] || 0) + o.amt; });
      const cs = Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 8);
      h += `<div class="split"><div class="card"><div class="ch"><h3>📈 小满下单金额（按月）</h3><span class="chip">留存订单</span></div>
        ${ms.map((m) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px"><b>${m}</b><span>${money(byM[m][1])} · ${byM[m][0]} 单</span></div><div class="bar" style="height:10px"><i style="width:${(byM[m][1] / mx) * 100}%;background:#15803d"></i></div></div>`).join('')}</div>
        <div class="card"><div class="ch"><h3>🌍 订单国家分布</h3></div><table class="tb">${cs.map((c) => `<tr><td>${esc(c[0])}</td><td class="num"><b>${money(c[1])}</b></td></tr>`).join('')}</table></div></div>
        <div class="card"><div class="ch"><h3>🧾 最近订单</h3></div><table class="tb"><tr><th>订单号</th><th>客户</th><th>国家</th><th>下单日</th><th>金额</th><th>状态</th>${multi() ? '<th>业务员</th>' : ''}</tr>
        ${d.orders.slice(0, 40).map((o) => `<tr><td>${esc(o.no)}</td><td><b>${esc(o.cust || '—')}</b></td><td>${esc(o.country)}</td><td>${o.date}</td><td class="num">${money(o.amt)}</td><td>${stTag(o.status)}</td>${multi() ? '<td>' + own(o.owner) + '</td>' : ''}</tr>`).join('')}</table></div>`;
    }
    return h;
  };

  /* 商机池：小满商机 */
  let oppF = '活跃';
  window.setOppF = (v) => { oppF = v; render(); };
  V.m8 = () => {
    if (!LIVE.xm) return V0.m8();
    const d = pick(), k = d.kpi;
    const list = d.opps.filter((o) => (oppF === '活跃' ? o.active : oppF === '超时' ? o.active && (o.stayDays ?? 0) > 10 : o.type === oppF));
    const st = {};
    d.opps.filter((o) => o.active).forEach((o) => { st[o.stage] = (st[o.stage] || 0) + 1; });
    const stA = Object.entries(st).sort((a, b) => b[1] - a[1]);
    const mx = Math.max(1, ...stA.map((x) => x[1]));
    return head('询盘 / 商机池', '小满商机 · 按停留天数排序，越久越该推进') + whoBar() + srcBar(' · 活跃 = 近 180 天创建或跟进') +
      `<div class="g4"><div class="card kpi g"><div class="t">活跃商机</div><div class="v">${k.opp_open || 0}</div><div class="s">预计 ${money(k.opp_open_amt)}</div></div>
       <div class="card kpi r"><div class="t">停留 >10 天</div><div class="v">${k.opp_stale10 || 0}</div><div class="s">>5 天 ${k.opp_stale5 || 0}</div></div>
       <div class="card kpi"><div class="t">近 90 天赢单</div><div class="v">${k.opp_won_90d || 0}</div><div class="s">输单 ${k.opp_lost_90d || 0}</div></div>
       <div class="card kpi y"><div class="t">遗留商机</div><div class="v">${k.opp_legacy || 0}</div><div class="s">半年无跟进，只计数</div></div></div>
      <div class="split"><div class="card"><div class="ch"><h3>📥 商机列表</h3><div class="seg">${['活跃', '超时', '赢单', '输单'].map((f) => `<span class="${f === oppF ? 'on' : ''}" onclick="setOppF('${f}')">${f}</span>`).join('')}</div></div>
        <table class="tb"><tr><th>客户 / 商机</th><th>阶段</th><th>停留</th><th>预计金额</th><th>最近跟进</th><th>下次跟进</th>${multi() ? '<th>业务员</th>' : ''}</tr>
        ${list.slice(0, 80).map((o) => `<tr><td><b>${esc(o.cust || '—')}</b><div class="mut">${esc(o.name)}${o.country ? ' · ' + esc(o.country) : ''}</div></td><td><span class="tag t-b">${esc(o.stage)}</span>${o.fail ? '<div class="mut">' + esc(o.fail) + '</div>' : ''}</td>
          <td class="num">${o.stayDays == null ? '—' : `<span class="tag ${o.stayDays > 10 ? 't-r' : o.stayDays > 5 ? 't-y' : 't-g'}">${o.stayDays} 天</span>`}</td><td class="num">${money(o.amt)}</td><td>${o.trail || '—'}</td><td>${o.next || '—'}</td>${multi() ? '<td>' + own(o.owner) + '</td>' : ''}</tr>`).join('') || '<tr><td colspan="7" class="mut">没有符合条件的商机</td></tr>'}</table>
        ${list.length > 80 ? `<div class="mut" style="margin-top:8px">共 ${list.length} 个，仅显示前 80 个</div>` : ''}</div>
      <div class="card"><div class="ch"><h3>🔻 活跃商机阶段分布</h3></div>${stA.map((s) => `<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:13px"><b>${esc(s[0])}</b><span>${s[1]}</span></div><div class="bar" style="height:10px"><i style="width:${(s[1] / mx) * 100}%;background:#2563eb"></i></div></div>`).join('') || '<div class="mut">无</div>'}</div></div>`;
  };

  /* 客户分层与复购：由小满订单汇总 */
  V.m9 = () => {
    if (!LIVE.xm) return V0.m9();
    const d = pick();
    const grade = (c) => (c.amt >= 10000 ? 'A' : c.orders >= 2 ? 'B' : 'C');
    const due = (c) => c.cycle && c.since > c.cycle * 1.5 && c.orders >= 2;
    const cs = d.customers.map((c) => ({ ...c, g: grade(c) })).filter((c) => custF === '全部' || (custF === '!' ? due(c) : c.g === custF)).sort((a, b) => b.amt - a.amt);
    const all = d.customers.map((c) => ({ ...c, g: grade(c) }));
    return head('客户分层与复购', '按近 120 天小满订单计算下单周期，提醒该补货的客户') + whoBar() + srcBar() +
      `<div class="g4">${[['A 类（≥$10,000）', 'A', ''], ['B 类（复购 ≥2 单）', 'B', ''], ['C 类（单次下单）', 'C', ''], ['超期未返单', '!', 'r']].map((x) => `<div class="card kpi ${x[2]}" style="cursor:pointer" onclick="custF='${x[1]}';render()"><div class="t">${x[0]}</div><div class="v">${x[1] === '!' ? all.filter(due).length : all.filter((c) => c.g === x[1]).length}</div></div>`).join('')}</div>
      <div class="card"><div class="ch"><h3>👤 客户与复购提醒</h3><div class="seg">${['全部', 'A', 'B', 'C', '!'].map((f) => `<span class="${f === custF ? 'on' : ''}" onclick="custF='${f}';render()">${f === '全部' ? f : f === '!' ? '超期' : f + ' 类'}</span>`).join('')}</div></div>
      <table class="tb"><tr><th>客户</th><th>国家</th><th>等级</th><th>订单数</th><th>金额</th><th>平均周期</th><th>上次下单</th><th>提醒</th>${multi() ? '<th>业务员</th>' : ''}</tr>
      ${cs.slice(0, 100).map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.country)}</td><td><span class="tag ${c.g === 'A' ? 't-g' : c.g === 'B' ? 't-b' : 't-y'}">${c.g}</span></td><td class="num">${c.orders}</td><td class="num">${money(c.amt)}</td><td>${c.cycle ? c.cycle + ' 天' : '—'}</td><td>${c.last}（${c.since} 天前）</td>
        <td>${due(c) ? '<span class="tag t-r">该返单了</span>' : c.cycle ? '<span class="tag t-g">正常</span>' : '<span class="tag t-gr">样本不足</span>'}</td>${multi() ? '<td>' + own(c.owner) + '</td>' : ''}</tr>`).join('') || '<tr><td colspan="9" class="mut">无</td></tr>'}</table>
      <div class="mut" style="margin-top:10px">口径：只统计近 120 天下单的客户；每人最多展示金额前 60 位。等级规则为临时规则，可按你们习惯调整。</div></div>`;
  };

  /* 业务员：管理视角对比 */
  V.m4 = () => {
    if (!LIVE.xm) return V0.m4();
    const O = LIVE.xm.owners;
    const ks = owners();
    const svc = LIVE.icbu?.service;
    return head('业务员与团队表现', ks.length > 1 ? '团队成员横向对比（小满）' : '我的表现（小满）') + srcBar() +
      (svc ? `<div class="g4"><div class="card kpi"><div class="t">店铺 5 分钟回复率</div><div class="v">${pct(svc.fast5min_reply_rate_30d)}</div><div class="s">近 30 天，国际站</div></div><div class="card kpi"><div class="t">首次回复率</div><div class="v">${pct(svc.first_reply_rate_30d)}</div></div><div class="card kpi"><div class="t">平均回复时长</div><div class="v">${svc.avg_reply_time_30d_h} h</div></div><div class="card kpi"><div class="t">在线接待人数</div><div class="v">${svc.active_agents}</div></div></div>` : '') +
      `<div class="card"><div class="ch"><h3>👥 业务员对比</h3><span class="chip">本月 = 下单时间在本月</span></div><table class="tb"><tr><th>业务员</th><th>本月单数</th><th>本月金额</th><th>120 天单数</th><th>待发货</th><th>超 30 天</th><th>售后</th><th>活跃商机</th><th>停留>10 天</th><th>90 天赢 / 输</th></tr>
      ${ks.map((k) => { const x = O[k].kpi; return `<tr style="cursor:pointer" onclick="LIVE.who='${k}';go('dash')"><td><b>${NAME[k] || k}</b></td><td class="num">${x.orders_month}</td><td class="num"><b>${money(x.amount_month)}</b></td><td class="num">${x.orders_120d}</td><td class="num">${x.wait_ship}</td><td class="num">${x.wait_ship_30}</td><td class="num">${x.after_sale}</td><td class="num">${x.opp_open}</td><td class="num">${x.opp_stale10}</td><td class="num">${x.opp_won_90d} / ${x.opp_lost_90d}</td></tr>`; }).join('')}</table>
      ${ks.length > 1 ? '<div class="mut" style="margin-top:10px">点击某一行，切到该业务员的驾驶舱。</div>' : ''}</div>`;
  };

  /* 售后：在原风险模块上加小满售后订单 */
  V.m13 = () => {
    const base = V0.m13().replace(demo, '');
    if (!LIVE.xm) return base;
    const d = pick();
    const as = d.orders.filter((o) => o.status === '售后');
    return base.replace('</div></div>', '</div></div>') + whoBar() +
      `<div class="card" style="margin-top:16px"><div class="ch"><h3>🧯 小满售后中订单</h3><span class="tag t-r">${as.length} 单</span></div><table class="tb"><tr><th>订单号</th><th>客户</th><th>国家</th><th>下单日</th><th>金额</th>${multi() ? '<th>业务员</th>' : ''}</tr>
      ${as.map((o) => `<tr><td>${esc(o.no)}</td><td><b>${esc(o.cust)}</b></td><td>${esc(o.country)}</td><td>${o.date}</td><td class="num">${money(o.amt)}</td>${multi() ? '<td>' + own(o.owner) + '</td>' : ''}</tr>`).join('') || '<tr><td colspan="6" class="mut">无</td></tr>'}</table></div>`;
  };

  /* 去掉导入/导出示例数据按钮（真实数据不走本地文件） */
  const sf = document.querySelector('.sfoot');
  if (sf) sf.style.display = 'none';
  localStorage.removeItem('hijabWB');

  boot();
})();
