(()=>{
const endpoint='https://cnurrsuoqtjmbwfwmoso.supabase.co/rest/v1/rpc/jixie_rpc',key='sb_publishable_T8DJ3rVapdjpXE0D67Q_8w_ZV4Kb9Hs'
const id=x=>document.getElementById(x), form=id('auth'), fields=form.elements, session='jx.session.v1'
async function call(op,arg){
 const r=await fetch(endpoint,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({op,arg}),signal:globalThis.AbortSignal?.timeout?.(12000)})
 if(!r.ok)throw Error('network')
 return r.json()
}
window.reviewLogin=start=>{
 const account=id('account'), msg=id('notice'), submit=form.querySelector('[type=submit]')
 let signup=false,user,busy=false,pending=null,last='',draft,conflict=false,timer
 id('switchMode').onclick=()=>{
   signup=!signup
   id('authTitle').textContent=signup?'创建复习账号':'登录复习站'
   id('repeat').hidden=!signup
   fields.again.required=signup
   fields.pin.autocomplete=signup?'new-password':'current-password'
   submit.textContent=signup?'注册并开始':'登录并继续'
   id('switchMode').textContent=signup?'已有账号？登录':'首次使用？注册账号'
   msg.textContent=''
 }
 function status(label){account.textContent=label;account.title=user.name+' · '+label+' · 点击管理账号'}
 async function flush(){
   clearTimeout(timer)
   if(busy||!pending||conflict)return
   busy=true
   const snapshot=pending
   try{
     const result=await call('save',{token:user.token,rev:user.rev,data:JSON.parse(snapshot)})
     if(result.expired){localStorage.removeItem(session);location.reload();return}
     if(result.conflict){conflict=true;status('同步冲突');alert('其他设备更新了进度。本页修改已暂停上传，点击顶部“同步冲突”选择版本。');return}
     if(result.error)throw Error(result.error)
     user.rev=result.rev;last=snapshot
     if(snapshot===pending){pending=null;localStorage.removeItem(draft);status(user.name)}
     else {cache();timer=setTimeout(flush,150)}
   }catch{status('待同步');timer=setTimeout(flush,8000)}
   finally{busy=false}
 }
 function cache(){try{localStorage.setItem(draft,JSON.stringify({rev:user.rev,data:JSON.parse(pending)}))}catch{status('待同步')}}
 window.reviewSave=data=>{
    const s=JSON.stringify(data)
    if(!pending&&last===s)return
    pending=s;cache();if(!conflict)status('同步中');clearTimeout(timer);timer=setTimeout(flush,350)
 }
 window.addEventListener('online',flush)
 window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=true}})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
 account.onclick=async()=>{
    if(conflict){
      if(confirm('保留云端版本并放弃本页未同步修改？取消可继续选择。')){localStorage.removeItem(draft);pending=null;location.reload()}
      else if(confirm('确定用本页完整进度覆盖云端版本？')){
       try{const r=await call('resume',{token:user.token});if(r.error)throw Error();user.rev=r.rev;conflict=false;await flush()}catch{alert('暂时无法连接，请稍后重试')}
      }
      return
    }
    if(pending){await flush();if(pending)return alert('还有进度未同步，请稍后再试。')}
    if(!confirm('当前账号：'+user.name+'，进度已同步。退出登录？'))return
    try{await call('logout',{token:user.token});localStorage.removeItem(session);location.reload()}catch{alert('退出失败，请联网后重试')}
 }
 async function enter(op,arg){
   submit.disabled=id('switchMode').disabled=true;msg.textContent='正在连接…'
   try{
    const r=await call(op,arg)
    if(r.error){if(r.expired)localStorage.removeItem(session);msg.textContent=r.error;return}
    user=r;localStorage.setItem(session,r.token);form.reset()
    draft='jx.draft.'+r.uid
    let data=r.data
    last=JSON.stringify(data)
    const old=localStorage.getItem('mmtb_review_site_v2'), saved=JSON.parse(localStorage.getItem(draft)||'null')
    if(saved){
      if(saved.rev===r.rev||confirm('云端有新版本。用本机未同步的进度覆盖它吗？取消将使用云端版本。'))data=saved.data
      else localStorage.removeItem(draft)
    }else if(!data&&old&&!localStorage.getItem('jx.migrated')&&confirm('发现此浏览器的旧复习记录。确认属于你并导入 '+r.name+' 吗？')){
       data=JSON.parse(old);localStorage.setItem('jx.migrated',r.uid)
    }
    status(r.name);id('gate').hidden=true;start(data)
   }catch(e){if(user)throw e;msg.textContent='连接失败，请检查网络及浏览器存储权限后重试。'}
   finally{submit.disabled=id('switchMode').disabled=false}
 }
 form.onsubmit=e=>{
   e.preventDefault()
   if(submit.disabled)return
   if(signup&&fields.pin.value!==fields.again.value){msg.textContent='两次 PIN 不一致';return}
   enter(signup?'register':'login',{name:fields.nickname.value.trim(),pin:fields.pin.value})
 }
 const token=localStorage.getItem(session)
 if(token)enter('resume',{token})
}
})()


