(()=>{
'use strict';
const {icon,hero,title,id}=Study, isOR=id==='or', books=isOR?[...orA,...orB]:accounting;
const $=s=>document.querySelector(s), root=$('#study-body'), esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])), pad=n=>String(n).padStart(2,'0');
const flatten=(k,p)=>books.flatMap(b=>b[k].map((v,i)=>({...v,ch:b.id,i,keyId:p+b.id+'_'+(i+1)})));
const secs=flatten('sections','s'),qs=flatten('questions','q'),exs=flatten('examples','e'), section=k=>secs.find(s=>s.keyId===k), item=k=>qs.find(q=>q.keyId===k);
const allTabs={dash:'复习总览',book:'章节精讲',examples:'例题拆解',quiz:'章节练习',lab:isOR?'模型实验室':'分录实训',exam:'模拟考试',atlas:isOR?'公式速查':'要点速查',review:'错题与收藏'};
const models=[['lp','线性规划',2],['transport','运输问题',5],['path','最短路',9],['queue','排队论',11],['inventory','存储论',12]];
const fmtQ=q=>!q.options?'数值题':q.options.length===2?'判断题':'单选题';
const answer=(q,v)=>q.options?(q.options[v]??'未作答'):v==null?'未作答':`${v} ${q.unit||''}`;
const ok=(q,v)=>typeof v==='number'&&(q.options?v===q.answer:Math.abs(q.answer-v)<=(q.tolerance??.001)+1e-9);
const count=(list,f)=>list.filter(f).length, countDone=b=>count(secs,x=>x.ch===b.id&&state.done[x.keyId]);
const ratio=(n,d)=>d?Math.round(n/d*100):0;
const numVal=str=>{const v=str.normalize('NFKC').replaceAll('−','-').trim();return /^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(v)&&Number.isFinite(+v)?+v:null};
const init=()=>({course:id,done:{},answers:{},stars:{},examples:{},entries:{},history:[],active:null,last:'',theme:'light'});
let state=init(),tab='dash',ch=1,group=0,lastSec='',exIndex=0,step=0,qCh=0,qMode='',pool=qs,idx=0,retrying=false,review='wrong',tool='lp',ready=false,report=null;
function stats(s){
 const attempted=qs.filter(q=>s.answers[q.keyId]!=null),wrong=attempted.filter(q=>!ok(q,s.answers[q.keyId])),n=attempted.length,done=count(secs,v=>s.done[v.keyId]);
 return {answered:n,correct:n-wrong.length,wrong:wrong.length,wrong_ids:wrong.map(q=>q.keyId),progress_pct:ratio(done,secs.length)};
}
const kit=ReviewAccountKit.init({siteId:isOR?'operations_research':'accounting',siteName:title,legacyCompat:false,getStats:stats});
function save(){if(ready){kit.save({...state,favs:state.stars,calcDone:state.entries,examHistory:state.history.map(a=>({pct:a.score,ts:a.end})).reverse()});chrome()}}
function chrome(){
 const s=stats(state);
 document.body.dataset.theme=state.theme==='dark'?'dark':'light';
 $('#sb-total-pct').textContent=s.progress_pct+'%';$('#sb-total-bar').style.width=s.progress_pct+'%';
 const badge={book:count(secs,v=>state.done[v.keyId])+'/'+secs.length,examples:count(exs,v=>state.examples[v.keyId])+'/'+exs.length,quiz:s.answered+'/'+qs.length,review:s.wrong||'',lab:isOR?models.length:Object.values(state.entries).filter(Boolean).length+'/'+entries.length,exam:state.active?'进行中':''};
 for(const el of document.querySelectorAll('[data-tab]')){
   el.classList.toggle('active',el.dataset.tab===tab);
   if(el.classList.contains('nav-item'))el.querySelector('.nav-badge').textContent=badge[el.dataset.tab]||'';
 }
}
function initNav(){
 for(const [k,t] of Object.entries(allTabs)){
 $('#sidebar-nav').insertAdjacentHTML('beforeend',`${k==='dash'?'<div class="sb-group-label">课程学习</div>':k==='exam'?'<div class="sb-group-label">自测与复盘</div>':''}<button class="nav-item" data-tab="${k}">${icon(k)}<span class="nav-label">${t}</span><span class="nav-badge"></span></button>`);
 $('#mobile-nav').insertAdjacentHTML('beforeend',`<button class="m-nav-tab" data-tab="${k}">${({dash:'总览',book:'精讲',examples:'例题',quiz:'刷题',lab:isOR?'实验室':'分录',exam:'模考',atlas:'速查',review:'错题收藏'})[k]}</button>`);
 }
}
const button=(action,label,solid=false)=>`<button type="button" class="st-btn ${solid?'st-solid':''}" data-act="${action}">${label}</button>`;
const link=(action,label)=>`<button type="button" class="u-link" data-act="${action}">${label}</button>`;
const hint=text=>`<span class="u-hint">${text}</span>`;
const row=(left,right='')=>`<div class="u-row">${left}${right}</div>`;
const chips=(actions,active)=>`<div class="u-chips">${actions.map(([action,label])=>`<button class="${active===action?'is-on':''}" data-act="${action}" aria-pressed="${active===action}">${label}</button>`).join('')}</div>`;
const select=(action,chosen,all=false)=>`<select aria-label="选择章节" data-pick="${action}">${all?'<option value="0">全部章节</option>':''}${books.map(b=>`<option value="${b.id}" ${chosen===b.id?'selected':''}>${pad(b.id)}　${b.title}</option>`).join('')}</select>`;
const heading=(extra='',label=allTabs[tab])=>`<header class="u-title"><h1>${label}</h1>${extra}</header>`;
const pg=n=>n?`<span class="u-pg">第 ${n} 页</span>`:'';
const meter=(n,d)=>`<div class="u-track"><i style="width:${ratio(n,d)}%"></i></div>`;
const empty=(text,action='quiz',label='去练习')=>`<div class="u-empty">${icon('book',32)}<p>${text}</p>${button(action,label,true)}</div>`;
function view(html,up=true){
 root.innerHTML=html;chrome();
 if(up)window.scrollTo({top:0,behavior:'instant'});
}
function dashboard(up=true){
 const s=stats(state),last=section(state.last),next=last&&state.done[last.keyId]?secs.find(x=>!state.done[x.keyId]&&secs.indexOf(x)>secs.indexOf(last))||secs.find(x=>!state.done[x.keyId])||last:last||secs[0],done=count(secs,v=>state.done[v.keyId]);
 const subsets=isOR?['全部','第 1–4 章','第 5–8 章','第 9–14 章']:['全部','第 1–3 章','第 4–6 章','第 7–10 章'];
 const cut=isOR?[0,4,8,14]:[0,3,6,10];
 const list=books.filter(b=>!group||b.id>cut[group-1]&&b.id<=cut[group]);
 const chapters=`<section class="u-panel u-toc">${row('<h2>'+icon('book',21)+'章节目录</h2>',hint(`${books.length} 章 · ${secs.length} 节`))}
 ${chips(subsets.map((l,i)=>['group:'+i,l]),'group:'+group)}
 ${list.map(b=>{const c=countDone(b);return `<button class="u-chapter" data-act="chapter:${b.id}"><span class="u-index ${c===b.sections.length?'complete':''}">${c===b.sections.length?icon('check'):pad(b.id)}</span><span class="u-cname"><b>${b.title}</b><small>${b.page?'第 '+b.page+' 页　':''}${b.sections.length} 节　${b.examples.length} 道例题　${b.questions.length} 道练习</small></span><span class="u-bar">${meter(c,b.sections.length)}${c}/${b.sections.length}</span>${icon('right',16)}</button>`}).join('')}</section>`;
 const progress=`<section class="u-panel">${row('<h2>学习进度</h2>',hint('已掌握小节'))}<div class="u-status"><div class="u-ring" style="--pct:${s.progress_pct}%"><strong>${s.progress_pct}<small>%</small></strong></div><div>${row(hint('精讲小节'),`<b>${done} / ${secs.length}</b>`)}${row(hint('已做练习'),`<b>${s.answered} / ${qs.length}</b>`)}${row(hint('正确率'),`<b>${s.answered?ratio(s.correct,s.answered)+'%':'—'}</b>`)}</div></div>
 <div class="u-duo">${link('review',icon('refresh')+`错题 ${s.wrong}`)}${link('stars',icon('review')+`收藏 ${Object.keys(state.stars).length}`)}</div></section>`;
 const tools=`<section class="u-panel u-links"><h2>${icon('lab',21)}${allTabs.lab}</h2>${(isOR?models.map(([k,t,c],i)=>['tool:'+k,t,['图解与单纯形表','表上作业法','逐步标号','单台与多台','经济订货批量'][i]]):[['lab','借贷分录',entries.length+' 笔实训'],['chapter:2','会计等式','资产与权益'],['chapter:10','报表勾稽','期末核对']]).map(([a,l,d])=>`<button data-act="${a}"><b>${l}</b>${hint(d)}${icon('right',15)}</button>`).join('')}</section>`;
 view(`${hero(isOR?'《管理运筹学》第二版<span class="u-ed">14 章，63 节</span>':'基础会计通用版<span class="u-ed">10 章，40 节</span>',button('section:'+next.keyId,(last?'继续学习':'开始学习')+icon('arrow'),true)+button('quiz','章节练习'))}
 <div class="u-grid">${chapters}<div class="u-rail">${progress}${tools}<section class="u-panel u-resume"><h2>${state.active?'模考进行中':'模拟考试'}</h2><p>20 道题，限时 30 分钟。交卷后查看逐题解析。</p>${button('exam',state.active?'继续模考':'进入模考')}</section></div></div>
 <p class="u-foot">${isOR?'目录与起始页对应《管理运筹学》第二版。':'按基础会计通用课程编排。'}讲解、例题及模拟练习均为自编，考试范围以授课教师通知为准。</p>`,up)
}


