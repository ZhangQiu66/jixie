/* Journal-entry practice. Only the latest grade is persisted by the host. */
;(() => {
  'use strict';
  const groups = [
    ['资产', '库存现金', '银行存款', '应收账款', '预付账款', '在途物资', '原材料', '库存商品', '固定资产', '累计折旧'],
    ['负债', '短期借款', '应付账款', '合同负债', '应付职工薪酬', '应付利息', '长期借款'],
    ['所有者权益', '实收资本', '资本公积', '盈余公积', '本年利润', '利润分配'],
    ['成本', '生产成本', '制造费用'],
    ['损益', '主营业务收入', '主营业务成本', '销售费用', '管理费用', '财务费用', '所得税费用']
  ];
  const labels = ['提取现金','股东出资','资本溢价','取得借款','偿还本金','赊购材料','部分付款','在途采购','材料入库','支付货款','分配材料','计提工资','发放工资','计提折旧','分配制造费用','产品完工','预收货款','交货与收尾款','赊销产品','结转销售成本','收回欠款','支付广告费','购入办公用品','结转收入','结转成本费用','结转净利润'];
  const fmt = new Intl.NumberFormat('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2});
  const money = cents => fmt.format(cents / 100);
  const number = i => String(i+1).padStart(2,'0');
  const encode = text => String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const row = side => ({side, name:'', amount:''});
  const blank = () => ({lines:[row('debit'),row('credit')], grade:null});
  function parseAmount(text) {
    const raw = text.normalize('NFKC').trim();
    if (!/^(?:[0-9]{1,10}|[0-9]{1,3}(?:,[0-9]{3}){1,2})(?:\.[0-9]{1,2})?$/.test(raw)) return null;
    const [yuan, fen=''] = raw.replace(/,/g,'').split('.');
    const amount = Number(yuan)*100 + Number(fen.padEnd(2,'0'));
    return amount > 0 ? amount : null;
  }
  function totals(lines) {
    const sum = {debit:0, credit:0};
    for (const line of lines) sum[line.side] += parseAmount(line.amount) || 0;
    sum.diff = sum.debit - sum.credit;
    return sum;
  }
  function compare(lines, question) {
    const {diff} = totals(lines);
    if (diff !== 0) return (diff > 0 ? '借方' : '贷方')+'多了 '+money(Math.abs(diff))+' 元，先核对借贷合计。';
    for (const side of ['debit','credit']) {
      const observed = new Map();
      const label = side==='debit'?'借方':'贷方';
      for (const line of lines.filter(x=>x.side===side)) {
        observed.set(line.name, (observed.get(line.name)||0) + parseAmount(line.amount));
      }
      for (const [name, amount] of question[side]) {
        if (!observed.has(name)) return label+'应包含“'+name+'”，请检查科目和方向。';
        if (observed.get(name)!==Math.round(amount*100)) return label+'“'+name+'”的金额有误，请重新核算。';
      }
      if (observed.size !== question[side].length) return label+'有多余科目，请核对业务范围。';
    }
    return '';
  }
  window.mountEntries = function(root, results, onCheck) {
    const bank = window.entries;
    if (!bank || !bank.length) { root.textContent='分录题未加载，请刷新页面重试。';return; }
    const grades = {...results};
    const drafts = bank.map(blank);
    let current = bank.findIndex((_,i)=>typeof grades[i]!=='boolean');
    if (current < 0) current = Math.max(0,bank.findIndex((_,i)=>grades[i]===false));
    const options = groups.map(([type,...list])=>'<optgroup label="'+type+'">'+list.map(x=>'<option>'+x+'</option>').join('')+'</optgroup>').join('');
    const icon = (name,size=16) => window.Study?.icon?.(name,size) || '';
    root.innerHTML = `<div class="ent-lab">
      <form class="ent-sheet" novalidate autocomplete="off">
        <div class="ent-tools">
          <select class="ent-picker" aria-label="选择分录题目"></select>
          <div class="ent-progress"><span class="ent-count"></span><button type="button" class="ent-missed" data-ent="missed"></button></div>
        </div>
        <p class="ent-prompt" tabindex="-1"></p>
        <div class="ent-facts"><span>按一级科目填写</span><span>金额单位为元</span></div>
        <div class="ent-book">
          <div class="ent-head" aria-hidden="true"><span>借贷方向</span><span>会计科目</span><span>金额（元）</span></div>
          <div class="ent-lines"></div>
          <button class="ent-add" type="button" data-ent="add">${icon('plus')}添加一行</button>
          <div class="ent-totals" aria-live="polite" aria-atomic="true"></div>
        </div>
        <div class="ent-alert" role="alert" hidden></div>
        <div class="ent-actions">
          <button type="submit" class="st-btn st-solid">核对分录</button>
          <button type="button" class="st-btn" data-ent="reset">重做</button>
          <div class="ent-pager">
            <button type="button" class="st-btn" data-ent="prev">上一题</button>
            <button type="button" class="st-btn" data-ent="next"></button>
          </div>
        </div>
        <section class="ent-answer" aria-live="polite" hidden></section>
      </form>
    </div>`;
    const $ = sel => root.querySelector(sel);
    const form = $('.ent-sheet');
    const picker = $('.ent-picker');
    const lines = $('.ent-lines');
    const alertBox = $('.ent-alert');
    const feedback = $('.ent-answer');
    function updateMenu() {
      let correct=0, missed=0;
      picker.innerHTML = bank.map((item,i)=>{
        const status = grades[i]===true ? '已答对' : grades[i]===false ? '待订正' : '未答';
        if (grades[i]===true) correct++;
        if (grades[i]===false) missed++;
        return `<option value="${i}">第 ${number(i)} 题　${encode(labels[i] || item.question.slice(0,8))}　${status}</option>`;
      }).join('');
      picker.value = String(current);
      $('.ent-count').textContent='答对 '+correct+' / '+bank.length;
      $('.ent-missed').textContent='待订正 '+missed;
      $('.ent-missed').disabled = !missed;
      $('.ent-missed').title = missed ? '跳到下一道错题' : '暂无待订正的题目';
    }
    function renderRows() {
      const rows = drafts[current].lines;
      lines.innerHTML = rows.map((item,i)=>{
        const label='第 '+(i+1)+' 行';
        return `<div class="ent-row" data-index="${i}">
          <div class="ent-side" role="group" aria-label="${label}借贷方向">
            <button type="button" data-ent="debit" aria-pressed="${item.side==='debit'}">借</button>
            <button type="button" data-ent="credit" aria-pressed="${item.side==='credit'}">贷</button>
          </div>
          <select aria-label="${label}会计科目" class="ent-account"><option value="">选择科目</option>${options}</select>
          <label class="ent-amount"><span aria-hidden="true">¥</span><input class="ent-value" inputmode="decimal" maxlength="16" placeholder="0.00" aria-label="${label}金额（元）" type="text"></label>
          <button type="button" data-ent="remove" class="ent-remove" aria-label="删除${label}" title="删除${label}" ${rows.length<=1?'disabled':''}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/></svg>
          </button>
        </div>`;
      }).join('');
      Array.from(lines.children).forEach((el,i)=>{
        el.querySelector('select').value=rows[i].name;
        el.querySelector('input').value=rows[i].amount;
      });
    }
    function updateSums() {
      const rows=drafts[current].lines;
      const {debit,credit,diff}=totals(rows);
      const incomplete=rows.some(item=>parseAmount(item.amount)===null);
      const balance = incomplete ? '待填完整金额' : diff===0 ? '借贷平衡' : (diff>0?'借方多 ':'贷方多 ')+money(Math.abs(diff));
      $('.ent-totals').innerHTML=`<div>借方合计<strong>${money(debit)}</strong></div>
        <div>贷方合计<strong>${money(credit)}</strong></div>
        <span class="${incomplete?'':diff===0?'ent-good':'ent-bad'}">${balance}</span>`;
    }
    function updateFeedback() {
      const grade=drafts[current].grade;
      feedback.hidden=grade===null;
      if (!grade) {feedback.textContent='';return;}
      const question=bank[current];
      const reference = ['debit','credit'].flatMap(side=>question[side].map(([name,amount])=>
        `<div class="ent-refrow"><span>${side==='debit'?'借':'贷'}</span><b>${encode(name)}</b><strong>${money(Math.round(amount*100))}</strong></div>`)).join('');
      feedback.innerHTML = `<div class="ent-verdict ${grade.ok?'ent-good':'ent-bad'}">${grade.ok?'分录正确':'需要订正'}</div>
        ${grade.ok?'':'<p>'+encode(grade.reason)+'</p>'}
        <div class="ent-reference"><div><h4>参考分录</h4>${reference}</div><div><h4>解题思路</h4><p>${encode(question.explain)}</p></div></div>`;
    }
    function clearNotice() {
      alertBox.hidden=true;
      lines.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
      drafts[current].grade=null;
      updateFeedback();
    }
    function render() {
      alertBox.hidden=true;
      updateMenu();
      $('.ent-prompt').textContent=bank[current].question;
      $('[data-ent="prev"]').disabled=current===0;
      $('[data-ent="next"]').innerHTML=(current===bank.length-1?'回到首题':'下一题')+icon('arrow');
      renderRows();
      updateSums();
      updateFeedback();
    }
    function goTo(i) {
      if (i<0 || i>=bank.length) return;
      current=i;
      render();
      if ($('.ent-tools').getBoundingClientRect().top<108) $('.ent-tools').scrollIntoView({block:'start'});
    }
    picker.onchange=()=>goTo(Number(picker.value));
    function edit(event) {
      const el=event.target, line=el.closest('.ent-row');
      if (!line) return;
      drafts[current].lines[Number(line.dataset.index)][el.tagName==='SELECT'?'name':'amount']=el.value;
      clearNotice();
      updateSums();
    }
    lines.oninput=edit;
    lines.onchange=edit;
    form.onclick=event=>{
      const button=event.target.closest('button[data-ent]');
      if (!button || button.disabled) return;
      const action=button.dataset.ent;
      const draft=drafts[current];
      const rows=draft.lines;
      if (action==='prev') return goTo(current-1);
      if (action==='next') return goTo((current+1)%bank.length);
      if (action==='missed') {
        for (let offset=1;offset<=bank.length;offset++) {
          const next=(current+offset)%bank.length;
          if(grades[next]===false) return goTo(next);
        }
        return;
      }
      clearNotice();
      if (action==='reset') {
        drafts[current]=blank();
        renderRows();
        lines.querySelector('select').focus();
      } else if (action==='add') {
        rows.push(row(totals(rows).diff<0?'debit':'credit'));
        renderRows();
        lines.lastElementChild.querySelector('select').focus();
      } else {
        const line=button.closest('.ent-row');
        const i=Number(line.dataset.index);
        if (action==='remove') {
          if (rows.length>1) rows.splice(i,1);
          renderRows();
          lines.children[Math.min(i,rows.length-1)].querySelector('select').focus({preventScroll:true});
        } else if (action==='debit'||action==='credit') {
          rows[i].side=action;
          line.querySelectorAll('.ent-side button').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
        }
      }
      updateSums();
    };
    form.onsubmit=event=>{
      event.preventDefault();
      const draft=drafts[current];
      if(draft.grade) return;
      for (const [i,line] of draft.lines.entries()) {
        if (!line.name || parseAmount(line.amount)===null) {
          alertBox.textContent='第 '+(i+1)+' 行'+(!line.name?'请选择会计科目。':'请填写大于零的金额，最多保留两位小数。');
          alertBox.hidden=false;
          const target=lines.children[i].querySelector(!line.name?'select':'input');
          target.setAttribute('aria-invalid','true');
          target.focus();
          return;
        }
      }
      const reason=compare(draft.lines,bank[current]);
      grades[current]=!reason;
      draft.grade={ok:!reason,reason};
      updateMenu();
      updateFeedback();
      if (feedback.getBoundingClientRect().top>window.innerHeight-100) feedback.scrollIntoView({block:'nearest'});
      onCheck(current,!reason);
    };
    render();
  };
})();
