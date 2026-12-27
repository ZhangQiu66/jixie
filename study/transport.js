/* Transportation simplex. Whole tonnes, integer cents and exact pivot tests. */
(() => {
  'use strict';
  const presets=[
    ['两仓三店',[30,20],[10,25,15],[5,2,6,1,4,3]],
    ['供应不足',[16,21],[10,25,15],[5,2,6,1,4,3],[9,15,10]],
    ['库存结余',[30,30],[10,25,15],[5,2,6,1,4,3],[2,1]],
    ['零基格',[10,40],[10,25,15],[5,2,6,1,4,3]]
  ];
  const sum=a=>a.reduce((s,v)=>s+v,0);
  const dot=(a,b)=>sum(a.map((v,k)=>v*b[k]));
  const money=v=>String(v/100).replace('-','−');
  const bracket=v=>v<0?'('+money(v)+')':money(v);
  const rowNames=['甲','乙','虚'],colNames=['1','2','3','虚'];
  const origin=i=>i===2?'虚拟仓':rowNames[i]+'仓';
  const target=j=>j===3?'虚拟店':colNames[j]+' 店';

  function solve(supply,demand,cost,extra){
    const a=supply.slice(),b=demand.slice(),c=cost.slice(),gap=sum(a)-sum(b);
    if(gap>0){b.push(gap);c.splice(3,0,extra[0]);c.push(extra[1]);}
    if(gap<0){a.push(-gap);c.push(...extra.slice(0,3));}
    const m=a.length,n=b.length,ix=k=>Math.floor(k/n),jx=k=>k%n;
    const name=k=>rowNames[ix(k)]+colNames[jx(k)];
    const x=c.map(()=>0),base=c.map(()=>false),nw=[];
    // On ties move down first, retaining one basic zero. The staircase
    // always has m+n-1 independent edges, even with zero supplies.
    const remainA=a.slice(),remainB=b.slice();
    let i=0,j=0;
    while(true){
      const k=n*i+j;
      x[k]=Math.min(remainA[i],remainB[j]);base[k]=true;
      nw.push({k,a:remainA[i],b:remainB[j],q:x[k]});
      remainA[i]-=x[k];remainB[j]-=x[k];
      if(i===m-1 && j===n-1)break;
      if(i<m-1 && !remainA[i])i++;else j++;
    }
    const steps=[];
    while(true){
      // Dual equations u_i+v_j=c_ij propagate along the basis tree.
      const tree=Array.from({length:m+n},()=>[]);
      base.forEach((on,k)=>{
        if(!on)return;
        const l=ix(k),r=m+jx(k);
        tree[l].push([r,k]);tree[r].push([l,k]);
      });
      const potentials=[];potentials[0]=0;
      const queue=[0],found=[];
      for(let p=0;p<queue.length;p++){
        const node=queue[p];
        for(const [to,k] of tree[node]){
          if(potentials[to]!==undefined)continue;
          potentials[to]=c[k]-potentials[node];
          queue.push(to);found.push({to,node,k});
        }
      }
      const u=potentials.slice(0,m),v=potentials.slice(m);
      const delta=c.map((q,k)=>q-u[ix(k)]-v[jx(k)]);
      // Bland's rule on row-major edge indices prevents cycling at zero pivots.
      const enter=delta.findIndex(d=>d<0);
      const s={x:x.slice(),base:base.slice(),cost:dot(x,c),u,v,delta,enter,cycle:[],found};
      steps.push(s);
      if(enter<0)break;
      // The unique existing path, plus the entering edge, is the loop.
      function path(h,prev){
        if(h===m+jx(enter))return [];
        for(const [to,k] of tree[h]){
          if(to===prev)continue;
          const rest=path(to,h);
          if(rest)return [k,...rest];
        }
        return null;
      }
      const cycle=[enter,...path(ix(enter),-1)];
      const minus=cycle.filter((_,idx)=>idx%2);
      const theta=Math.min(...minus.map(k=>x[k]));
      const leave=Math.min(...minus.filter(k=>x[k]===theta));
      Object.assign(s,{cycle,theta,leave,minus});
      cycle.forEach((k,t)=>{x[k]+=t%2?-theta:theta;});
      base[enter]=true;base[leave]=false;
    }
    return {a,b,c,m,n,ix,jx,name,nw,gap,steps};
  }

  function plan(model,s){
    const {a,b,m,n,c,ix,jx,name}=model;
    const cells=c.map((v,k)=>{
      const pos=s.cycle.indexOf(k);
      const change=pos<0?'':pos%2?'−':'＋';
      const kind=pos<0?'':pos%2?'trn-minus':'trn-plus';
      const number=s.base[k]?s.x[k]:0;
      const small=s.base[k]?(s.x[k]?'吨':'零基格'):'Δ '+money(s.delta[k]);
      const text=`${origin(ix(k))}至${target(jx(k))}，每吨 ${money(v)} 元，运量 ${number} 吨，${s.base[k]?'基格':'检验数 '+money(s.delta[k])}${change?'，调整符号 '+change:''}`;
      return `<div class="trn-cell ${kind} ${s.base[k]?'':'trn-vacant'}" title="${text}" aria-label="${text}" role="cell">
        ${change?`<i>${change}</i>`:''}<span><b>${s.base[k]?number:change?'0':'–'}</b>
        <small class="${!s.base[k]&&s.delta[k]<0?'trn-cut':''}">${small}</small></span></div>`;
    }).join('');
    const lines=s.cycle.map(k=>`${(jx(k)+.5)*100/n},${(ix(k)+.5)*100/m}`).join(' ');
    return `<div class="trn-view" role="region" aria-label="运输方案、位势与闭回路" tabindex="0">
      <div class="trn-matrix" style="--trn-m:${m};--trn-n:${n}">
        <div class="trn-corner">仓 / 店</div>
        ${b.map((q,j)=>`<div class="trn-axis">${target(j)}<small>需 ${q}</small></div>`).join('')}
        <div class="trn-corner">行位势 u</div>
        ${a.map((q,i)=>`<div class="trn-axis" style="grid-column:1;grid-row:${i+2}">${origin(i)}<small>供 ${q}</small></div><div class="trn-price" style="grid-column:-2;grid-row:${i+2}">${money(s.u[i])}</div>`).join('')}
        <div class="trn-grid" role="table" aria-label="各路线运量和非基格检验数">
          ${lines?`<svg class="trn-path" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="${lines}" vector-effect="non-scaling-stroke"/></svg>`:''}
          ${cells}
        </div>
        <div class="trn-corner">列位势 v</div>
        ${s.v.map(v=>`<div class="trn-price">${money(v)}</div>`).join('')}
        <div class="trn-corner">元/吨</div>
      </div>
    </div>`;
  }
  function lesson(model,step){
    const {m,n,ix,jx,name,nw,steps,c,a,b}=model;
    const s=steps[step],e=s.enter;
    const letter=i=>i<m?'u'+rowNames[i]:'v'+colNames[i-m];
    const price=i=>i<m?s.u[i]:s.v[i-m];
    const proofs=s.found.map(({to,node,k})=>`${letter(to)} = ${money(c[k])} − ${bracket(price(node))} = ${money(price(to))}`);
    const differential=k=>`Δ${name(k)} = ${money(c[k])} − ${bracket(s.u[ix(k)])} − ${bracket(s.v[jx(k)])} = ${money(s.delta[k])}`;
    const figures=(a,b)=>a.map((q,i)=>q+' × '+bracket(b[i])).join(' + ');
    const costSum=s.x.flatMap((v,k)=>v?[v+' × '+money(c[k])]:[]).join(' + ') || '0';
    const balance=`<p class="trn-calc">${costSum} = ${money(s.cost)} 元</p>`;
    let guide;
    if(e<0){
      const zero=s.delta.findIndex((d,k)=>!d&&!s.base[k]);
      guide=`<strong>所有非基格的检验数都不小于 0，当前方案最优。</strong>
        <p>按供需量乘对应的位势再求和，可以独立核对最低费用。</p>
        <p class="trn-calc">${figures(a,s.u)} + ${figures(b,s.v)} = ${money(dot(a,s.u)+dot(b,s.v))} 元</p>
        ${zero<0?'':`<p>${name(zero)} 的检验数为 0。如果从该格出发能沿闭回路调整正的运量，就能得到另一个同样便宜的方案。</p>`}`;
    }else{
      const delta=s.delta[e],t=s.theta;
      guide=`<strong>${name(e)} 入基，${name(s.leave)} 出基</strong>
        <p>按从上到下、从左到右的顺序，第一项负检验数是 ${differential(e)}。从这里出发，在基格转弯，沿回路交替增减。</p>
        <p class="trn-loop">${s.cycle.map((k,i)=>`<b class="${i%2?'trn-cut':'trn-add'}">${name(k)}${i%2?'−':'＋'}</b>`).join(' → ')} → ${name(e)}</p>
        <p>负号格限制调整量，θ = min(${s.minus.map(k=>s.x[k]).join(', ')}) = ${t} 吨。${s.minus.filter(k=>s.x[k]===t).length>1?'最小值并列，按行列顺序只移出一个基格。':''}${!t?'这次只换基，运量和费用不变。':'每个正号格加 '+t+' 吨，每个负号格减 '+t+' 吨。'}</p>
        <p class="trn-calc">调整后费用 = ${money(s.cost)} − ${money(-delta)} × ${t} = ${money(steps[step+1].cost)} 元</p>`;
    }
    return `<div class="trn-guide">${guide}</div>
      <details class="trn-detail"><summary>逐格核对位势、检验数和费用</summary>
        <p>令 u甲 = 0。基格满足 uᵢ + vⱼ = cᵢⱼ，沿已知的行或列求另一端。</p>
        <div class="trn-math">${proofs.join('<br>')}</div>
        <p>非基格用 Δᵢⱼ = cᵢⱼ − uᵢ − vⱼ，判断每多运一吨的成本变化。</p>
        <div class="trn-math">${c.flatMap((_,k)=>s.base[k]?[]:[differential(k)]).join('<br>')}</div>
        <p>把每条路线的运输量乘以单位费用，再全部相加。</p>${balance}
      </details>
      <details class="trn-detail"><summary>西北角法如何得到初始方案？</summary>
        <p>从左上角开始，每格取剩余供应和需求中的较小值。供应耗尽就向下移，需求满足就向右移。两者同时用完时，优先下移，必要时补零基格。</p>
        <div class="trn-math">${nw.map(z=>`${name(z.k)}　min(${z.a}, ${z.b}) = ${z.q} 吨${!z.q?'（零基格）':''}`).join('<br>')}</div>
        <p>共需 ${m} + ${n} − 1 = ${m+n-1} 个基格。西北角法只匹配数量，初始费用为 ${money(steps[0].cost)} 元，还需计算检验数判断是否最优。</p>
      </details>`;
  }

  window.mountTransport=function(root){
    const input=(k,label,quantity=false)=>`<input type="text" class="trn-input" data-trn-index="${k}" maxlength="${quantity?4:7}" inputmode="${quantity?'numeric':'decimal'}" aria-label="${label}" autocomplete="off">`;
    root.innerHTML=`<div class="trn-root"><div class="trn-layout">
      <section class="trn-box trn-editor">
        <div class="trn-top"><h3>运价与供需</h3><select class="trn-preset" aria-label="运输问题示例">
          ${presets.map(([s],i)=>`<option value="${i}">${s}</option>`).join('')}<option disabled value="custom">自定义</option>
        </select></div>
        <p>从甲、乙两仓配送到 3 家门店。表内填写单位运价（元/吨），末行、末列填写数量（吨）。</p>
        <table class="trn-editor-table"><thead><tr><th>仓 / 店</th><th>1 店</th><th>2 店</th><th>3 店</th><th>供应</th></tr></thead>
        <tbody>
          ${[0,1].map(i=>`<tr><th scope="row">${origin(i)}</th>${[0,1,2].map(j=>`<td>${input(i*3+j,origin(i)+'到'+target(j)+'的单位运价')}</td>`).join('')}<td>${input(i+6,origin(i)+'的供应量',true)}</td></tr>`).join('')}
          <tr><th scope="row">需求</th>${[0,1,2].map(j=>`<td>${input(j+8,target(j)+'的需求量',true)}</td>`).join('')}<td>吨</td></tr>
        </tbody></table>
        <div class="trn-dummy" hidden>
          <b></b>
          <div>${[0,1,2].map(i=>`<label><span></span>${input(i+11,'虚拟运价')}</label>`).join('')}</div>
        </div>
        <div class="trn-controls"><span>上限 9 999 吨，运价保留到分。</span><button class="trn-reset" type="button">重置例题</button></div>
        <p class="trn-error" role="alert" hidden></p>
        <div class="trn-balance"></div>
        <dl class="trn-results"></dl>
      </section>
      <section class="trn-box trn-solver">
        <div class="trn-top"><h3>表上作业法</h3>
          <div class="trn-nav"><button type="button" class="st-btn trn-prev">上一步</button><span></span><button type="button" class="st-btn st-solid trn-next">下一步</button></div>
        </div>
        <div class="trn-step" aria-live="polite"></div>
        <div class="trn-flow"></div>
        <p class="trn-hint">格内大字为运量，Δ 为非基格检验数。虚线连接需要增减运量的格子。</p>
        <div class="trn-lesson"></div>
      </section>
    </div></div>`;
    const el=root.querySelector('.trn-root'),get=s=>el.querySelector(s);
    const inputs=Array.from({length:14},(_,k)=>get(`[data-trn-index="${k}"]`));
    let step=0,model,oldMode=0,extras={};
    function render(){
      const {steps}=model,s=steps[step];
      get('.trn-prev').disabled=step===0;
      get('.trn-next').disabled=steps.length===1;
      get('.trn-next').textContent=step===steps.length-1?(step?'回到初始表':'已最优'):'下一步';
      get('.trn-nav span').textContent=`${step+1} / ${steps.length}`;
      get('.trn-step').innerHTML=`<strong>${step?'第 '+step+' 次调整后':'西北角初始方案'}</strong><span>当前费用 <b>${money(s.cost)}</b> 元</span>`;
      get('.trn-flow').innerHTML=plan(model,s);
      const view=get('.trn-view');
      get('.trn-hint').textContent='大字为运量，Δ 为非基格检验数。'+(s.enter<0?'':'虚线标出闭回路，角标表示调整方向。')+(view.scrollWidth>view.clientWidth?'左右滑动可看完整运输表。':'');
      const open=Array.from(el.querySelectorAll('details'),d=>d.open);
      get('.trn-lesson').innerHTML=lesson(model,step);
      el.querySelectorAll('details').forEach((d,i)=>{d.open=!!open[i]});
    }
    function update(){
      let error='';
      function read(field,k){
        const q=k>=6&&k<=10;
        const s=field.value.trim().replace('。','.').replace('．','.');
        const ok=q?/^\d{1,4}$/.test(s):/^(?:\d{1,4}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s);
        field.setAttribute('aria-invalid',String(!ok));
        if(!ok)error ||= q?'数量请填 0 到 9 999 的整数。':'单位费用请填 0 到 9 999.99 的数字，最多 2 位小数。';
        return ok?(q?Number(s):Math.round(+s*100)):0;
      }
      const data=inputs.slice(0,11).map(read),c=data.slice(0,6),a=data.slice(6,8),b=data.slice(8);
      const A=sum(a),B=sum(b),gap=A-B,mode=Math.sign(gap);
      if(!error&&mode!==oldMode){
        if(oldMode)extras[oldMode]=inputs.slice(11).map(f=>f.value);
        inputs.slice(11).forEach((f,k)=>f.value=extras[mode]?.[k]??0);
        oldMode=mode;
        get('.trn-dummy').hidden=!mode;
        get('.trn-dummy b').textContent=gap>0?'各仓每吨库存费用（元）':'各店每吨缺货损失（元）';
        el.querySelectorAll('.trn-dummy label').forEach((l,k)=>{
          l.hidden=gap>0&&k===2;
          const title=gap>0?origin(k):target(k);
          l.querySelector('span').textContent=title;
          inputs[11+k].setAttribute('aria-label',title+(gap>0?'每吨库存费用':'每吨缺货损失'));
        });
      }
      const extra=mode&&!error?inputs.slice(11,mode>0?13:14).map((f,i)=>read(f,i+11)):[];
      get('.trn-error').hidden=!error;
      get('.trn-error').textContent=error;
      for(const part of ['.trn-solver','.trn-balance','.trn-results'])get(part).hidden=!!error;
      if(error)return;
      model=solve(a,b,c,extra);
      step=0;
      const {steps,n}=model,first=steps[0],last=steps.at(-1);
      let info='供需相等，可直接用西北角法分配。';
      if(gap>0)info=`增加需求 ${gap} 吨的虚拟店，记入库存费用。最优方案中，甲、乙两仓分别留存 ${last.x[3]}、${last.x[7]} 吨。`;
      if(gap<0)info=`增加供应 ${-gap} 吨的虚拟仓，记入缺货损失。最优方案中，各店依次缺货 ${last.x.slice(2*n).join('、')} 吨。`;
      get('.trn-balance').innerHTML=`<strong>供应 ${A} 吨，需求 ${B} 吨</strong><p>${info}</p>`;
      get('.trn-results').innerHTML=[['初始费用',first.cost],['最低费用',last.cost],['可节省',first.cost-last.cost]].map(([l,v])=>`<div><dt>${l}</dt><dd>${money(v)} <small>元</small></dd></div>`).join('');
      render();
    }
    function fill(i){
      const [,a,b,c,extra=[]]=presets[i];
      extras={[Math.sign(sum(a)-sum(b))]:extra};
      oldMode=0;
      get('.trn-dummy').hidden=true;
      inputs.forEach((f,k)=>f.value=[...c,...a,...b,...extra][k]??0);
      get('.trn-preset').value=i;
      update();
    }
    get('.trn-editor').oninput=e=>{
      if(!e.target.matches('.trn-input'))return;
      get('.trn-preset').value='custom';update();
    };
    get('.trn-preset').onchange=e=>fill(+e.target.value);
    get('.trn-reset').onclick=()=>fill(0);
    get('.trn-prev').onclick=()=>{if(step){step--;render()}};
    get('.trn-next').onclick=()=>{step=(step+1)%model.steps.length;render()};
    fill(0);
  };
})();
