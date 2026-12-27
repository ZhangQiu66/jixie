(() => {
'use strict';
const fmt = (v, n = 3) => {
  if (v === Infinity) return '∞';
  if (v && Math.abs(v) < 10 ** -n) return v.toExponential(2);
  return v.toLocaleString('zh-CN', {maximumFractionDigits: n});
};
const pct = v => fmt(v*100, 3) + '%';
const heading = (title, value='') => `<div class="mod-heading"><strong>${title}</strong>${value ? `<span>${value}</span>` : ''}</div>`;
const button = (key, text, solid = false, off = false) =>
  `<button type="button" class="st-btn${solid?' st-solid':''}" data-do="${key}" ${off?'disabled':''}>${text}</button>`;
const guide = rows => `<ol class="mod-guide">${rows.map(r=>`<li>${r}</li>`).join('')}</ol>`;
const results = pairs => `<dl class="mod-results">${pairs.map(([term,value])=>`<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
const message = txt => `<p class="mod-note">${txt}</p>`;
const warning = txt => `<p role="alert" class="mod-warn">${txt}</p>`;
const line = (x1,y1,x2,y2,color='var(--border)',extra='') =>
  `<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="1.5" ${extra}/>`;
const label = (x,y,txt,color='var(--fg-soft)',size=17,anchor='middle') =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle" font-size="${size}" font-weight="600">${txt}</text>`;
const nodes = ['S','A','B','C','D','T'];
const links = ['SA','SB','AB','AC','BC','BD','CD','CT','DT'];
const point = {S:[30,118],A:[145,45],B:[145,191],C:[312,45],D:[312,191],T:[427,118]};
const pathConfig = {
  title:'道路长度', chapter:'第 9 章 · 第 202 页', note:'用 Dijkstra 法从 S 走到 T。道路双向通行，长度可填 0 至 99 的整数，留空表示没有这条路。',
  fields:links.map(k=>[k,k.split('').join('–'),0,99,1]),
  presets:[['恢复示例',6,2,1,3,7,9,2,7,3],['断开终点',6,2,1,3,7,9,2,'','']],
  quiz:['从 S 到 A 的暂定距离为 8，到 B 的已确定距离为 3。若 B 到 A 的长度为 2，松弛后 A 的距离是多少？',5,'比较原距离 8 和 3+2，保留较小的 5。']
};
const queueConfig = {
  title:'窗口与客流', chapter:'第 11 章 · 第 245–251 页', note:'顾客按泊松过程到达，服务时间服从指数分布。各窗口共用一条无限队列，先到先服务，无中途离开。',
  fields:[['lambda','到达率 λ（人/小时）',0.01,1000,0.01],['mu','单台服务率 μ（人/小时）',0.01,1000,0.01],['s','并列窗口 s（个）',1,20,1]],
  presets:[['单窗口',9,12,1],['双窗口',8,6,2],['临界负荷',12,6,2]],
  quiz:['M/M/1 中每小时到达 6 人，窗口每小时能服务 10 人。平均排队等待几分钟？',9,'平均逗留 60/(10−6) = 15 分钟，平均服务 60/10 = 6 分钟，等待 15−6 = 9 分钟。']
};
const inventoryConfig = {
  title:'需求与成本', chapter:'第 12 章 · 第 259 页', note:'需求均匀，整批到货，不允许缺货。无安全库存或数量折扣，每年的采购成本与批量无关。',
  fields:[['D','年需求 D（件）',1,10000000,1],['K','每次订货费 K（元）',0.01,100000,0.01],['h','每件年持有费 h（元）',0.01,100000,0.01],['days','年工作日（天）',1,366,1],['lead','订货提前期（工作日）',0,366,1]],
  presets:[['恢复示例',3600,50,4,300,5],['需求翻倍',7200,50,4,300,5]],
  quiz:['每次订货费 25 元，年需求 2400 件，每件年持有费 3 元。按基本 EOQ 模型计算，经济订货量是多少件？',200,'Q* = √(2×25×2400/3) = √40000 = 200 件。']
};

function shortest(weights) {
  const d = {S:0,A:Infinity,B:Infinity,C:Infinity,D:Infinity,T:Infinity};
  const via = {}, done = [], rows = [];
  while (!done.includes('T')) {
    // For ties, iteration order is S, A, B, C, D, T.
    let cur;
    for (const n of nodes) if (!done.includes(n) && d[n] < (cur ? d[cur] : Infinity)) cur = n;
    const changes = [], improved = [];
    if (cur) {
      done.push(cur);
      for (const e of cur === 'T' ? [] : links) {
        if (!e.includes(cur) || weights[e] === null) continue;
        const to = e.replace(cur,'');
        if (done.includes(to)) continue;
        const alt = d[cur]+weights[e], better = alt<d[to];
        changes.push(`${to}：${d[cur]} + ${weights[e]} = ${alt}${better ? '，由 '+fmt(d[to])+' 改为 '+alt : '，保留 '+d[to]}`);
        if (better) { via[to]=cur; d[to]=alt; improved.push(e); }
      }
    }
    const route = [];
    for (let n=cur;n;n=via[n]) route.unshift(n);
    rows.push({cur,d:{...d},done:[...done],route,changes,improved});
    if (!cur) break;
  }
  return rows;
}

function drawGraph(weights, row) {
  const {route,cur,done,improved} = row;
  const trail = route.join('');
  let paths='', tags='';
  for (const e of links) {
    if(weights[e] === null) continue;
    const [x,y]=point[e[0]], [u,v]=point[e[1]];
    const selected=trail.includes(e)||trail.includes(e[1]+e[0]), change=improved.includes(e);
    const ink = selected?'var(--primary)':change?'var(--ok)':'var(--muted)';
    const cx=(x+u)/2, cy=(y+v)/2;
    paths+=`<path d="M${x} ${y}L${u} ${v}" fill="none" stroke="${ink}" stroke-width="${selected?5:change?4:2}" opacity="${change||selected?1:0.6}" ${change?'stroke-dasharray="7 4"':''}/>`;
    tags+=`<rect x="${cx-15}" y="${cy-13}" width="30" height="26" rx="8" fill="var(--surface)"/>`+label(cx,cy+1,weights[e],selected||change?ink:'var(--fg-soft)',20);
  }
  for (const n of nodes) {
    const [x,y]=point[n], seen=done.includes(n), focus=n===cur;
    if (focus) tags+=`<circle cx="${x}" cy="${y}" r="27" fill="var(--primary)" opacity=".18"/>`;
    tags+=`<circle cx="${x}" cy="${y}" r="19" stroke="${seen?'var(--primary)':'var(--muted)'}" stroke-width="${seen?3:1.7}" fill="${focus?'var(--primary)':seen?'var(--primary-soft)':'var(--card)'}"/>`+label(x,y+1,n,focus?'var(--card)':seen?'var(--primary)':'var(--fg)',22);
  }
  return `<div class="mod-visual"><svg role="img" aria-label="从 S 到 T 的无向路网，${cur?'当前确定 '+cur:'终点不可达'}" viewBox="0 0 457 235">${paths}${tags}</svg></div>`;
}

function pathView(w, state) {
  const rows=shortest(w), last=rows.length-1;
  const pos = state.end ? last : Math.max(0,Math.min(state.step,last));
  state.step=pos;
  const row=rows[pos], {cur,d,done,route,changes}=row;
  const stepName=!cur?'终点 T 不可达':cur==='T'?`最短距离 ${d.T}`:`确定节点 ${cur}`;
  const text=!cur ? '所有可达节点都已确定。剩余节点的暂定距离为 ∞，算法停止。' :
    cur==='T' ? `最短路线为 <b>${route.join(' → ')}</b>，总长度 ${d.T}。终点已确定，可以停止。` :
    cur==='S' ? '起点 S 的距离为 0，其余初值为 ∞。从 S 出发，更新直接相连的节点。' :
    `未确定的节点中，${cur} 的暂定距离最小，为 ${d[cur]}。已知最短路线为 <b>${route.join(' → ')}</b>。`;
  return heading(stepName,`第 ${pos+1} / ${rows.length} 步`)+drawGraph(w,row)+
    `<div class="mod-legend"><span class="mod-path">已确定路径</span><span class="mod-change">本步更新</span></div>
    <div class="mod-dist">${nodes.map(n=>`<div class="${done.includes(n)?'mod-fixed':''}"><span>${n}${done.includes(n)?' ✓':''}</span><b>${fmt(d[n])}</b></div>`).join('')}</div>
    <div class="mod-toolbar">${button('back','上一步',false,pos===0)}${button('next','下一步',true,pos===last)}${pos===last?button('start','从头演算'):button('last','看结果')}</div>
    <div aria-live="polite" class="mod-step"><div>${text}</div>${changes.length?`<ul>${changes.map(c=>`<li>${c}</li>`).join('')}</ul>`:''}</div>`+
    message('蓝色带勾的节点已确定距离。更新时只保留更短的路径，距离相同则按节点顺序选取，保留先发现的前驱。');
}

function erlang(l, m, s) {
  // Scale hundredths before comparing capacity to avoid e.g. 0.30 < 3 × 0.10.
  const L=Math.round(l*100), M=Math.round(m*100), cap=s*M, rho=L/cap;
  const cutoff=Math.floor(L/M)+1, out={rho,cutoff,cap:cap/100};
  if (L>=cap) return out;
  const a=L/M;
  let term=1, sum=0;
  for(let i=1;i<=s;i++){ sum+=term; term*=a/i; }
  const B=term/(1-rho), p0=1/(sum+B), wait=B*p0;
  const wq=wait*6000/(cap-L), w=wq+6000/M;
  return {...out,a,B,sum,p0,wait,wq,w,lq:l*wq/60,len:l*w/60};
}

function queueView({lambda:l,mu:m,s}) {
  const {rho,cutoff,cap,a,B,sum,p0,wait,wq,w,lq,len}=erlang(l,m,s);
  const valid=rho<1;
  const tag=`M/M/${s} · ${valid?'稳态':'无稳态'}`;
  const bar=`<div class="mod-cap"><div class="mod-between"><span>负荷率 ρ</span><b style="color:var(--${valid?'primary':'err'})">${pct(rho)}</b></div>
    <div class="mod-meter" aria-hidden="true"><span style="width:${Math.min(rho*100,100)}%;background:var(--${valid?'primary':'err'})"></span></div>
    <div class="mod-between mod-sub"><span>到达 ${fmt(l)} 人/小时</span><span>总能力 ${fmt(cap)} 人/小时</span></div></div>`;
  const head=heading(tag,`至少需要 ${fmt(cutoff)} 个窗口`)+bar;
  if(!valid) return head+warning(`λ ${l===cap?'=':'>'} sμ，无法计算稳态等待时间。保持单台服务率不变，窗口数必须严格大于 ${fmt(l/m,5)}。`)+
    (cutoff<=20?button('fix','改用 '+cutoff+' 个窗口',true):message('所需窗口数超过演示上限 20，请降低到达率或提高服务率。'))+
    guide(['先把每个窗口的服务率换算为每小时人数。',`稳定要求 λ < sμ，即 ${l} < s × ${m}。`,`窗口数必须是整数，至少取 ⌊λ/μ⌋ + 1 = ${fmt(cutoff)}。`]);
  const variants=[s-1,s,s+1].filter(x=>x>=1&&x<=20).map(n=>({n,...erlang(l,m,n)}));
  const max=Math.max(...variants.map(v=>v.w||0));
  const bars=variants.map(v=>`<div class="mod-qrow ${v.n===s?'mod-current':''}"><span>${v.n} 台</span>${v.w?
    `<div class="mod-parts"><span style="width:${100*v.wq/max}%"></span><i style="width:${100*(60/m)/max}%"></i></div><b>${fmt(v.w,2)}</b>`:
    '<div class="mod-na">无法达到稳态</div>'}</div>`).join('');
  return head+results([['排队等待 Wq',fmt(wq)+' 分钟'],['系统逗留 W',fmt(w)+' 分钟'],['排队人数 Lq',fmt(lq)+' 人'],['系统人数 L',fmt(len)+' 人'],['需要等待的概率',pct(wait)],['系统空闲概率 P₀',pct(p0)]])+
    `<div class="mod-compare">${heading('平均逗留时间','单位为分钟')}${bars}<div class="mod-legend"><span class="mod-wait">排队</span><span class="mod-serve">服务</span></div></div>`+
    guide([
      `利用率 ρ = λ/(sμ) = ${l}/(${s}×${m}) = ${fmt(rho,6)}，满足 ρ < 1。`,
      ...(s===1 ? [`单台平均服务时间为 ${fmt(60/m)} 分钟。W = 60/(μ−λ) = ${fmt(w)} 分钟，Wq = W − 60/μ = ${fmt(wq)} 分钟。`] : [
        `令 a = λ/μ = ${fmt(a,5)}。将 n 从 0 到 ${s-1} 的 aⁿ/n! 相加，得 A ≈ ${fmt(sum,5)}。B = aˢ/[s!(1−ρ)] ≈ ${fmt(B,5)}。`,
        `P₀ = 1/(A+B) ≈ ${fmt(p0,5)}。顾客需要等待的概率为 B × P₀ ≈ ${pct(wait)}。`,
        `Wq = 60 × B × P₀/(sμ−λ) ≈ ${fmt(wq)} 分钟。W = Wq + 60/μ ≈ ${fmt(w)} 分钟。`]),
      `按小时换算，Lq = λWq/60 ≈ ${fmt(lq)} 人，L = λW/60 ≈ ${fmt(len)} 人。`
    ]);
}

function inventoryView({D,K,h,days,lead},state) {
  const opt=Math.sqrt(2*K*D/h), min=h*opt, ratio=state.ratio/100;
  const Q=opt*ratio, order=K*D/Q, hold=h*Q/2, total=order+hold, R=D/days*lead;
  const x=r=>30+(r-.25)*180, y=c=>211-c*88;
  const curves=[['var(--ok)',r=>0.5/r,'9 5'],['var(--muted)',r=>r/2,'3 4'],['var(--primary)',r=>(r+1/r)/2,'']];
  const viz=curves.map(([ink,f,dash])=>{
    const points=Array.from({length:151},(_,i)=>{
      const r=.25+i*.015;
      return x(r).toFixed(2)+','+y(f(r)).toFixed(2);
    });
    return `<polyline points="${points.join(' ')}" stroke="${ink}" fill="none" stroke-width="${dash?2.5:4}" stroke-dasharray="${dash}"/>`;
  }).join('');
  const X=x(ratio), Y=y(total/min);
  const chart=`<div class="mod-visual"><svg viewBox="0 0 472 253" role="img" aria-label="年成本曲线。经济订货量 ${fmt(opt)} 件，最低年相关成本 ${fmt(min,2)} 元，当前批量 ${fmt(Q)} 件。">
    ${[0,1,2].map(v=>line(25,y(v),446,y(v))+label(20,y(v),v,'var(--muted)',18,'end')).join('')}
    ${[.5,1,1.5,2,2.5].map(v=>line(x(v),y(0),x(v),y(0)+6)+label(x(v),233,fmt(v)+'×',v===1?'var(--primary)':'var(--muted)',18)).join('')}
    ${line(x(1),y(1),x(1),y(0),'var(--muted)','stroke-dasharray="4 4"')}
    ${viz}
    <circle cx="${x(1)}" cy="${y(1)}" r="6" fill="var(--card)" stroke="var(--primary)" stroke-width="3"/>
    ${line(X,Y,X,y(0),'var(--primary)','stroke-dasharray="6 3"')}
    <circle cx="${X}" cy="${Y}" r="12" fill="var(--primary)" opacity=".18"/>
    <circle cx="${X}" cy="${Y}" r="6" fill="var(--primary)" stroke="var(--card)" stroke-width="2"/>
  </svg></div>`;
  const rounded=[...new Set([Math.max(1,Math.floor(opt)),Math.ceil(opt)])];
  const cost=n=>K*D/n+h*n/2;
  const integer=rounded.sort((i,j)=>cost(i)-cost(j))[0];
  const change=(ratio+1/ratio)/2-1;
  return heading('年相关成本曲线',`试算批量 ${fmt(Q)} 件`)+chart+
    `<div class="mod-legend"><span class="mod-path">合计</span><span class="mod-change">订货费</span><span class="mod-hold">持有费</span></div>`+
    message('横轴为批量相对 Q* 的倍数，纵轴为年费用相对最低年相关成本的倍数。蓝点随试算批量移动。')+
    `<div class="mod-step" aria-live="polite">试算年费用 <b>${fmt(total,2)} 元</b>，其中订货费 ${fmt(order,2)} 元，持有费 ${fmt(hold,2)} 元。${state.ratio===100?'此时成本最低。':'比最低成本高 '+pct(change)+'。'}</div>`+
    results([['经济订货量 Q*',fmt(opt)+' 件'],['最低年相关成本',fmt(min,2)+' 元'],['再订货点 R',fmt(R)+' 件'],['最优订货周期',fmt(days*opt/D)+' 个工作日']])+
    guide([
      `年订货费为 KD/Q，年持有费为 hQ/2。令总成本对 Q 的导数为 0，得 Q* = √(2 × ${fmt(K)} × ${fmt(D)} / ${fmt(h)}) ≈ ${fmt(opt)} 件。`,
      `最优点的两项年费用相等，各为 ${fmt(min/2,2)} 元。最低年相关成本为 hQ* ≈ ${fmt(min,2)} 元。按整件下单时，比较相邻正整数的成本，可选 ${fmt(integer)} 件。`,
      `日需求为 ${fmt(D)}/${days} ≈ ${fmt(D/days)} 件。库存位置降至提前期需求 R = (${fmt(D)}/${days}) × ${lead} ≈ ${fmt(R)} 件时下单。`
    ])+
    (R>opt?message('提前期长于最优订货周期，可能有多批在途。触发下单时看库存位置，记得计入已订未到的货物。'):'');
}

window.mountModel = function(root,key) {
  const cfg={path:pathConfig,queue:queueConfig,inventory:inventoryConfig}[key];
  if(!cfg) { root.replaceChildren(); return; }
  const state={step:0,end:false,ratio:100};
  const edge=key==='path';
  const fields=cfg.fields.map(([k,title,min,max,step],i)=>{
    const range=`${fmt(min)}–${fmt(max)} · ${step===1?'整数':'最多两位小数'}`;
    return `<label><span>${title}</span><input type="number" inputmode="${step===1?'numeric':'decimal'}" min="${min}" max="${max}" step="${step}" value="${cfg.presets[0][i+1]}" title="${range}" name="${k}" ${edge?'placeholder="断开"':'required'}>${edge?'':`<small>${range}</small>`}</label>`;
  }).join('');
  root.innerHTML=`<section class="mod-shell"><div class="mod-frame">
    <div class="mod-config">
      ${heading(cfg.title,cfg.chapter)}
      <div class="mod-presets">${cfg.presets.map(([label],i)=>button('preset'+i,label)).join('')}</div>
      <div class="mod-fields ${edge?'mod-links':''}">${fields}</div>
      ${key==='inventory'?`<label class="mod-slider"><span class="mod-between">试算批量<output>100% × Q*</output></span><input type="range" min="25" max="250" value="100" step="1"><small>拖动横条，比较不同批量的年成本。</small></label>`:''}
      ${message(cfg.note)}
    </div>
    <div class="mod-view"></div>
    <form class="mod-test">${heading('随手练一题')}<div>${cfg.quiz[0]}</div><div class="mod-toolbar">
      <input type="number" step="any" inputmode="decimal" class="mod-response" required aria-label="自测答案" placeholder="输入数值">
      <button type="submit" class="st-btn st-solid">核对</button>${button('reveal','看解析')}</div>
      <div class="mod-feedback" role="status"></div></form>
  </div></section>`;
  const shell=root.firstElementChild, get=sel=>shell.querySelector(sel);
  const inputs=[...shell.querySelectorAll('.mod-fields input')], slider=get('.mod-slider input'), view=get('.mod-view');
  let data;
  function render(focusKey) {
    data={};
    const issues=[];
    inputs.forEach((el,i)=>{
      const [k,title,min,max,step]=cfg.fields[i];
      el.setAttribute('aria-invalid',String(!el.validity.valid));
      if(!el.validity.valid) issues.push(`${title} 请填写 ${fmt(min)} 至 ${fmt(max)} 的${step===1?'整数':'数值，最多保留两位小数'}。`);
      data[k]=el.value===''?null:el.valueAsNumber;
    });
    if(slider){
      state.ratio=slider.valueAsNumber;
      get('.mod-slider output').value=state.ratio+'% × Q*';
      slider.setAttribute('aria-valuetext','经济订货量的 '+state.ratio+'%');
    }
    view.innerHTML=issues.length?warning(issues.join(' ')):{path:pathView,inventory:inventoryView,queue:queueView}[key](data,state);
    if(focusKey){
      const control=view.querySelector(`[data-do="${focusKey}"]:not(:disabled)`) || view.querySelector('[data-do="next"]:not(:disabled), [data-do="back"]:not(:disabled)');
      control?.focus({preventScroll:true});
    }
  }
  get('.mod-config').oninput=()=>render();
  const response=get('.mod-response'), feedback=get('.mod-feedback');
  function check(reveal){
    const good=Math.abs(response.valueAsNumber-cfg.quiz[1])<1e-8;
    feedback.textContent=(reveal?'':good?'答对了。':'再算一次。')+(reveal||good?cfg.quiz[2]:'先检查公式和单位，再核对数值。');
    feedback.style.color=reveal?'var(--fg-soft)':good?'var(--ok)':'var(--err)';
  }
  response.oninput=()=>{feedback.textContent='';};
  get('.mod-test').onsubmit=e=>{e.preventDefault();check(false);};
  shell.onclick=e=>{
    const btn=e.target.closest('button[data-do]');
    if(!btn || !shell.contains(btn))return;
    const cmd=btn.dataset.do;
    if(cmd==='reveal') return check(true);
    if(cmd.startsWith('preset')){
      const vals=cfg.presets[Number(cmd.slice(6))];
      inputs.forEach((el,i)=>{el.value=vals[i+1];});
      if(slider)slider.value='100';
      state.step=0;state.end=false;
      return render();
    }
    if(cmd==='fix'){
      inputs[2].value=erlang(data.lambda,data.mu,data.s).cutoff;
      render();inputs[2].focus({preventScroll:true});return;
    }
    state.end=cmd==='last';
    if(cmd==='back')state.step--;
    if(cmd==='next')state.step++;
    if(cmd==='start')state.step=0;
    render(cmd);
  };
  render();
};
})();