function chapter(k,secKey){
 tab='book';ch=k;
 const b=books[k-1],sub=secs.filter(x=>x.ch===ch);
 let cur=section(secKey)||sub.find(x=>!state.done[x.keyId])||sub[0];
 lastSec=cur.keyId;
 if(state.last!==lastSec){state.last=lastSec;save()}
 const nav=`<aside class="u-panel u-secnav">${row('<h2>本章小节</h2>',hint(countDone(b)+' / '+sub.length))}${sub.map(x=>`<button class="${x===cur?'is-on':''}" data-act="section:${x.keyId}"><span>${state.done[x.keyId]?icon('check',16):pad(x.i+1)}</span>${x.title}${pg(x.page)}</button>`).join('')}</aside>`;
 const mod=models.find(m=>m[2]===ch),bNext=secs[secs.indexOf(cur)+1],prev=secs[secs.indexOf(cur)-1];
 const more=isOR&&mod?button('tool:'+mod[0],icon('lab')+'动手演算'):!isOR?button('lab','分录实训'):'';
 view(heading(select('chapter',k))+ '<select class="u-mobile-sec" aria-label="选择小节" data-pick="section">'+sub.map(x=>'<option value="'+x.keyId+'" '+(cur===x?'selected':'')+'>'+pad(x.i+1)+'　'+esc(x.title)+'</option>').join('')+'</select>'+`<div class="u-grid u-reader"><article class="u-panel u-long">${row(hint(`第 ${b.id} 章　${b.title}`),pg(cur.page))}
 <h2>${cur.title}</h2><p>${esc(cur.body)}</p><div class="u-key">${esc(cur.key)}</div>
 <div class="u-controls">${button('done:'+lastSec,(state.done[lastSec]?icon('check')+'已掌握，点击撤销':'标为已掌握'),!state.done[lastSec])}${more}</div>
 <hr><h3>本章学习目标</h3><p>${esc(b.focus)}</p><h3>易错提醒</h3><p>${esc(b.pitfall)}</p><div class="u-controls">${button('example:'+ch,`看例题（${b.examples.length}）`)}${button('practice:'+ch,`练习本章（${b.questions.length}）`,true)}</div>
 <hr>${row(prev?link('section:'+prev.keyId,'上一节'):link('dash','回到目录'),bNext?link('section:'+bNext.keyId,(bNext.ch===ch?'下一节':'下一章')+icon('arrow')):link('exam','去模考'))}</article>${nav}</div>`);
}
function example(k,n=0,up=true){
 tab='examples';ch=k;exIndex=n;
 const b=books[k-1],e=exs.filter(x=>x.ch===k)[n];
 const all=step>=e.steps.length,marked=state.examples[e.keyId];
 view(heading(select('example',k))+`<div class="u-grid u-reader"><article class="u-panel u-long">
 ${row(hint(`第 ${k} 章　${b.title}`),hint(`例 ${n+1} / ${b.examples.length}`))}<h2>${esc(e.title)}</h2><p>${esc(e.question)}</p>
 ${e.steps.slice(0,step).map((s,i)=>`<div class="u-step"><span class="u-index">${pad(i+1)}</span><p>${esc(s)}</p></div>`).join('')}
 ${all?`<div class="u-key">${esc(e.answer)}</div>`:''}
 <div class="u-controls">${all?button('learned',marked?icon('check')+'已学会，点击撤销':'标为学会',!marked):button('step',(step?'下一步':'查看第一步')+'　'+step+'/'+e.steps.length,true)}${button(all?'again':'allsteps',all?'重新推导':'展开全部')}</div>
 <hr>${row(link('practice:'+k,'练习本章'),exs[exs.indexOf(e)+1]?link('exid:'+exs[exs.indexOf(e)+1].keyId,'下一例'+icon('arrow')):link('dash','回到目录'))}</article>
 <aside class="u-panel u-secnav"><h2>本章例题</h2>${exs.filter(x=>x.ch===k).map(x=>`<button class="${x===e?'is-on':''}" data-act="exid:${x.keyId}"><span>${state.examples[x.keyId]?icon('check'):pad(x.i+1)}</span>${esc(x.title)}</button>`).join('')}</aside></div>`,up);
}
function lab(k){
 tab='lab';tool=k||tool;view(heading()+`<section class="u-panel u-lab">${isOR?chips(models.map(([a,b])=>['tool:'+a,b]),'tool:'+tool):''}<div id="u-lab"></div></section>`);
 const el=$('#u-lab');
 if(!isOR)window.mountEntries(el,state.entries,(i,right)=>{state.entries[i]=right;save()});
 else if(tool==='lp')window.mountLP(el);
 else if(tool==='transport')window.mountTransport(el);
 else window.mountModel(el,tool);
}
function atlas(k){
 tab='atlas';ch=k;
 view(heading(select('atlas',k))+`<article class="u-panel u-long"><h2>${books[k-1].title}</h2>${secs.filter(s=>s.ch===k).map(s=>`<div class="u-fact">${row(link('section:'+s.keyId,esc(s.title)),pg(s.page))}<p>${esc(s.key)}</p></div>`).join('')}<div class="u-controls">${button('practice:'+k,'本章练习',true)}${k<books.length?button('atlas:'+(k+1),'下一章'):''}</div></article>`);
}
const written=(q)=>state.answers[q.keyId]!=null;
const wrongQ=q=>written(q)&&!ok(q,state.answers[q.keyId]);
function practice(c=0,mode='',target=''){
 tab='quiz';qCh=c;qMode=mode;
 pool=qs.filter(q=>(!c||q.ch===c)&&(!mode||(mode==='new'?!written(q):mode==='wrong'?wrongQ(q):mode==='stars'?state.stars[q.keyId]:fmtQ(q)===mode)));
 idx=Math.max(0,pool.findIndex(q=>target?q.keyId===target:!written(q)));
 retrying=mode==='wrong';renderQ();
}
function reviewPage(){
 tab='review';
 const list=qs.filter(q=>review==='wrong'?wrongQ(q):state.stars[q.keyId]);
 view(heading()+`<div class="u-panel">${row(chips([['review','错题　'+stats(state).wrong],['stars','收藏　'+Object.keys(state.stars).length]],review==='wrong'?'review':'stars'),list.length?button('filter:'+review,review==='wrong'?'重练错题':'复习收藏',true):'')}
 ${list.length?list.map(q=>`<button class="u-questionrow" data-act="single:${q.keyId}">${hint(`第 ${q.ch} 章　${fmtQ(q)}`)}<span>${esc(q.stem)}</span>${icon('right')}</button>`).join(''):empty(review==='wrong'?'暂时没有错题。练习中做错的题会自动收入，重做答对后移出。':'点击题目右上角的星标，随时回来复习。')}</div>`);
}
function renderQ(up=true){
 const exam=tab==='exam',ex=state.active;
 if(exam){if(!ex)return examStart();pool=ex.ids.map(item);idx=ex.index}
 const headingText=heading(exam?'<strong id="u-clock"></strong>':select('practice',qCh,true));
 const filter=exam?'':chips([['filter:','全部'],...['单选题','判断题','数值题'].map(t=>['filter:'+t,t]),['filter:new','未作答'],['filter:wrong','错题'],['filter:stars','收藏']],'filter:'+qMode);
 if(!pool.length)return view(headingText+filter+empty('当前范围没有符合条件的题目。','quiz','查看全部练习'));
 const q=pool[idx],k=q.keyId,set=exam?ex.responses:state.answers,v=set[k],locked=!exam&&v!=null&&!retrying,right=ok(q,v),star=state.stars[k];
 const inputs=q.options?q.options.map((a,i)=>`<button data-act="pick:${i}" class="u-opt ${locked?(i===q.answer?'u-good':v===i?'u-bad':''):exam&&v===i?'u-pick':''}" ${locked?'disabled':''}><b>${'ABCD'[i]}</b><span>${esc(a)}</span>${locked&&i===q.answer?icon('check'):exam&&v===i?'已选':''}</button>`).join(''):
 `<form id="u-num"><input type="text" inputmode="${q.answer<0?'text':'decimal'}" aria-label="数值答案" placeholder="输入数值" value="${locked||exam?esc(v):''}" ${locked?'disabled':''}>${hint(esc(q.unit||''))}${locked?'':`<button type="submit" class="st-btn st-solid">${exam?'确认答案':'提交答案'}</button>`}<small id="u-err" role="status"></small></form>`;
 const explain=locked?`<div role="status" class="u-feedback ${right?'u-good':'u-bad'}"><strong>${right?'回答正确':'回答有误'}　${esc(answer(q,q.answer))}</strong><p>${esc(q.explain)}</p>${link('retry','重新作答')}</div>`:'';
 const filterNav=idx+1<pool.length?button('index:'+(idx+1),'下一题'+icon('arrow'),true):exam?button('submit','交卷',true):button('summary','本组小结',true);
 const nav=`<aside class="u-panel u-map">${row('<h2>答题卡</h2>',hint('已答 '+count(pool,t=>set[t.keyId]!=null)+' / '+pool.length))}
 <div class="u-numbers">${pool.map((t,i)=>`<button data-act="index:${i}" class="${set[t.keyId]==null?'':exam?'u-pick':ok(t,set[t.keyId])?'u-good':'u-bad'} ${i===idx?'cur':''}">${i+1}</button>`).join('')}</div>
 ${exam?button('submit','结束并交卷'):row(link('chapter:'+q.ch,'本章精讲'),link('example:'+q.ch,'例题拆解'))}</aside>`;
 view(headingText+filter+`<div class="u-grid u-paper"><article class="u-panel u-long">
 ${row(hint(`第 ${idx+1} / ${pool.length} 题　·　${fmtQ(q)}　·　第 ${q.ch} 章`),exam?'':link('star',icon('review')+(star?'已收藏':'收藏')))}
 <h2 class="u-stem">${esc(q.stem)}</h2>${inputs}${explain}<hr>
 ${row(idx?button('index:'+(idx-1),'上一题'):'<span></span>',filterNav)}</article>${nav}</div>`,up);
 if(exam)tick();
 const form=$('#u-num');
 if(form&&exam)form.querySelector('input').oninput=e=>{
  const el=e.target, val=numVal(el.value);
  if(val==null){delete ex.responses[k];$('#u-err').textContent=el.value?'请填写有效数字。':''}
  else {ex.responses[k]=val;$('#u-err').textContent='已记录'}
  $('.u-map .u-hint').textContent='已答 '+Object.keys(ex.responses).length+' / '+pool.length;
  $('.u-numbers .cur').classList.toggle('u-pick',val!=null);
  save();
 };
 if(form)form.onsubmit=e=>{e.preventDefault();const n=numVal(form.querySelector('input').value);if(n===null){$('#u-err').textContent='请填写有效数字，可带负号和小数点。';return}record(n)};
}
function record(v){
 const k=pool[idx].keyId;
 if(tab==='exam'){if(Date.now()>=state.active.end)return finish();state.active.responses[k]=v}
 else {state.answers[k]=v;retrying=false}
 save();renderQ(false);
 if(tab==='exam'&&$('#u-err'))$('#u-err').textContent='已记录';
}
function summary(){
 const attempted=count(pool,written),n=count(pool,wrongQ);
 view(heading('','本组小结')+`<div class="u-panel u-long"><h2>答对 ${attempted-n} 题，共 ${pool.length} 题</h2>${meter(attempted-n,pool.length)}<p>答错 ${n} 题，未作答 ${pool.length-attempted} 题。</p><div class="u-controls">${button('backpool','返回答题卡')}${button('review','查看错题')}${button('quiz','全部练习',true)}</div></div>`);
}
function examStart(){
 tab='exam';report=null;
 if(state.active)return renderQ();
 view(heading()+`<div class="u-panel u-long"><h2>综合自测</h2><p>从各章随机抽取 20 道题，每题 5 分，限时 30 分钟。交卷前可以修改答案。限时从开始时计算，离开页面仍会计时。交卷后才显示解析，错题自动收入错题本。</p>
 ${button('start','开始模考',true)}<hr><h3>历次成绩</h3>${state.history.length?state.history.map((x,i)=>`<button class="u-log" data-act="report:${i}">${hint(new Date(x.end).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}))}<b>${x.score} 分</b>${icon('right',16)}</button>`).join(''):'<p>完成第一次模考后，可以在这里回看答案。</p>'}</div>`);
}
function start(){
 if(state.active)return;
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const first=books.map(b=>shuffle(qs.filter(q=>q.ch===b.id))[0]),ids=shuffle(first.concat(shuffle(qs.filter(q=>!first.includes(q))).slice(0,20-first.length))).map(q=>q.keyId);
 state.active={end:Date.now()+1800000,ids,responses:{},index:0};save();renderQ()
}
function tick(){
 if(!ready||!state.active)return;
 const t=Math.ceil((state.active.end-Date.now())/1000);
 if(t<=0&&kit.isLoggedIn())return finish();
 if($('#u-clock'))$('#u-clock').textContent='剩余 '+pad(Math.floor(t/60))+':'+pad(t%60);
}
function finish(){
 const a=state.active;if(!a)return;
 a.score=5*count(a.ids,k=>ok(item(k),a.responses[k]));a.end=Math.min(a.end,Date.now());
 for(const [k,v] of Object.entries(a.responses))state.answers[k]=v;
 state.history=[a,...state.history].slice(0,30);state.active=null;save();if(tab==='exam')result(0);
}
function result(i){
 report=state.history[i];
 view(heading(button('exam','返回模考'),`${report.score} / 100 分`)+`<div class="u-panel u-long">${report.ids.map((k,n)=>{
 const q=item(k),v=report.responses[k];return `<div class="u-fact"><h3>${n+1}. ${esc(q.stem)}</h3><p class="${ok(q,v)?'u-good':'u-bad'}">你的答案　${esc(answer(q,v))}</p><b>正确答案　${esc(answer(q,q.answer))}</b><p>${esc(q.explain)}</p>${link('single:'+k,'再练此题')}</div>`}).join('')}</div>`)
}


