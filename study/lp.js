/* Two-variable production models. Exact arithmetic for pivots, ties and vertex tests. */
(() => {
  'use strict';
  const presets = [
    ['排产例题', [3,2], [[1,1,4],[2,1,6]]],
    ['整条边最优', [2,2], [[1,1,4],[2,1,6]]],
    ['退化换基', [3,2], [[1,0,3],[2,1,6],[1,1,4]]],
    ['目标无界', [3,2], [[1,0,3],[2,0,8]]]
  ];
  const vars = ['x','y','s₁','s₂','s₃'], letters='ABCDE';
  const gcd = (a,b) => b ? gcd(b,a%b) : a;
  class Q {
    constructor(n, d=1n) {
      if (!d) throw new RangeError('零分母');
      if (d<0) { n=-n; d=-d; }
      const g=gcd(n<0?-n:n,d);
      this.n=n/g; this.d=d/g;
    }
    add(q){return new Q(this.n*q.d+this.d*q.n,this.d*q.d)}
    sub(q){return new Q(this.n*q.d-this.d*q.n,this.d*q.d)}
    mul(q){return new Q(this.n*q.n,this.d*q.d)}
    div(q){return new Q(this.n*q.d,this.d*q.n)}
    eq(q){return this.n===q.n && this.d===q.d}
    lt(q){return this.n*q.d<q.n*this.d}
    toString(){return this.d===1n ? String(this.n) : this.n+'/'+this.d}
    valueOf(){return Number(this.n)/Number(this.d)}
  }
  const zero=new Q(0n), one=new Q(1n);
  function parse(str) {
    const [l,f='']=str.split('.');
    return new Q(BigInt(l+f),10n**BigInt(f.length));
  }
  function fmt(q){
    // Preserve the exact fraction if a short terminating decimal is not available.
    if(1000n%q.d===0n && q.n<1000000000000n && q.n> -1000000000000n) return String(+q).replace('-','−');
    return String(q).replace('-','−');
  }
  const xy=p=>`(${fmt(p[0])}, ${fmt(p[1])})`;
  const same=(p,q)=>p[0].eq(q[0]) && p[1].eq(q[1]);
  const score=(p,c)=>p[0].mul(c[0]).add(p[1].mul(c[1]));
  // All inequality coefficients are nonnegative and all bounds strictly positive.
  // The origin gives an initial slack basis. Bland's rule also resolves degeneracy.
  function simplex(c,rows){
    const cost=c.concat(rows.map(()=>zero)), basis=rows.map((_,i)=>i+2);
    let t=rows.map(([x,y,b],i)=>[x,y,...rows.map((_,j)=>i===j?one:zero),b]);
    const steps=[];
    while (true) {
      const z=j=>basis.reduce((s,b,i)=>s.add(cost[b].mul(t[i][j])),zero);
      const sigma=cost.map((v,j)=>v.sub(z(j)));
      const enter=sigma.findIndex(q=>q.n>0n);
      const theta=t.map(row=>enter>=0 && row[enter].n>0n ? row.at(-1).div(row[enter]) : null);
      let leave=-1;
      theta.forEach((q,i)=>{
        if (q && (leave<0 || q.lt(theta[leave]) || (q.eq(theta[leave]) && basis[i]<basis[leave]))) leave=i;
      });
      const p=[0,1].map(i=>basis.includes(i)?t[basis.indexOf(i)].at(-1):zero);
      steps.push({t,basis:[...basis],cost,sigma,enter,theta,leave,p,value:z(cost.length)});
      if (enter<0 || leave<0) break;
      const pivot=t[leave][enter], r=t[leave].map(v=>v.div(pivot));
      t=t.map((row,i)=>i===leave?r:row.map((v,j)=>v.sub(row[enter].mul(r[j]))));
      basis[leave]=enter;
    }
    return steps;
  }
  // Enumerate intersections independently from the simplex tableau.
  function vertices(rows){
    const lines=[...rows,[one,zero,zero],[zero,one,zero]];
    const list=[];
    lines.forEach(([a,b,f],i)=>lines.slice(i+1).forEach(([d,e,g])=>{
      const det=a.mul(e).sub(b.mul(d));
      if (!det.n) return;
      const p=[f.mul(e).sub(b.mul(g)).div(det), a.mul(g).sub(f.mul(d)).div(det)];
      if (p.some(q=>q.n<0n) || rows.some(r=>r[2].lt(score(p,r))) || list.some(q=>same(q,p))) return;
      list.push(p);
    }));
    // Origin → x intercept → decreasing x along frontier → y intercept.
    return list.sort((p,q)=>{
      if (!p[0].n && !p[1].n) return -1;
      if (!q[0].n && !q[1].n) return 1;
      return p[0].eq(q[0]) ? +p[1].sub(q[1]) : +q[0].sub(p[0]);
    });
  }
  function solve(c,rows){
    const steps=simplex(c,rows), fin=steps.at(-1), pts=vertices(rows);
    const free=[0,1].map(j=>rows.every(r=>r[j].n===0n));
    const flat=c.every(n=>!n.n), unlimited=fin.enter>=0;
    const best=pts.map(p=>!unlimited && score(p,c).eq(fin.value));
    const winners=pts.filter((p,i)=>best[i]);
    const ext=free.map((v,j)=>v ? Math.max(4,...pts.map(p=>+p[1-j])) : Math.max(...pts.map(p=>+p[j])));
    const limits=ext.map(v=>1.19*v);
    const clip=[...rows];
    free.forEach((v,j)=>{
      if(v)clip.push([j?zero:one,j?one:zero,parse(limits[j].toFixed(6))]);
    });
    const poly=clip.length===rows.length ? pts : vertices(clip);
    let note;
    if(unlimited){
      const j=free.findIndex((v,j)=>v&&c[j].n>0n);
      note=`${vars[j]} 不受任何资源限制，且每吨利润为正。令另一种产量为 0，持续增加 ${vars[j]}，利润没有上界。`;
    }else if(flat){
      note='两项单位利润均为 0，所有可行方案的利润都是 0，没有唯一的最优点。';
    }else if(free.some(Boolean)){
      note=`从 ${xy(fin.p)} 沿 ${vars[free.indexOf(true)]} 轴正向任意延伸，利润均为 ${fmt(fin.value)} 千元。最优解有无穷多个。`;
    }else if(winners.length>1){
      note=`从 ${xy(winners[0])} 到 ${xy(winners.at(-1))} 的整条边都最优，利润均为 ${fmt(fin.value)} 千元。`;
    }else{
      note=`甲产 ${fmt(fin.p[0])} 吨、乙产 ${fmt(fin.p[1])} 吨时利润最高，为 ${fmt(fin.value)} 千元。`;
    }
    return {steps,fin,pts,free,flat,unlimited,best,winners,limits,poly,note,c,rows};
  }
  const swatches=['var(--primary)','var(--lp-cyan)','var(--lp-violet)'];
  function ticks(ext){
    const base=10**Math.floor(Math.log10(ext/4));
    const step=[1,2,2.5,5,10].find(t=>t*base>=ext/4)*base;
    return Array.from({length:Math.floor(ext*.97/step)},(_,i)=>step*(i+1));
  }
  const axisLabel=n=>n>=10000 || n<.001 ? n.toExponential(1).replace('e+','e') : String(+n.toPrecision(3));
  function graph(model,step,chosen) {
    const {pts,free,flat,unlimited,best,winners,limits,poly,steps,c,rows}=model;
    const [X,Y]=limits;
    const L=58,R=410,T=21,B=252, W=R-L,H=B-T;
    const sx=x=>L+x/X*W, sy=y=>B-y/Y*H;
    const pos=p=>[sx(+p[0]),sy(+p[1])];
    const dot=(p,r,fill,stroke='none',width=1)=>`<circle cx="${sx(+p[0])}" cy="${sy(+p[1])}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
    const line=(x1,y1,x2,y2,stroke,w=1,attr='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" ${attr}/>`;
    const txt=(x,y,text,anchor='middle',cls='')=>`<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;
    // Clip the iso-profit line and each resource boundary to the chart, including
    // horizontal and vertical lines. Use normalized coordinates for tiny inputs.
    function boundary(a,b,d,color,width,dash=''){
      a*=X;b*=Y;
      if(!a&&!b)return '';
      const left=a?Math.max(0,(d-b)/a):0, right=a?Math.min(1,d/a):1;
      if (left>right+1e-9 || (!b && right!==left))return '';
      const top=b?Math.min(1,(d-a*left)/b):1, bottom=b?Math.max(0,(d-a*right)/b):0;
      if (top<0 || bottom>1+1e-9)return '';
      return line(L+W*left,B-H*top,L+W*right,B-H*bottom,color,width,dash);
    }
    const parts=[];
    ticks(X).forEach(v=>parts.push(line(sx(v),T,sx(v),B,'var(--border-soft)'),txt(sx(v),B+23,axisLabel(v))));
    ticks(Y).forEach(v=>parts.push(line(L,sy(v),R,sy(v),'var(--border-soft)'),txt(L-9,sy(v)+5,axisLabel(v),'end')));
    parts.push(`<polygon points="${poly.map(pos).join(' ')}" fill="var(--primary)" fill-opacity=".13"/>`);
    rows.forEach(([x,y,b],i)=>parts.push(boundary(+x,+y,+b,swatches[i],2.4)));
    const value=score(pts[chosen],c);
    if (!flat && !unlimited && winners.length>1){
      parts.push(`<polyline points="${winners.map(pos).join(' ')}" stroke="var(--ok)" stroke-width="6" fill="none"/>`);
    } else if(!flat && !unlimited && free.some(Boolean)){
      const [x,y]=pos(winners[0]);
      parts.push(line(x,y,free[0]?R:x,free[1]?T:y,'var(--ok)',5));
    }
    if(!flat) parts.push(boundary(+c[0],+c[1],+value,'var(--lp-amber)',2.5,'stroke-dasharray="8 5"'));
    parts.push(`<path d="M${L} 10 V${B} H${R+10} M${L-4} 17 l4 -7 4 7 M${R+3} ${B-4} l7 4 -7 4" fill="none" stroke="var(--muted)" stroke-width="1.35"/>`);
    parts.push(txt(L-10,B+19,'0','end'),txt(R+16,B-9,'x'),txt(L+16,15,'y'));
    // Open sides of the shaded region indicate missing bounds.
    if(free[0]) parts.push(`<path d="M${R-12} ${B-28}l7 6 -7 6" class="lp-open"/>`);
    if(free[1]) parts.push(`<path d="M${L+16} ${T+12}l6 -7 6 7" class="lp-open"/>`);
    const trail=steps.slice(0,step+1).map(s=>s.p);
    if (step>0)parts.push(`<polyline points="${trail.map(pos).join(' ')}" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linejoin="round"/>`);
    const occupied=[];
    pts.forEach((p,i)=>{
      const [x,y]=pos(p);
      const offsets=[[13,-12],[-13,-12],[14,21],[-14,21],[0,-23],[24,4],[-24,4]];
      const space=offsets.find(([a,b])=>x+a>L+1&&x+a<R+6&&y+b>T+1&&y+b<B-3&&
        occupied.every(([u,v])=>Math.abs(x+a-u)>14||Math.abs(y+b-v)>16)&&
        pts.every(q=>{const [u,v]=pos(q);return Math.hypot(x+a-u,y+b-5-v)>14;}));
      if (space){
        const [a,b]=space;occupied.push([x+a,y+b]);
        parts.push(txt(x+a,y+b,letters[i],'middle','lp-letter'));
      }
      parts.push(`<g data-lp-vertex="${i}" class="lp-dot"><title>${letters[i]} ${xy(p)}，z = ${fmt(score(p,c))}</title>${dot(p,12,'transparent')}${dot(p,5.5,best[i]?'var(--ok)':'var(--fg-soft)','var(--card)',1.6)}</g>`);
    });
    parts.push(dot(pts[chosen],9,'none','var(--lp-amber)',2.3));
    parts.push(dot(steps[step].p,same(pts[chosen],steps[step].p)?12:9,'none','var(--primary)',2));
    return `<svg class="lp-plot" viewBox="0 0 438 283" role="img" aria-label="可行域与顶点。${model.note}">${parts.join('')}</svg>`;
  }

  function tableau(model,idx){
    const {steps,rows}=model;
    const {cost,basis,t,enter,leave,theta,p,value,sigma}=steps[idx];
    const cls=(j,i=-1)=>j===enter&&enter>=0?i===leave&&i>=0?'lp-pivot':'lp-col':'';
    const head=cost.map((v,j)=>`<th class="${cls(j)}" scope="col">${vars[j]}</th>`).join('');
    const cf=cost.map((v,j)=>`<td class="${cls(j)}">${fmt(v)}</td>`).join('');
    const body=t.map((row,i)=>`<tr class="${i===leave?'lp-leave':''}">
        <td>${fmt(cost[basis[i]])}</td><th scope="row">${vars[basis[i]]}</th>
        ${row.map((q,j)=>`<td class="${cls(j,i)}">${fmt(q)}</td>`).join('')}
        <td>${theta[i]?fmt(theta[i]):'–'}</td>
      </tr>`).join('');
    const check=sigma.map((q,j)=>`<td class="${cls(j)}">${fmt(q)}</td>`).join('');
    let action='',explain='';
    if(enter<0){
      action='检验数全部非正，达到最优';
      explain=`令非基变量为 0，从 b 列读出基变量。最优值 z＝${fmt(value)}。${model.flat || model.winners.length>1 || model.free.some(Boolean)?'可行域内还有其他点达到相同利润。':'每个顶点的利润也可在图中逐一核对。'}`;
    }else if(leave<0){
      action=`${vars[enter]} 能持续增加，目标无界`;
      explain=`检验数 ${fmt(sigma[enter])} 为正，入基列却没有正元素。增加 ${vars[enter]} 不会使任一基变量变成负数，因此无须再换基。`;
    }else{
      const name=vars[enter], out=vars[basis[leave]], v=theta[leave], pivot=t[leave][enter];
      action=`${name} 入基，${out} 出基`;
      const ratios=theta.flatMap((q,i)=>q?[`${fmt(t[i].at(-1))} ÷ ${fmt(t[i][enter])} ＝ ${fmt(q)}`]:[]);
      const tie=theta.filter(q=>q&&q.eq(v)).length>1;
      explain=`按变量顺序，${name} 的检验数 ${fmt(sigma[enter])} 是第一个正值。只用入基列的正元素求比值，得 ${ratios.join('，')}。最小值为 ${fmt(v)}${tie?'，并列时取编号较小的基变量':''}。${!v.n?'本次步长为 0，发生退化换基，顶点和利润暂时不变。':''}`;
      explain+=`<br>把 ${out} 行除以主元 ${fmt(pivot)}，再把 ${name} 列的其他元素消成 0。换基后 z＝${fmt(value)}＋${fmt(sigma[enter])} × ${fmt(v)}＝${fmt(steps[idx+1].value)}。`;
    }
    const slacks=rows.map((r,j)=>`${vars[2+j]} = ${fmt(r[2].sub(score(p,r)))}`).join('，');
    return `<div class="lp-snapshot"><strong>${idx?'第 '+idx+' 次换基后':'初始表'}</strong><span>当前点 ${xy(p)}，z = ${fmt(value)}</span><span>${slacks}</span></div>
      <div class="lp-table-hint">左右滑动查看完整表格</div>
      <div class="lp-scroll" role="region" aria-label="单纯形表，可横向滚动" tabindex="0">
        <table class="lp-table">
          <thead><tr><th colspan="2" scope="row">cⱼ</th>${cf}<td colspan="2"></td></tr>
          <tr><th scope="col">c<sub>B</sub></th><th scope="col">基变量</th>${head}<th scope="col">b</th><th scope="col">θ</th></tr></thead>
          <tbody>${body}</tbody>
          <tfoot><tr><th colspan="2" scope="row">σⱼ</th>${check}<td colspan="2">z = ${fmt(value)}</td></tr></tfoot>
        </table>
      </div>
      <div class="lp-guide"><strong>${action}</strong><p>${explain}</p></div>`;
  }

  window.mountLP=function(root){
    const names=['单位利润','约束 1','约束 2','约束 3'];
    const field=(i,j)=>`<input class="lp-num" type="text" inputmode="decimal" autocomplete="off" maxlength="9" spellcheck="false" data-lp-field="${i}-${j}" aria-label="${names[i]}的${['甲产品系数','乙产品系数','资源上限'][j]}">`;
    const row=i=>`<div class="lp-equation" data-lp-row="${i}">
      ${i?`<span class="lp-line" aria-label="约束 ${i}" style="--lp-swatch:${swatches[i-1]}">${i}</span>`:'<b>z =</b>'}
      ${field(i,0)}<span>x +</span>${field(i,1)}<span>${i?'y ≤':'y'}</span>${i?field(i,2):''}</div>`;
    root.innerHTML=`<div class="lp-root">
      <div class="lp-layout">
        <section class="lp-box lp-form">
          <div class="lp-top"><h3>最大化利润</h3>
          <select aria-label="选择线性规划案例" class="lp-presets">
            ${presets.map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}
            <option value="custom" disabled>自定义</option>
          </select></div>
          <p class="lp-caption"></p>
          <div class="lp-fields">
            <div class="lp-field-label">目标函数</div>
            ${row(0)}
            <div class="lp-field-label lp-limit-title">资源约束 <span>x ≥ 0，y ≥ 0</span></div>
            ${row(1)}${row(2)}${row(3)}
          </div>
          <div class="lp-actions"><button class="lp-toggle" type="button"></button><button type="button" class="lp-reset">重置例题</button></div>
          <p class="lp-hint">输入后自动重算。系数非负，上限为正，最多 3 位小数。</p>
          <p class="lp-error" role="alert" hidden></p>
        </section>
        <section class="lp-box lp-chart">
          <div class="lp-top"><h3>图解法</h3><strong class="lp-maximum"></strong></div>
          <div class="lp-svg"></div>
          <div class="lp-legend"><span>可行域</span><span>最优点</span><span>当前基</span><span>利润线</span></div>
          <div class="lp-points" aria-label="选择顶点查看利润"></div>
          <p class="lp-selected" aria-live="polite"></p>
        </section>
        <div class="lp-note" aria-live="polite"></div>
        <section class="lp-box lp-steps">
          <div class="lp-top"><h3>单纯形法</h3>
            <div class="lp-nav"><button type="button" class="st-btn lp-back">上一步</button><span class="lp-count"></span><button type="button" class="st-btn st-solid lp-next">下一步</button></div>
          </div>
          <div class="lp-stage" aria-live="polite"></div>
          <details class="lp-read"><summary>怎么看这张表？</summary>
            <p>每条资源约束加一个非负松弛变量 s，使它成为等式。s 表示对应资源的剩余量。初始时 x 和 y 都取 0，松弛变量组成第一组基。</p>
            <p>cⱼ 是每个变量的目标系数，c<sub>B</sub> 是当前各基变量的目标系数。检验数 σⱼ＝cⱼ−Σᵢ c<sub>Bᵢ</sub> aᵢⱼ，表示让该非基变量增加 1 单位时目标的变化率。</p>
            <p>本表采用布兰德规则，按 x、y、s₁、s₂、s₃ 的顺序取第一个正检验数入基。θ 为右端 b 除以入基列正元素所得的比值，最小值决定本次步长。并列时选编号最小的基变量出基。</p>
          </details>
        </section>
      </div>
    </div>`;
    const el=root.querySelector('.lp-root'),get=s=>el.querySelector(s), box=get('.lp-fields');
    const controls=[0,1,2,3].map(i=>Array.from(get(`[data-lp-row="${i}"]`).querySelectorAll('input')));
    let n=2, model, step=0, chosen=0;
    function load(i){
      const [,c,rs]=presets[i];
      n=rs.length;
      [c,...rs,[0,1,3]].slice(0,4).forEach((r,k)=>r.forEach((v,j)=>{controls[k][j].value=v}));
      get('.lp-presets').value=String(i);
      update();
    }
    function update(){
      get('[data-lp-row="3"]').hidden=n<3;
      const toggle=get('.lp-toggle');
      toggle.textContent=n===3?'− 移除约束 3':'＋ 添加约束 3';
      toggle.setAttribute('aria-expanded',String(n===3));
      const defaultCase=get('.lp-presets').value==='0';
      get('.lp-caption').textContent=defaultCase?'甲、乙两种产品的产量分别为 x、y 吨，利润 z 以千元计。包装有 4 小时，加工有 6 小时。':'甲、乙两种产品的产量分别为 x、y 吨，利润 z 以千元计。每行约束代表一种资源的用量上限。';
      let error='';
      const [c,...rs]=controls.slice(0,n+1).map((r,i)=>r.map((input,j)=>{
        const s=input.value.trim().replace('。','.').replace('．','.');
        const ok=/^(?:\d{1,5}(?:\.\d{0,3})?|\.\d{1,3})$/.test(s) && (j<2 || +s>0);
        input.setAttribute('aria-invalid',String(!ok));
        if (!ok) error ||= `${names[i]}的${j===2?'资源上限须大于 0':'系数须为非负数'}，最多 5 位整数、3 位小数。`;
        return ok ? parse(s) : zero;
      }));
      get('.lp-error').hidden=!error;
      get('.lp-error').textContent=error;
      for(const name of ['.lp-chart','.lp-note','.lp-steps']) get(name).hidden=!!error;
      if (error) {model=null;return;}
      model=solve(c,rs);
      step=0;
      chosen=model.pts.findIndex(p=>same(p,model.fin.p));
      get('.lp-note').textContent=model.note+(model.free.some(Boolean)?' 图中仅显示可行域的一部分。':'');
      get('.lp-maximum').textContent=model.unlimited?'目标无界':`最大值 ${fmt(model.fin.value)}`;
      get('.lp-points').innerHTML=model.pts.map((p,i)=>`<button type="button" data-lp-vertex="${i}" aria-label="查看顶点 ${letters[i]} ${xy(p)}，利润 ${fmt(score(p,c))}">${letters[i]}</button>`).join('');
      render();
    }
    function plot(){
      const p=model.pts[chosen];
      get('.lp-svg').innerHTML=graph(model,step,chosen);
      get('.lp-points').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(chosen===i)));
      get('.lp-selected').textContent=`顶点 ${letters[chosen]} ${xy(p)}，z = ${fmt(score(p,model.c))}${model.best[chosen]?'，已最优':''}`;
      const labels=get('.lp-legend').children;
      labels[1].hidden=model.unlimited;
      labels[3].hidden=model.flat;
    }
    function render(){
      get('.lp-count').textContent=`${step+1} / ${model.steps.length}`;
      get('.lp-back').disabled=step===0;
      get('.lp-next').disabled=model.steps.length===1;
      get('.lp-next').textContent=step===model.steps.length-1?'回到初始表':'下一步';
      get('.lp-stage').innerHTML=tableau(model,step);
      plot();
    }
    get('.lp-presets').onchange=e=>load(Number(e.target.value));
    get('.lp-reset').onclick=()=>load(0);
    get('.lp-toggle').onclick=()=>{n=5-n;get('.lp-presets').value='custom';update()};
    box.oninput=()=>{get('.lp-presets').value='custom';update()};
    get('.lp-chart').onclick=e=>{
      const b=e.target.closest('[data-lp-vertex]');
      if(!b || !model)return;
      chosen=Number(b.dataset.lpVertex);plot();
    };
    function move(delta){
      step=(step+delta+model.steps.length)%model.steps.length;
      chosen=model.pts.findIndex(p=>same(p,model.steps[step].p));
      render();
    }
    get('.lp-back').onclick=()=>move(-1);
    get('.lp-next').onclick=()=>move(1);
    load(0);
  };
})();
