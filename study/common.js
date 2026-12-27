
/* Shared study navigation and course illustrations */
(() => {
'use strict';
const $=s=>document.querySelector(s), id=document.body.dataset.course;
const courses=[
 ['or','管理运筹学','运筹学','jixie/or','线性规划、网络分析与决策模型','教材第二版'],
 ['accounting','会计学原理','会计学','jixie/accounting','从借贷记账到财务报表','基础会计通用版'],
 ['jixie','机械制造技术基础','机械制造','jixie','切削原理、工艺分析与三维演示','卢秉恒第 4 版'],
 ['industrial_engineering','基础工业工程','工业工程','industrial-engineering-review','工作研究、流程分析与作业测定','章节测试与讨论题'],
 ['marxism','马克思主义基本原理','马原','mayuan','原理辨析、课后思考与材料分析','教材 2023 年版']
];
const course=courses.find(x=>x[0]===id), title=course[1], root=document.body.dataset.root;
const paths={
 dash:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 book:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14',
 quiz:'M12 4H4v16h16v-9M16 3l4 4M9 14l-1 3 4-1 10-11-4-4z',
 examples:'M4 4h5M4 9h8M4 14h5M4 19h8M15 5l2 2 4-5M15 16l2 2 4-5',
 lab:'M9 3h6M10 3v7L3 20q0 1 2 1h14q2 0 2-1l-7-10V3M7 14h10',
 exam:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
 review:'M12 2l3 6.5 7 1-5 5 1 7-6-3.4L6 21.5l1-7-5-5 7-1z',
 atlas:'M5 6h14M4 3h16v18H4zM8 10h8m-8 4h8m-8 4h4',
 arrow:'M5 12h14m-6-6 6 6-6 6',right:'M9 6l6 6-6 6',down:'M6 9l6 6 6-6',
 search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6', moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
 sun:'M12 7a5 5 0 1 0 .01 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 check:'M4 12l5 5L20 6',close:'M6 6l12 12M6 18 18 6',
 user:'M12 3a4 4 0 1 0 .01 0M4 21v-2c0-8 16-8 16 0v2',
 date:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
 save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 chart:'M4 20v-7h4v7zM10 20V8h4v12zM16 20V3h4v17z',
 stack:'M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 refresh:'M3 5v6h6M3 11a9 9 0 1 1 2 7',plus:'M12 5v14M5 12h14',
 calc:'M4 2h16v20H4zM7 6h10M8 11h.1m3.9 0h.1m3.9 0h.1M8 15h.1m3.9 0h.1m3.9 0h.1M8 18h.1m3.9 0h.1m3.9 0h.1',
};
const icon=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.book}"/></svg>`;
const logo=`<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true"><path fill="#2457e8" d="M2 6l14 5v21L2 27zM34 6l-14 5v21l14-5z"/><path fill="#7faeff" d="M7 1l11 4 11-4v4L18 9 7 5z"/><path fill="#72ddfb" d="M20 11l14-5v5l-14 5z"/></svg>`;
function drawing(){
 // An axonometric grid, with individual layers projected at a 1:2 slope.
 const g=(a,b)=>`<linearGradient id="${a}" x2="1" y2=".6">${b.map((c,i)=>`<stop offset="${i/(b.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
 const path=(d,fill,stroke='none',w=1,extra='')=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" ${extra}/>`;
 const ellipse=(x,y,a,b,f,c='none',w=1)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
 const fo='url(#face)',side='url(#side)',ice='url(#ice)',white='#fff',blue='#2359e6';
 const uid='st'+(++drawing.count)+'-';let art=`<defs>${g('face',['#7fc0ff','#326cef','#1948d9'])}${g('side',['#1845b9','#5a9bfe','#1945c1'])}${g('ice',['#ffffff','#cae3ff','#8cbbff'])}${g('slab',['#fafdff','#e7f5ff','#b9d8ff'])}${g('gold',['#ffe793','#ffa325'])}<filter id="shade" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="8"/></filter></defs>`;
 const box=(x,y,a,b,h,f=fo,l=side,r='#1338a0')=>`<g transform="translate(${x} ${y})">
 ${path(`M0 0l${a} ${a/2}v${h}l${-a} ${-a/2}Z`,l)}
 ${path(`M${a} ${a/2}l${b} ${-b/2}v${h}l${-b} ${b/2}Z`,r)}
 ${path(`M0 0l${a} ${a/2} ${b} ${-b/2} ${-a} ${-a/2}Z`,f,'#ffffffae',1.15)}</g>`;
 const disk=(x,y,r,h,f=fo,s=side)=>`<g transform="translate(${x} ${y})">${path(`M-${r} 0v${h}a${r} ${r/2} 0 0 0 ${2*r} 0v-${h}Z`,s)}${ellipse(0,0,r,r/2,f,'#ffffffdf',1.45)}</g>`;
 const pts=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 art+=`<g opacity=".27">${pts(23,i=>path(`M${i*27-206} 236l474 -237M${i*27-204} 0l472 236`,'none','#7daaff',.72))}</g>`;
 art+=`<g filter="url(#shade)" opacity=".3">${path('M51 143l168 87 177-87-166-84z','#1e5bcb')}</g>`;
 art+=box(44,132,172,183,10,'url(#slab)','#a2caff','#689bf1');
 art+=`<g opacity=".52">${pts(9,i=>path(`M${44+i*17.2} ${132+i*8.6}l183 -91.5M${44+i*18.3} ${132-i*9.15}l172 86`,'none','#91baff',.75))}</g>`;
 if(id==='or'){
  const nodes=[[92,134],[157,96],[177,170],[225,131],[234,64],[302,104],[272,160],[352,132]];
  for(const [a,b,on] of [[0,2],[1,3],[1,4],[2,3],[2,6],[3,5],[4,5],[5,7],[4,7],[0,1,1],[1,5,1],[5,6,1],[6,7,1]]){
   const [x,y]=nodes[a],[u,v]=nodes[b];
   art+=path(`M${x} ${y}L${u} ${v}`,'none',on?'#2157e6':'#80a8df',on?4.5:2,on?'':'stroke-dasharray="5 4"');
  }
  nodes.forEach(([x,y],i)=>{
   let hot=[0,1,5,6,7].includes(i), end=i===7,h=hot?19:12;
   art+=ellipse(x+3,y+5,22,10,'#396ab630')+disk(x,y-h,hot?19:15,h,end?'url(#gold)':hot?fo:white,end?'#e89319':hot?side:'#8cb9fa')+ellipse(x,y-h,hot?7:5,hot?3.8:2.7,hot?white:'#6193f4');
  });
  for(let [x,y,l] of [[92,134,'S'],[352,132,'T']]){
   art+=path(`M${x} ${y-26}v-35`,'none','#487ae9',1.8)+path(`M${x} ${y-61}l32 -7v24l-32 7Z`,l==='S'?blue:'#ed9318')+`<text x="${x+16}" y="${y-48}" font-family="Arial" font-weight="bold" text-anchor="middle" fill="white" font-size="15">${l}</text>`;
  }
 }else if(id==='accounting'){
  for(let i=0;i<3;i++)art+=box(91+i*47,110-i*36,36,40,26+36*i,i===0?ice:fo,i===0?'#91bbff':side,i===0?'#6496ef':'#1839ae');
  for(const [x,y,n] of [[235,173,4],[292,148,7],[316,166,2]])for(let i=0;i<n;i++)art+=disk(x,y-i*8,27,8,'url(#gold)','#eb961d');
  art+=path('M97 77l56 -3 57 -56m-23 3 23-3 -1 23','none','#3a7bfd',5);
 }else if(id==='jixie'){
  const gear=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r} ${r*.58})">
  ${pts(17,i=>`<g transform="translate(0 ${16-i})">${path('M'+pts(48,j=>`${Math.cos(j*Math.PI/24)*([0,1].includes(j%4)?80:65)},${Math.sin(j*Math.PI/24)*([0,1].includes(j%4)?80:65)} `)+'Z',i===16?fo:side,i===16?white:'none',2)}</g>`)}
  ${ellipse(0,0,53,53,side,'#9fceff',2)}${ellipse(0,4,48,48,fo)}${disk(0,-7,34,12,ice,side)}${ellipse(0,-7,21,13,'#113786')}</g>`;
  art+=gear(258,86,.88)+gear(160,128,1.04)+gear(287,149,.52);
 }else if(id==='industrial_engineering'){
  art+=box(82,129,106,143,12);
  for(let i=0;i<9;i++)art+=box(86+i*15,126-i*7.5,100,9,4,ice,'#89b7ef','#6990d4');
  for(let i=2;i>=0;i--)art+=box(118+i*49,99-i*24.5,47,42,38,i===1?'url(#gold)':ice,i===1?'#f5b13d':'#a9cdff',i===1?'#e38e18':'#6493dc');
 }else{
  art+='<g transform="translate(18 27) scale(.92)">';for(let i=0;i<3;i++){let x=90+i%2*16,y=138-i*32;art+=box(x,y,117,134,7)+box(x+3,y-21,112,127,21,white,'#deeaff','#aacdff')+box(x,y-25,117,134,6);art+=path(`M${x+18} ${y-14}l56 28`,'none',white,5)}
  art+=path('M248 63l-73 36v45l12-4 12 13v-43l73-36Z','#ffb238')+'</g>';
 }
 art+=pts(7,i=>{let x=[57,362,122,384,263,46,316][i],y=[85,49,192,167,22,164,193][i];return path(`M${x-4} ${y}h8m-4-4v8`,'none','#77a4ec',1.6)});
 return ('<svg class="st-art" viewBox="0 0 440 240" aria-hidden="true">'+art+'</svg>').replaceAll('url(#','url(#'+uid).replaceAll(' id="',' id="'+uid);
}
drawing.count=0;
const href=t=>root+t[3]+(location.protocol==='file:'?'/index.html':'/');
const nav=()=>`<div class="st-mark">${logo}<strong>复习工坊</strong></div><nav class="st-course" aria-label="切换复习科目">${courses.map(t=>`<a href="${href(t)}" ${t===course?'aria-current="page"':''}>${t[1]}</a>`).join('')}</nav>
<button type="button" class="st-switch" aria-expanded="false" aria-label="切换科目，当前${title}"><span>${title}</span>${icon('down',16)}</button>`;
function header(login=false){
 const bar=document.createElement('div');
 bar.className='st-global'+(login?' st-authbar':'');
 bar.innerHTML=nav()+(login?'':'<div class="st-actions"></div>');
 bar.querySelector('.st-switch').onclick=e=>{
  const b=e.currentTarget;
  b.setAttribute('aria-expanded',String(bar.classList.toggle('st-open')));
 };
 const close=()=>{bar.classList.remove('st-open');bar.querySelector('.st-switch').setAttribute('aria-expanded','false')};
 document.addEventListener('click',e=>{if(!bar.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 bar.querySelectorAll('a').forEach(a=>a.onclick=async e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  close();e.preventDefault();
  if(a.hasAttribute('aria-current')){if(!login)$('#sidebar-nav [data-tab=dash]').click();return}
  if(!login&&window.legacyExamInProgress?.()&&!confirm('当前模考还未交卷。切换科目将丢失本次模考的临时答案，确认离开？'))return;
  const kit=window.ReviewAccountKit?.getInstance();
  if(kit?.getPendingState()){
   await kit.flush();
   for(let i=0;kit.getPendingState()&&!kit.isConflict()&&i<45;i++)await new Promise(ok=>setTimeout(ok,90));
   if(kit.getPendingState()){kit.openAccountModal(kit.isConflict()?'conflict':'sites');return}
  }
  location.href=a.href;
 });
 return bar;
}
function hero(text,buttons){
 return `<div class="st-hero"><div class="st-copy"><h1>${title}</h1><p>${text}</p><div class="st-cta">${buttons}</div></div>${drawing()}</div>`;
}
function install(){
 const bar=header(), actions=bar.querySelector('.st-actions');
 document.body.prepend(bar);
 const search=$('#btn-open-search'),theme=$('#btn-theme-toggle'),acc=$('#account'),date=$('#btn-exam-date');
 search.innerHTML=icon('search',19)+'<span>搜索</span><kbd>Ctrl K</kbd>';
 theme.insertAdjacentHTML('afterbegin',icon('moon',19)+icon('sun',19));
 actions.append(search,theme,acc);
 acc.setAttribute('aria-label','账号与同步');
 if(date){date.insertAdjacentHTML('afterbegin',icon('date',16));$('.sb-footer').prepend(date)}
 const mobile=$('#mobile-nav');
 const opts=document.createElement('button');opts.className='m-nav-tab st-more';opts.textContent='存档';opts.onclick=()=>$('#btn-backup-open').click();
 mobile.append(opts);
 if(date){let md=opts.cloneNode();md.textContent='考试日期';md.onclick=()=>date.click();mobile.append(md)}
 const side=$('.sb-brand');
 if(side)side.innerHTML=`<b>${title}</b><span>${course[5]}</span>`;
 const old=$('#view-dash');
 if(old){
  const [one,two]=({jixie:[['quiz','客观题练习'],['lab3d','3D 互动演示']],marxism:[['tb','课后思考题'],['quiz','客观题练习']],industrial_engineering:[['quiz','选择题练习'],['lab','绘图与计算']]})[id];
  old.insertAdjacentHTML('afterbegin',hero(course[4],[one,two].map(([tab,t],i)=>`<button class="st-btn ${i?'':'st-solid'}" data-st-tab="${tab}">${t}${i?'':icon('arrow')}</button>`).join('')));
  for(const b of old.querySelectorAll('[data-st-tab]'))b.onclick=()=>$('#sidebar-nav [data-tab="'+b.dataset.stTab+'"]').click();
  const fs=$('#btn-cd-fs');
  if(fs){let mini=document.createElement('button');mini.className='m-nav-tab';mini.textContent='全屏倒计时';mini.onclick=()=>fs.click();mobile.append(mini);$('.sb-footer').append(fs)}
 }
 const gate=$('#rh-gate'),form=$('#rh-auth-form');
 if(gate&&form){
  const wrap=document.createElement('div');wrap.className='st-welcome';
  wrap.innerHTML=`<div class="st-cover"><div><h1>${title}</h1><p>${course[4]}</p></div>${drawing()}</div>`;
  const lead=$('#rh-auth-lead');
  const brief=()=>{const text=$('#rh-mode-seg')?.dataset.mode==='signup'?'设置用户名和 6 位数字 PIN':'五科共用账号，学习进度分开保存';if(lead&&lead.textContent!==text)lead.textContent=text};
  if(lead){brief();new MutationObserver(brief).observe(lead,{childList:true})}
  wrap.append(form);gate.prepend(header(true));gate.append(wrap);
  const lock=()=>{$('.app-shell').inert=!gate.hidden;bar.inert=!gate.hidden;document.documentElement.classList.toggle('st-lock',!gate.hidden)};
  new MutationObserver(lock).observe(gate,{attributes:true,attributeFilter:['hidden']});lock();
 }
 const reveal=()=>{const active=mobile.querySelector('.active');if(active&&mobile.clientWidth)mobile.scrollLeft=Math.max(0,active.offsetLeft-mobile.clientWidth/2+active.offsetWidth/2)};
 new MutationObserver(reveal).observe(mobile,{subtree:true,attributeFilter:['class']});reveal();
}
window.Study={icon,title,id,hero,course};
document.addEventListener('DOMContentLoaded',()=>queueMicrotask(install));
})();