function act(a){
 const [kind,v]=a.split(':'),n=Number(v),last=section(state.last),q=pool[idx];
 switch(kind){
 case 'group':group=n;return dashboard(false);
 case 'dash':tab='dash';return dashboard();
 case 'book':return last?chapter(last.ch,last.keyId):chapter(ch);
 case 'chapter':return chapter(n);
 case 'section':return chapter(section(v).ch,v);
 case 'done':state.done[v]=!state.done[v];save();return chapter(ch,v);
 case 'examples':case 'example':step=0;return example(n||ch);
 case 'exid':{let e=exs.find(t=>t.keyId===v);step=0;return example(e.ch,e.i)}
 case 'learned':{let key=exs.filter(t=>t.ch===ch)[exIndex].keyId;state.examples[key]=!state.examples[key];save();return example(ch,exIndex,false)}
 case 'again':case 'step':case 'allsteps':step=kind==='again'?0:kind==='step'?step+1:99;return example(ch,exIndex,false);
 case 'tool':case 'lab':return lab(v);
 case 'atlas':return atlas(n||ch);
 case 'review':case 'stars':review=kind==='review'?'wrong':'stars';return reviewPage();
 case 'quiz':case 'practice':return practice(n||0);
 case 'filter':return practice(tab==='review'?0:qCh,v);
 case 'single':return practice(item(v).ch,'',v);
 case 'star':if(state.stars[q.keyId])delete state.stars[q.keyId];else state.stars[q.keyId]=true;save();return renderQ(false);
 case 'index':idx=n;retrying=qMode==='wrong';if(tab==='exam'){state.active.index=idx;save()}return renderQ();
 case 'pick':return record(n);
 case 'retry':retrying=true;return renderQ(false);
 case 'summary':return summary();
 case 'backpool':return renderQ();
 case 'exam':return examStart();
 case 'start':return start();
 case 'submit':if(confirm(`已回答 ${Object.keys(state.active.responses).length} / 20 题。确认交卷并查看成绩？`))finish();return;
 case 'report':return result(n);
 }
}
const search=$('#st-search'),input=$('#st-search input');
const records=[...books.map(b=>['章节',b.title,b.focus,'chapter:'+b.id]),...secs.map(s=>['第 '+s.ch+' 章',s.title,s.body+s.key,'section:'+s.keyId]),...exs.map(e=>['例题',e.title,e.question,'exid:'+e.keyId]),...qs.map(q=>[fmtQ(q),q.stem,(q.options||[]).join(' '),'single:'+q.keyId])];
function searchFor(){
 const kw=input.value.trim().toLowerCase();
 const hits=records.filter(([type,t,body])=>(type+t+body).toLowerCase().includes(kw));
 $('#st-results').innerHTML=hits.length?hits.map(([type,t,_,a])=>`<button data-act="${a}">${hint(type)}<span>${esc(t)}</span></button>`).join(''):'<p>没有匹配的内容，请换个关键词。</p>';
}
function showSearch(){if(!ready||!$('#rh-gate').hidden)return;input.value='';searchFor();search.showModal();input.focus()}
function download(){
 const a=document.createElement('a');a.download=title+'-复习存档.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
initNav();
$('#btn-theme-toggle').onclick=()=>{state.theme=state.theme==='dark'?'light':'dark';save()};
$('#btn-open-search').onclick=showSearch;
const archive=$('#u-archive'), archiveMsg=$('#u-archive-message'),file=$('#u-file');
if(!archive)$('#btn-backup-open').onclick=download;
else {
$('#btn-backup-open').onclick=()=>{archiveMsg.textContent='';archive.showModal()};
$('#u-archive-close').onclick=()=>archive.close();
$('#u-export').onclick=download;
$('#u-import').onclick=()=>file.click();
file.onchange=async()=>{
 const f=file.files[0];file.value='';if(!f)return;
 try{
  if(state.active){archiveMsg.textContent='请先完成正在进行的模考。';return}
  if(f.size>524288)throw Error('size');
  const input=JSON.parse(await f.text());
  if(input.course!==id){archiveMsg.textContent='请选择「'+title+'」导出的存档。';return}
  if(!input.answers||!input.done||!Array.isArray(input.history))throw Error('invalid');
  const data=init();
  const filter=(obj,keys,valid)=>Object.fromEntries(Object.entries(obj||{}).filter(([k,v])=>keys.includes(k)&&valid(k,v)));
  const bool=(_,v)=>typeof v==='boolean';
  const qkeys=qs.map(x=>x.keyId);
  const valid=(k,v)=>Number.isFinite(v)&&(!item(k).options||Number.isInteger(v)&&v>=0&&v<item(k).options.length);
  data.last=section(input.last)?.keyId||'';
  data.theme=input.theme==='dark'?'dark':'light';
  data.done=filter(input.done,secs.map(x=>x.keyId),bool);
  data.examples=filter(input.examples,exs.map(x=>x.keyId),bool);
  data.stars=filter(input.stars,qkeys,(_,v)=>v===true);
  data.answers=filter(input.answers,qkeys,valid);
  if(!isOR)data.entries=filter(input.entries,entries.map((_,i)=>String(i)),bool);
  data.history=input.history.slice(0,30).filter(h=>h&&Number.isFinite(h.end)&&Array.isArray(h.ids)&&h.ids.length===20&&new Set(h.ids).size===20&&h.ids.every(k=>qkeys.includes(k))).map(h=>{
    const responses=filter(h.responses,h.ids,valid);
    return {ids:h.ids,end:h.end,responses,score:5*count(h.ids,k=>ok(item(k),responses[k]))};
  });
  if(!confirm('恢复「'+title+'」的 '+Object.keys(data.answers).length+' 道练习和 '+data.history.length+' 次模考记录？将覆盖当前科目进度，并同步到其他设备。'))return;
  state=data;ch=section(data.last)?.ch||1;tab='dash';group=0;archive.close();save();dashboard();
 }catch{archiveMsg.textContent='文件无效，请使用本课程导出的 JSON 存档。'}
};
}
input.oninput=searchFor;$('#st-search header button').innerHTML=icon('close');$('#st-search header button').onclick=()=>search.close();
search.onclick=e=>{if(e.target===search)search.close()};
document.addEventListener('click',e=>{
 if(!ready)return;
 const b=e.target.closest('[data-act],[data-tab]');
 if(!b||b.disabled||!b.closest('#study-body,#sidebar-nav,#mobile-nav,#st-results'))return;
 if(search.open)search.close();
 act(b.dataset.act||b.dataset.tab);
});
root.addEventListener('change',e=>{if(e.target.dataset.pick)act(e.target.dataset.pick+':'+e.target.value)});
document.addEventListener('keydown',e=>{
 if(!ready||archive?.open||!$('#rh-gate').hidden||document.querySelector('.rh-modal-backdrop:not([hidden])'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch();return}
 if(search.open||e.target.closest('input,textarea,select')||!$('.u-stem'))return;
 const key='abcd'.indexOf(e.key.toLowerCase());
 if(key>=0&&!e.ctrlKey&&!e.metaKey)$(`[data-act="pick:${key}"]`)?.click();
 if(e.key==='ArrowRight')$(`[data-act="index:${idx+1}"]`)?.click();
 if(e.key==='ArrowLeft')$(`[data-act="index:${idx-1}"]`)?.click();
});
setInterval(tick,1000);
kit.start(data=>{
 state=Object.assign(init(),data||{});ready=true;group=0;tool='lp';ch=section(state.last)?.ch||1;
 tick();tab='dash';dashboard()
});

})();
