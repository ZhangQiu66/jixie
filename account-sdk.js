/*!
 * ReviewAccountKit v1.0.0 — 通用多网站统一账户与云同步模块
 * Zero-dependency · Multi-site data isolation · Cross-site SSO (same origin)
 * Backend: Supabase public.hub_rpc(site_id, op, arg)
 * Security: Uses publishable key ONLY (never service_role / admin credentials).
 */
(function (global) {
  'use strict';

  const DEFAULT_ENDPOINT = 'https://cnurrsuoqtjmbwfwmoso.supabase.co/rest/v1/rpc/hub_rpc';
  const DEFAULT_PUBLISHABLE_KEY = 'sb_publishable_T8DJ3rVapdjpXE0D67Q_8w_ZV4Kb9Hs';
  const SHARED_SESSION_KEY = 'rh.session.v1';
  const LEGACY_JIXIE_SESSION_KEY = 'jx.session.v1';

  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function fmtBeijing(iso) {
    if (!iso) return '尚未记录';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(d);
    } catch {
      return String(iso);
    }
  }

  function safeParse(str, fallback = null) {
    if (!str) return fallback;
    try { return JSON.parse(str); } catch { return fallback; }
  }

  function readSharedSession(legacySessionKey) {
    const raw = safeParse(localStorage.getItem(SHARED_SESSION_KEY), null);
    if (raw && typeof raw.token === 'string' && raw.token.length >= 32) {
      if (raw.expires_at && new Date(raw.expires_at).getTime() <= Date.now()) {
        clearSharedSession(legacySessionKey);
        return null;
      }
      return raw;
    }
    // Automatic one-time migration from legacy jixie bare-string token
    const keysToTry = [];
    if (legacySessionKey) keysToTry.push(legacySessionKey);
    if (legacySessionKey !== LEGACY_JIXIE_SESSION_KEY) keysToTry.push(LEGACY_JIXIE_SESSION_KEY);
    for (const k of keysToTry) {
      const leg = localStorage.getItem(k);
      if (leg && typeof leg === 'string' && leg.length >= 32 && leg[0] !== '{') {
        const migrated = { token: leg.trim(), migratedFrom: k };
        try { localStorage.setItem(SHARED_SESSION_KEY, JSON.stringify(migrated)); } catch {}
        return migrated;
      }
    }
    return null;
  }

  function writeSharedSession(user, legacySessionKey) {
    const payload = {
      token: user.token,
      uid: user.uid,
      name: user.name,
      display_name: user.display_name || user.name,
      expires_at: user.expires_at || null,
      updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(SHARED_SESSION_KEY, JSON.stringify(payload)); } catch {}
    if (legacySessionKey) {
      try { localStorage.setItem(legacySessionKey, user.token); } catch {}
    }
  }

  function clearSharedSession(legacySessionKey) {
    try { localStorage.removeItem(SHARED_SESSION_KEY); } catch {}
    try { localStorage.removeItem(LEGACY_JIXIE_SESSION_KEY); } catch {}
    if (legacySessionKey && legacySessionKey !== LEGACY_JIXIE_SESSION_KEY) {
      try { localStorage.removeItem(legacySessionKey); } catch {}
    }
  }

  function uaHint() {
    try {
      const ua = navigator.userAgent || '';
      const os = /Windows/i.test(ua) ? 'Windows' : /Mac OS X/i.test(ua) ? 'macOS'
        : /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS'
        : /Linux/i.test(ua) ? 'Linux' : 'Unknown';
      const br = /Edg\//i.test(ua) ? 'Edge' : /Chrome\//i.test(ua) ? 'Chrome'
        : /Firefox\//i.test(ua) ? 'Firefox' : /Safari\//i.test(ua) ? 'Safari' : 'Browser';
      return `${os} · ${br}`.slice(0, 120);
    } catch {
      return '';
    }
  }

  function createKit() {
    let instance = null;

    function init(userConfig) {
      const cfg = Object.assign({
        siteId: '',
        siteName: '复习站',
        siteSubtitle: '统一复习账号系统',
        endpoint: DEFAULT_ENDPOINT,
        publishableKey: DEFAULT_PUBLISHABLE_KEY,
        legacyStorageKey: null,
        legacySessionKey: LEGACY_JIXIE_SESSION_KEY,
        legacyMigrationKey: null,
        legacyDraftPrefix: null,
        legacyCompat: true,
        allowGuestMode: false,
        autoMountUI: true,
        buttonSelector: '#account',
        gateSelector: '#gate',
        syncDebounceMs: 400,
        retryDelayMs: 8000,
        requestTimeoutMs: 12000,
        loadProgress: null,
        saveProgress: null,
        getProgress: null,
        getStats: null,
        onStatusChange: null,
        onLogout: null,
        onGuest: null
      }, userConfig || {});

      if (!cfg.siteId || !/^[a-z][a-z0-9_]{1,40}$/.test(cfg.siteId)) {
        throw new Error('ReviewAccountKit: siteId 必须是小写字母开头的字母/数字/下划线 (2-41位)');
      }

      const draftKeyFor = uid => `rh.draft.${cfg.siteId}.${uid}`;
      const cacheKeyFor = uid => `rh.cache.${cfg.siteId}.${uid}`;
      const migratedKey = `rh.migrated.${cfg.siteId}`;
      const legacyDraftKeyFor = uid => cfg.legacyDraftPrefix ? `${cfg.legacyDraftPrefix}${uid}` : null;

      let user = null;           // { uid, name, display_name, token, rev, expires_at }
      let busy = false;
      let pending = null;        // JSON string of unsynced progress
      let pendingStats = null;   // compact stats object
      let lastSynced = '';       // JSON string of last synced progress
      let lastSyncedAt = null;
      let conflict = false;
      let serverRevHint = null;
      let timer = null;
      let guestMode = false;
      let startCb = null;
      let modalEl = null;
      let gateEl = null;
      let accountBtn = null;
      let signup = false;

      async function rpc(op, arg) {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const tid = ctrl ? setTimeout(() => ctrl.abort(), cfg.requestTimeoutMs) : null;
        try {
          // NOTE: Intentionally send apikey ONLY (no Authorization Bearer JWT) so student RPC
          // always executes as anon and never collides with a Supabase Auth admin session.
          const resp = await fetch(cfg.endpoint, {
            method: 'POST',
            headers: {
              apikey: cfg.publishableKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              site_id: cfg.siteId,
              op,
              arg: arg || {}
            }),
            signal: ctrl ? ctrl.signal : undefined
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          return await resp.json();
        } finally {
          if (tid) clearTimeout(tid);
        }
      }

      function emitStatus(label, stateKind) {
        if (accountBtn) {
          accountBtn.textContent = label;
          accountBtn.dataset.syncState = stateKind || 'idle';
          if (user) {
            accountBtn.title = `${user.display_name || user.name} · ${cfg.siteName} · ${label} · 点击管理账号`;
          } else if (guestMode) {
            accountBtn.title = '当前为本地游客模式 · 点击登录云端同步';
          }
        }
        if (typeof cfg.onStatusChange === 'function') {
          try { cfg.onStatusChange({ label, state: stateKind, user, conflict, guestMode, pending: !!pending }); } catch {}
        }
      }

      function writeDraft() {
        if (!user || !pending) return;
        const obj = {
          rev: user.rev,
          data: safeParse(pending, {}),
          stats: pendingStats || null,
          updatedAt: new Date().toISOString()
        };
        try { localStorage.setItem(draftKeyFor(user.uid), JSON.stringify(obj)); } catch {
          emitStatus('待同步', 'warn');
        }
      }

      function clearDraft() {
        if (!user) return;
        try { localStorage.removeItem(draftKeyFor(user.uid)); } catch {}
        const legD = legacyDraftKeyFor(user.uid);
        if (legD) { try { localStorage.removeItem(legD); } catch {} }
      }

      function writeCache(dataObj, rev) {
        if (!user) return;
        try {
          localStorage.setItem(cacheKeyFor(user.uid), JSON.stringify({
            rev,
            data: dataObj,
            cachedAt: new Date().toISOString()
          }));
        } catch {}
      }

      function computeStats(dataObj) {
        if (typeof cfg.getStats !== 'function') return undefined;
        try { return cfg.getStats(dataObj); } catch { return undefined; }
      }

      async function flush() {
        clearTimeout(timer);
        if (guestMode || !user || busy || !pending || conflict) return;
        busy = true;
        const snapshot = pending;
        const statsSnap = pendingStats;
        try {
          const parsedData = JSON.parse(snapshot);
          const payload = { token: user.token, rev: user.rev, data: parsedData };
          if (statsSnap && typeof statsSnap === 'object') payload.stats = statsSnap;
          const res = await rpc('save', payload);
          if (res.expired) {
            clearSharedSession(cfg.legacySessionKey);
            user = null;
            emitStatus('已过期', 'error');
            showAuthModalOrReload('登录已过期，请重新登录');
            return;
          }
          if (res.conflict) {
            conflict = true;
            serverRevHint = res.rev ?? null;
            emitStatus('同步冲突', 'conflict');
            openAccountModal('conflict');
            return;
          }
          if (res.error) throw new Error(res.error);
          user.rev = res.rev;
          lastSynced = snapshot;
          lastSyncedAt = res.updated_at || new Date().toISOString();
          writeCache(parsedData, user.rev);
          if (snapshot === pending) {
            pending = null;
            pendingStats = null;
            clearDraft();
            emitStatus(user.display_name || user.name, 'synced');
          } else {
            writeDraft();
            timer = setTimeout(flush, 150);
          }
        } catch {
          emitStatus('待同步', 'warn');
          timer = setTimeout(flush, cfg.retryDelayMs);
        } finally {
          busy = false;
        }
      }

      function save(dataObj) {
        if (guestMode) {
          if (typeof cfg.saveProgress === 'function') cfg.saveProgress(dataObj, { guest: true, siteId: cfg.siteId });
          else if (cfg.legacyStorageKey) {
            try { localStorage.setItem(cfg.legacyStorageKey, JSON.stringify(dataObj)); } catch {}
          }
          return;
        }
        if (!user) return;
        const serialized = JSON.stringify(dataObj);
        if (!pending && lastSynced === serialized) return;
        pending = serialized;
        pendingStats = computeStats(dataObj);
        writeDraft();
        if (!conflict) emitStatus('同步中', 'syncing');
        clearTimeout(timer);
        timer = setTimeout(flush, cfg.syncDebounceMs);
      }

      function showAuthModalOrReload(noticeMsg) {
        if (gateEl) {
          gateEl.hidden = false;
          const n = gateEl.querySelector('#rh-notice, #notice');
          if (n) n.textContent = noticeMsg || '';
        } else {
          location.reload();
        }
      }

      function applyLoadedData(data) {
        if (typeof cfg.loadProgress === 'function') {
          try { cfg.loadProgress(data, { user, siteId: cfg.siteId, guest: false }); } catch {}
        }
        if (typeof startCb === 'function') {
          startCb(data, { user, siteId: cfg.siteId, guest: false });
        }
      }

      function resolveInitialData(serverRes) {
        let data = serverRes.data;
        const uid = serverRes.uid;
        let savedDraft = safeParse(localStorage.getItem(draftKeyFor(uid)), null);
        if (!savedDraft && cfg.legacyDraftPrefix) {
          savedDraft = safeParse(localStorage.getItem(legacyDraftKeyFor(uid)), null);
        }
        const legacyRaw = cfg.legacyStorageKey ? localStorage.getItem(cfg.legacyStorageKey) : null;
        const alreadyMigrated = localStorage.getItem(migratedKey)
          || (cfg.legacyMigrationKey ? localStorage.getItem(cfg.legacyMigrationKey) : null);

        lastSynced = JSON.stringify(data);
        if (data !== null) writeCache(data, serverRes.rev);

        if (savedDraft && savedDraft.data && typeof savedDraft.data === 'object') {
          if (savedDraft.rev === serverRes.rev) {
            data = savedDraft.data;
            pending = JSON.stringify(data);
            pendingStats = savedDraft.stats || computeStats(data);
            setTimeout(flush, 300);
          } else {
            return new Promise(resolve => {
              openChoiceDialog({
                title: '检测到未同步的本机进度',
                body: `云端当前版本为 r${serverRes.rev}，但本机存有基于 r${savedDraft.rev} 的未同步修改。请选择要保留的版本：`,
                primaryLabel: '使用本机修改覆盖云端',
                secondaryLabel: '使用云端最新版本',
                onPrimary: () => {
                  data = savedDraft.data;
                  pending = JSON.stringify(data);
                  pendingStats = savedDraft.stats || computeStats(data);
                  setTimeout(flush, 200);
                  resolve(data);
                },
                onSecondary: () => {
                  clearDraft();
                  resolve(serverRes.data);
                }
              });
            });
          }
        } else if (!data && legacyRaw && !alreadyMigrated && cfg.autoMigrate !== false) {
          const parsedLegacy = safeParse(legacyRaw, null);
          if (parsedLegacy && typeof parsedLegacy === 'object' && Object.keys(parsedLegacy).length > 0) {
            return new Promise(resolve => {
              openChoiceDialog({
                title: `导入本机旧进度到「${cfg.siteName}」？`,
                body: `发现当前浏览器存在「${cfg.siteName}」的本地学习记录。确认属于账号「${serverRes.display_name || serverRes.name}」并同步到云端吗？`,
                primaryLabel: '确认导入并同步',
                secondaryLabel: '暂不导入（从空白开始）',
                onPrimary: () => {
                  try { localStorage.setItem(migratedKey, uid); } catch {}
                  if (cfg.legacyMigrationKey) {
                    try { localStorage.setItem(cfg.legacyMigrationKey, uid); } catch {}
                  }
                  pending = JSON.stringify(parsedLegacy);
                  pendingStats = computeStats(parsedLegacy);
                  setTimeout(flush, 200);
                  resolve(parsedLegacy);
                },
                onSecondary: () => {
                  try { localStorage.setItem(migratedKey, 'skip:' + uid); } catch {}
                  resolve(null);
                }
              });
            });
          }
        }
        return Promise.resolve(data);
      }

      function triggerShake(card) {
        if (!card) return;
        card.classList.remove('is-shake');
        void card.offsetWidth;
        card.classList.add('is-shake');
      }

      function openPrivacyModal() {
        const root = ensureModalRoot();
        root.innerHTML = `
          <div class="rh-dialog rh-privacy-dialog" role="dialog" aria-modal="true" aria-label="用户隐私协议">
            <div class="rh-dialog-head">
              <div>
                <div class="rh-eyebrow">${esc(cfg.siteName)} · 数据说明</div>
                <h3>用户隐私协议</h3>
              </div>
              <button type="button" class="rh-icon-close" id="rh-priv-close" aria-label="关闭">×</button>
            </div>
            <div class="rh-privacy-body">
              <div class="rh-privacy-sec">
                <h4>1. 我们保存的信息</h4>
                <p>仅记录你填写的用户名（建议使用昵称）、经 bcrypt 加密处理的 6 位 PIN 校验值、访问时间（北京时间）、浏览器与系统简短标识，以及你在本站产生的答题与复习进度。</p>
              </div>
              <div class="rh-privacy-sec">
                <h4>2. 存储位置与用途</h4>
                <p>数据托管于东京区 Supabase 云数据库，仅用于跨设备同步学习进度与站点基础运行统计。各课程复习站进度彼此独立隔离，不会对外出售或用于无关用途。</p>
              </div>
              <div class="rh-privacy-sec">
                <h4>3. 登录有效期与账号控制</h4>
                <p>登录会话最长保持 30 天。你可随时点击右上角账号按钮修改 6 位 PIN、查看跨站学习进度，或一键退出当前设备与全部设备。</p>
              </div>
              <div class="rh-privacy-sec">
                <h4>4. 使用建议</h4>
                <p>请使用仅用于复习站的昵称与独立 6 位数字 PIN，切勿复用银行卡或其他重要密码。在机房、图书馆等公用设备使用完毕后，请记得主动退出登录。</p>
              </div>
              <div class="rh-privacy-sec">
                <h4>5. 权限边界</h4>
                <p>本站仅通过公开接口同步你本人账号下的复习记录，不会读取通讯录、位置信息、相册或与学习无关的任何敏感信息。</p>
              </div>
            </div>
            <div class="rh-dialog-actions">
              <button type="button" class="rh-btn rh-btn-primary" id="rh-priv-ok">我已了解</button>
            </div>
          </div>`;
        root.hidden = false;
        const close = () => closeModal();
        root.querySelector('#rh-priv-close').onclick = close;
        root.querySelector('#rh-priv-ok').onclick = close;
      }

      async function enter(op, arg, noticeEl, controls) {
        const submitBtn = gateEl ? gateEl.querySelector('[type="submit"]') : null;
        const card = gateEl ? gateEl.querySelector('.rh-auth-card') : null;
        const setDisabled = v => (controls || []).forEach(el => { if (el) el.disabled = v; });
        setDisabled(true);
        if (submitBtn) submitBtn.classList.add('is-loading');
        if (noticeEl) { noticeEl.textContent = '正在连接云端…'; noticeEl.dataset.tone = 'info'; }
        try {
          const payload = Object.assign({ ua: uaHint() }, arg);
          const res = await rpc(op, payload);
          if (res.error) {
            if (res.expired) clearSharedSession(cfg.legacySessionKey);
            if (noticeEl) { noticeEl.textContent = res.error; noticeEl.dataset.tone = 'error'; }
            triggerShake(card);
            return false;
          }
          guestMode = false;
          conflict = false;
          serverRevHint = null;
          user = {
            uid: res.uid,
            name: res.name,
            display_name: res.display_name || res.name,
            token: res.token,
            rev: res.rev || 0,
            expires_at: res.expires_at || null
          };
          writeSharedSession(user, cfg.legacySessionKey);
          const form = gateEl ? gateEl.querySelector('form') : null;
          if (form) { form.reset(); syncPinDots(form.elements.pin, 'rh-pin-dots'); syncPinDots(form.elements.again, 'rh-again-dots'); }
          if (noticeEl) noticeEl.textContent = '';
          if (gateEl && !gateEl.hidden) {
            gateEl.classList.add('is-leaving');
            await new Promise(r => setTimeout(r, 240));
            gateEl.hidden = true;
            gateEl.classList.remove('is-leaving');
          }

          emitStatus(user.display_name, 'synced');
          const initialData = await resolveInitialData(res);
          applyLoadedData(initialData);
          return true;
        } catch (err) {
          if (user) throw err;
          if (noticeEl) {
            noticeEl.textContent = '连接云端失败，请检查网络或稍后重试。';
            noticeEl.dataset.tone = 'error';
          }
          triggerShake(card);
          return false;
        } finally {
          if (submitBtn) submitBtn.classList.remove('is-loading');
          setDisabled(false);
        }
      }

      function ensureModalRoot() {
        if (modalEl) return modalEl;
        modalEl = document.createElement('div');
        modalEl.className = 'rh-modal-backdrop';
        modalEl.id = 'rh-modal';
        modalEl.hidden = true;
        modalEl.addEventListener('click', e => {
          if (e.target === modalEl) closeModal();
        });
        document.addEventListener('keydown', e => {
          if (e.key === 'Escape' && modalEl && !modalEl.hidden) closeModal();
        });
        document.body.appendChild(modalEl);
        return modalEl;
      }

      function closeModal() {
        if (modalEl) {
          modalEl.hidden = true;
          modalEl.innerHTML = '';
        }
      }

      function openChoiceDialog({ title, body, primaryLabel, secondaryLabel, onPrimary, onSecondary }) {
        const root = ensureModalRoot();
        root.innerHTML = `
          <div class="rh-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
            <div class="rh-dialog-head">
              <h3>${esc(title)}</h3>
            </div>
            <p class="rh-dialog-copy">${esc(body)}</p>
            <div class="rh-dialog-actions">
              <button type="button" class="rh-btn rh-btn-primary" id="rh-choice-1">${esc(primaryLabel)}</button>
              <button type="button" class="rh-btn rh-btn-ghost" id="rh-choice-2">${esc(secondaryLabel)}</button>
            </div>
          </div>`;
        root.hidden = false;
        root.querySelector('#rh-choice-1').onclick = () => { closeModal(); onPrimary && onPrimary(); };
        root.querySelector('#rh-choice-2').onclick = () => { closeModal(); onSecondary && onSecondary(); };
      }

      async function openAccountModal(initialView) {
        if (!user) {
          if (gateEl) gateEl.hidden = false;
          return;
        }
        const root = ensureModalRoot();
        const statusText = conflict ? '同步冲突（需选择版本）'
          : pending ? '有修改待同步' : '已同步到云端';
        root.innerHTML = `
          <div class="rh-dialog rh-account-dialog" role="dialog" aria-modal="true" aria-label="账号与云同步管理">
            <div class="rh-dialog-head">
              <div>
                <div class="rh-eyebrow">${esc(cfg.siteName)} · 统一复习账号</div>
                <h3>${esc(user.display_name || user.name)}</h3>
              </div>
              <button type="button" class="rh-icon-close" id="rh-modal-close" aria-label="关闭">×</button>
            </div>

            <div class="rh-status-strip" data-tone="${conflict ? 'conflict' : pending ? 'warn' : 'ok'}">
              <span><strong>状态：</strong>${esc(statusText)}</span>
              <span><strong>版本：</strong>r${esc(user.rev)}</span>
              <span><strong>最近同步：</strong>${esc(fmtBeijing(lastSyncedAt))}</span>
            </div>

            ${conflict ? `
              <div class="rh-conflict-box">
                <p>其他设备更新了本站云端进度${serverRevHint !== null ? `（云端最新 r${esc(serverRevHint)}）` : ''}。为避免覆盖学习记录，自动上传已暂停：</p>
                <div class="rh-row-actions">
                  <button type="button" class="rh-btn rh-btn-primary" id="rh-res-pull">使用云端最新版本</button>
                  <button type="button" class="rh-btn rh-btn-danger-outline" id="rh-res-push">用本机版本覆盖云端</button>
                </div>
              </div>
            ` : ''}

            <div class="rh-tabs">
              <button type="button" class="rh-tab active" data-rhtab="sites">我的跨站进度</button>
              <button type="button" class="rh-tab" data-rhtab="pin">修改 PIN</button>
            </div>

            <div id="rh-panel-sites" class="rh-panel">
              <div class="rh-muted">正在加载全部复习站进度…</div>
            </div>

            <div id="rh-panel-pin" class="rh-panel" hidden>
              <form id="rh-pin-form" class="rh-form-stack">
                <label>原 6 位 PIN<input name="old_pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="current-password"></label>
                <label>新 6 位 PIN<input name="new_pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="new-password"></label>
                <label>确认新 PIN<input name="new_pin_again" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="new-password"></label>
                <p class="rh-inline-msg" id="rh-pin-msg" role="alert"></p>
                <button type="submit" class="rh-btn rh-btn-primary">更新 PIN 并下线其他设备</button>
              </form>
            </div>

            <p class="rh-inline-msg" id="rh-acct-msg" role="alert"></p>

            <div class="rh-dialog-footer">
              <button type="button" class="rh-btn rh-btn-ghost" id="rh-sync-now">立即同步</button>
              <div class="rh-row-actions">
                <button type="button" class="rh-btn rh-btn-danger-outline" id="rh-logout-one">退出登录</button>
                <button type="button" class="rh-btn rh-btn-danger" id="rh-logout-all">退出全部设备</button>
              </div>
            </div>
          </div>`;
        root.hidden = false;

        const acctMsg = root.querySelector('#rh-acct-msg');
        root.querySelector('#rh-modal-close').onclick = closeModal;

        // Tabs
        const tabs = root.querySelectorAll('.rh-tab');
        tabs.forEach(btn => {
          btn.onclick = () => {
            tabs.forEach(t => t.classList.toggle('active', t === btn));
            const target = btn.dataset.rhtab;
            root.querySelector('#rh-panel-sites').hidden = target !== 'sites';
            root.querySelector('#rh-panel-pin').hidden = target !== 'pin';
          };
        });
        if (initialView === 'pin') root.querySelector('[data-rhtab="pin"]').click();

        // Conflict actions
        const pullBtn = root.querySelector('#rh-res-pull');
        if (pullBtn) {
          pullBtn.onclick = async () => {
            clearDraft();
            pending = null;
            pendingStats = null;
            conflict = false;
            location.reload();
          };
        }
        const pushBtn = root.querySelector('#rh-res-push');
        if (pushBtn) {
          pushBtn.onclick = async () => {
            acctMsg.textContent = '正在拉取云端最新版本号并提交覆盖…';
            try {
              const r = await rpc('resume', { token: user.token });
              if (r.expired) { clearSharedSession(cfg.legacySessionKey); location.reload(); return; }
              if (r.error) throw new Error(r.error);
              user.rev = r.rev;
              conflict = false;
              await flush();
              closeModal();
            } catch (e) {
              acctMsg.textContent = '覆盖失败：' + (e.message || '网络异常');
            }
          };
        }

        // Load cross-site summary
        try {
          const panel = root.querySelector('#rh-panel-sites');
          const r = await rpc('my_sites', { token: user.token });
          if (r.expired) { clearSharedSession(cfg.legacySessionKey); location.reload(); return; }
          if (r.error) throw new Error(r.error);
          const rows = Array.isArray(r.sites) ? r.sites : [];
          panel.innerHTML = rows.length ? rows.map(s => `
            <div class="rh-site-row ${s.site_id === cfg.siteId ? 'is-current' : ''}">
              <div class="rh-site-main">
                <strong>${esc(s.site_name)}</strong>
                ${s.site_id === cfg.siteId ? '<span class="rh-pill">当前站</span>' : ''}
                <div class="rh-site-sub">
                  已答 ${esc(s.answered)} · 正确 ${esc(s.correct)} · 错题 ${esc(s.wrong)} · ${s.updated_bj ? esc(s.updated_bj) + ' (北京)' : '尚未开始'}
                </div>
              </div>
              <div class="rh-site-right">
                <span class="rh-pct">${esc(s.progress_pct)}%</span>
                ${s.site_url && s.site_id !== cfg.siteId ? `<a class="rh-link" href="${esc(s.site_url)}">前往 →</a>` : ''}
              </div>
            </div>`).join('') : '<div class="rh-muted">暂无站点信息</div>';
        } catch {
          const panel = root.querySelector('#rh-panel-sites');
          if (panel) panel.innerHTML = '<div class="rh-muted">暂时无法加载跨站进度，请检查网络。</div>';
        }

        // Sync now
        root.querySelector('#rh-sync-now').onclick = async () => {
          if (conflict) { acctMsg.textContent = '请先在上方处理同步冲突。'; return; }
          if (!pending) {
            if (typeof cfg.getProgress === 'function') {
              save(cfg.getProgress());
            } else {
              acctMsg.textContent = '当前已是最新同步状态。';
              return;
            }
          }
          acctMsg.textContent = '正在同步…';
          await flush();
          acctMsg.textContent = pending ? '同步尚未完成，请稍后重试。' : '已完成同步。';
        };

        // Change PIN
        root.querySelector('#rh-pin-form').onsubmit = async e => {
          e.preventDefault();
          const f = e.target.elements;
          const pMsg = root.querySelector('#rh-pin-msg');
          if (f.new_pin.value !== f.new_pin_again.value) {
            pMsg.textContent = '两次输入的新 PIN 不一致';
            pMsg.dataset.tone = 'error';
            return;
          }
          pMsg.textContent = '正在更新…';
          try {
            const r = await rpc('change_pin', {
              token: user.token,
              old_pin: f.old_pin.value,
              new_pin: f.new_pin.value
            });
            if (r.error) {
              pMsg.textContent = r.error;
              pMsg.dataset.tone = 'error';
              return;
            }
            pMsg.textContent = 'PIN 已更新，其他设备登录已失效。';
            pMsg.dataset.tone = 'ok';
            e.target.reset();
          } catch {
            pMsg.textContent = '网络错误，请稍后再试。';
            pMsg.dataset.tone = 'error';
          }
        };

        // Logout handlers
        async function doLogout(allDevices) {
          if (pending && !conflict) {
            await flush();
            if (pending) {
              acctMsg.textContent = '仍有未同步进度，请联网同步成功后再退出，以免丢失。';
              return;
            }
          }
          const confirmText = allDevices
            ? '确定退出全部设备上的统一账号登录吗？'
            : `确定退出账号「${user.display_name || user.name}」吗？（本浏览器全部复习站会同步退出）`;
          if (!confirm(confirmText)) return;
          try {
            await rpc('logout', { token: user.token, all_devices: !!allDevices });
          } catch {
            // Even if network hiccups, allow local token removal if user confirms
            if (!confirm('无法联系服务器注销会话，仍要清除本机登录状态吗？')) return;
          }
          clearSharedSession(cfg.legacySessionKey);
          user = null;
          pending = null;
          closeModal();
          if (typeof cfg.onLogout === 'function') cfg.onLogout();
          else location.reload();
        }

        root.querySelector('#rh-logout-one').onclick = () => doLogout(false);
        root.querySelector('#rh-logout-all').onclick = () => doLogout(true);
      }

      function brandMark() {
        if (cfg.siteId === 'jixie') return 'MM';
        if (cfg.siteId === 'marxism') return 'MX';
        if (cfg.siteId === 'industrial_engineering') return 'IE';
        return (cfg.siteName || 'RH').trim().slice(0, 2).toUpperCase();
      }

      function pinDotsHtml(id) {
        return `<span class="rh-pin-dots" id="${id}" aria-hidden="true">${'<i class="rh-pin-dot"></i>'.repeat(6)}</span>`;
      }

      const ICO_USER = '<svg class="rh-input-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      const ICO_LOCK = '<svg class="rh-input-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
      const ICO_EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
      const ICO_EYE_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

      function mountGateIfNeeded() {
        gateEl = document.querySelector(cfg.gateSelector);
        if (!gateEl && cfg.autoMountUI) {
          gateEl = document.createElement('div');
          gateEl.id = 'rh-gate';
          gateEl.className = 'rh-gate';
          gateEl.innerHTML = `
            <div class="rh-gate-aurora" aria-hidden="true">
              <div class="rh-orb rh-orb-a"></div>
              <div class="rh-orb rh-orb-b"></div>
              <div class="rh-orb rh-orb-c"></div>
            </div>
            <div class="rh-gate-grid" aria-hidden="true"></div>
            <form id="rh-auth-form" class="rh-auth-card" autocomplete="on" novalidate>
              <div class="rh-brand-head rh-stagger">
                <div class="rh-brand-badge" aria-hidden="true"><span>${esc(brandMark())}</span></div>
                <div class="rh-site-pill">${esc(cfg.siteName)}</div>
                <h2 id="rh-auth-title">欢迎回来</h2>
                <p class="rh-auth-lead" id="rh-auth-lead">一处登录全站通用 · 各课程进度独立云端同步</p>
              </div>

              <div class="rh-seg rh-stagger" id="rh-mode-seg" data-mode="login" role="tablist" aria-label="登录或注册">
                <span class="rh-seg-thumb" aria-hidden="true"></span>
                <button type="button" class="rh-seg-btn active" data-rhmode="login" role="tab" aria-selected="true">登录</button>
                <button type="button" class="rh-seg-btn" data-rhmode="signup" role="tab" aria-selected="false">注册账号</button>
              </div>

              <div class="rh-field rh-stagger">
                <div class="rh-field-head"><label class="rh-field-label" for="rh-nickname">用户名</label></div>
                <div class="rh-input-wrap">
                  ${ICO_USER}
                  <input id="rh-nickname" name="nickname" required maxlength="20" minlength="2" placeholder="2–20 个汉字、字母、数字或 _ -" autocomplete="username">
                </div>
              </div>

              <div class="rh-field rh-stagger">
                <div class="rh-field-head">
                  <label class="rh-field-label" for="rh-pin">6 位数字 PIN</label>
                  ${pinDotsHtml('rh-pin-dots')}
                </div>
                <div class="rh-input-wrap">
                  ${ICO_LOCK}
                  <input id="rh-pin" class="rh-pin-input" name="pin" required type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="输入 6 位数字" autocomplete="current-password">
                  <button type="button" class="rh-eye-btn" data-eye="rh-pin" aria-label="显示或隐藏 PIN">${ICO_EYE}</button>
                </div>
              </div>

              <div class="rh-collapse" id="rh-repeat-wrap">
                <div class="rh-collapse-inner">
                  <div class="rh-field">
                    <div class="rh-field-head">
                      <label class="rh-field-label" for="rh-again">确认 6 位 PIN</label>
                      ${pinDotsHtml('rh-again-dots')}
                    </div>
                    <div class="rh-input-wrap">
                      ${ICO_LOCK}
                      <input id="rh-again" class="rh-pin-input" name="again" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="再次输入 6 位数字" autocomplete="new-password">
                      <button type="button" class="rh-eye-btn" data-eye="rh-again" aria-label="显示或隐藏确认 PIN">${ICO_EYE}</button>
                    </div>
                  </div>
                </div>
              </div>

              <p id="rh-notice" class="rh-inline-msg" role="alert"></p>

              <div class="rh-stagger">
                <button type="submit" class="rh-btn rh-btn-primary rh-btn-full" id="rh-submit-btn">登录并继续</button>
                ${cfg.allowGuestMode ? '<button type="button" class="rh-btn rh-btn-text rh-btn-full" id="rh-guest-btn">暂不登录，先离线复习</button>' : ''}
              </div>

              <p class="rh-privacy-line rh-stagger">继续即表示同意 <button type="button" class="rh-privacy-link" id="rh-privacy-open">《用户隐私协议》</button></p>
            </form>`;
          document.body.appendChild(gateEl);
        }
        return gateEl;
      }

      function syncPinDots(input, dotsId) {
        const box = gateEl && gateEl.querySelector('#' + dotsId);
        if (!box || !input) return;
        const len = (input.value || '').length;
        box.querySelectorAll('.rh-pin-dot').forEach((d, i) => d.classList.toggle('filled', i < len));
      }

      function bindGateForm() {
        if (!gateEl) return;
        const form = gateEl.querySelector('#rh-auth-form, #auth, form');
        if (!form) return;
        const fields = form.elements;
        const title = gateEl.querySelector('#rh-auth-title, #authTitle');
        const lead = gateEl.querySelector('#rh-auth-lead');
        const seg = gateEl.querySelector('#rh-mode-seg');
        const repeatWrap = gateEl.querySelector('#rh-repeat-wrap, #repeat');
        const submitBtn = form.querySelector('[type="submit"]');
        const switchBtn = gateEl.querySelector('#rh-switch-btn, #switchMode');
        const guestBtn = gateEl.querySelector('#rh-guest-btn');
        const privBtn = gateEl.querySelector('#rh-privacy-open');
        const noticeEl = gateEl.querySelector('#rh-notice, #notice');

        // Cursor-reactive liquid glass specular highlight
        if (form.classList.contains('rh-auth-card')) {
          form.addEventListener('pointermove', e => {
            if (e.pointerType !== 'mouse') return;
            const r = form.getBoundingClientRect();
            form.style.setProperty('--mx', `${e.clientX - r.left}px`);
            form.style.setProperty('--my', `${e.clientY - r.top}px`);
          });
        }

        function setMode(isSignup) {
          signup = !!isSignup;
          if (seg) {
            seg.dataset.mode = signup ? 'signup' : 'login';
            seg.querySelectorAll('.rh-seg-btn').forEach(b => {
              const active = (b.dataset.rhmode === 'signup') === signup;
              b.classList.toggle('active', active);
              b.setAttribute('aria-selected', String(active));
            });
          }
          if (title) title.textContent = signup ? '创建统一账号' : '欢迎回来';
          if (lead) lead.textContent = signup ? '填写昵称与 6 位 PIN，即刻开启云端同步' : '一处登录全站通用 · 各课程进度独立云端同步';
          if (repeatWrap) {
            if (repeatWrap.classList.contains('rh-collapse')) repeatWrap.classList.toggle('is-open', signup);
            else repeatWrap.hidden = !signup;
          }
          if (fields.again) fields.again.required = signup;
          if (fields.pin) fields.pin.autocomplete = signup ? 'new-password' : 'current-password';
          if (submitBtn) submitBtn.textContent = signup ? '注册并开始' : '登录并继续';
          if (switchBtn) switchBtn.textContent = signup ? '已有账号？直接登录' : '首次使用？注册统一账号';
          if (noticeEl) noticeEl.textContent = '';
        }

        if (seg) {
          seg.querySelectorAll('.rh-seg-btn').forEach(b => {
            b.onclick = () => setMode(b.dataset.rhmode === 'signup');
          });
        }
        if (switchBtn) switchBtn.onclick = () => setMode(!signup);
        if (privBtn) privBtn.onclick = openPrivacyModal;

        // PIN digits filter + dot feedback + show/hide toggle
        ['rh-pin', 'rh-again'].forEach(pid => {
          const inp = gateEl.querySelector('#' + pid);
          if (!inp) return;
          const dotsId = pid + '-dots';
          inp.addEventListener('input', () => {
            inp.value = inp.value.replace(/\D/g, '').slice(0, 6);
            syncPinDots(inp, dotsId);
          });
        });
        gateEl.querySelectorAll('.rh-eye-btn').forEach(btn => {
          btn.onclick = () => {
            const inp = gateEl.querySelector('#' + btn.dataset.eye);
            if (!inp) return;
            const show = inp.type === 'password';
            inp.type = show ? 'text' : 'password';
            btn.innerHTML = show ? ICO_EYE_OFF : ICO_EYE;
            inp.focus();
          };
        });

        if (guestBtn) {
          guestBtn.onclick = () => {
            guestMode = true;
            gateEl.classList.add('is-leaving');
            setTimeout(() => { gateEl.hidden = true; gateEl.classList.remove('is-leaving'); }, 220);
            emitStatus('登录云端', 'guest');
            const localData = cfg.legacyStorageKey ? safeParse(localStorage.getItem(cfg.legacyStorageKey), null) : null;
            if (typeof cfg.onGuest === 'function') cfg.onGuest(localData);
            if (typeof startCb === 'function') startCb(localData, { guest: true, siteId: cfg.siteId });
          };
        }

        form.onsubmit = e => {
          e.preventDefault();
          if (submitBtn && submitBtn.disabled) return;
          const nickname = (fields.nickname?.value || '').trim();
          const pin = fields.pin?.value || '';
          if (nickname.length < 2) {
            if (noticeEl) { noticeEl.textContent = '请输入 2–20 个字符的用户名'; noticeEl.dataset.tone = 'error'; }
            triggerShake(form.classList.contains('rh-auth-card') ? form : null);
            fields.nickname?.focus();
            return;
          }
          if (!/^[0-9]{6}$/.test(pin)) {
            if (noticeEl) { noticeEl.textContent = '请输入完整的 6 位数字 PIN'; noticeEl.dataset.tone = 'error'; }
            triggerShake(form.classList.contains('rh-auth-card') ? form : null);
            fields.pin?.focus();
            return;
          }
          if (signup && fields.again && pin !== fields.again.value) {
            if (noticeEl) { noticeEl.textContent = '两次输入的 PIN 不一致'; noticeEl.dataset.tone = 'error'; }
            triggerShake(form.classList.contains('rh-auth-card') ? form : null);
            fields.again?.focus();
            return;
          }
          enter(signup ? 'register' : 'login', { name: nickname, pin }, noticeEl, [submitBtn, switchBtn, guestBtn]);
        };
      }

      function bindGlobalListeners() {
        window.addEventListener('online', () => flush());
        window.addEventListener('beforeunload', e => {
          if (pending && !guestMode) {
            e.preventDefault();
            e.returnValue = '';
          }
        });
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) flush();
        });
        // Cross-tab & cross-site logout detection within same origin
        window.addEventListener('storage', e => {
          if (e.key === SHARED_SESSION_KEY && !e.newValue && user) {
            user = null;
            pending = null;
            clearTimeout(timer);
            emitStatus('已退出', 'idle');
            showAuthModalOrReload('您已在其他标签页或复习站退出登录，请重新登录。');
          }
        });
      }

      function start(callback) {
        startCb = callback;
        accountBtn = document.querySelector(cfg.buttonSelector);
        if (accountBtn) {
          accountBtn.onclick = () => {
            if (user) openAccountModal(conflict ? 'conflict' : 'sites');
            else showAuthModalOrReload('');
          };
        }
        mountGateIfNeeded();
        bindGateForm();
        bindGlobalListeners();

        const existing = readSharedSession(cfg.legacySessionKey);
        if (existing && existing.token) {
          const noticeEl = gateEl ? gateEl.querySelector('#rh-notice, #notice') : null;
          const submitBtn = gateEl ? gateEl.querySelector('[type="submit"]') : null;
          const switchBtn = gateEl ? gateEl.querySelector('#rh-switch-btn, #switchMode') : null;
          enter('resume', { token: existing.token }, noticeEl, [submitBtn, switchBtn]).then(ok => {
            if (!ok && cfg.allowGuestMode && gateEl) {
              gateEl.hidden = false;
            }
          });
        } else if (cfg.allowGuestMode) {
          emitStatus('登录云端', 'guest');
        }
      }

      const api = {
        siteId: cfg.siteId,
        siteName: cfg.siteName,
        start,
        save,
        flush,
        openAccountModal,
        getUser: () => user ? Object.assign({}, user, { token: undefined }) : null,
        isLoggedIn: () => !!user,
        isConflict: () => conflict,
        getPendingState: () => !!pending,
        rpc,
        fmtBeijing
      };

      if (cfg.legacyCompat) {
        global.reviewLogin = start;
        global.reviewSave = save;
      }

      instance = api;
      return api;
    }

    return {
      version: '1.1.0',
      init,
      getInstance: () => instance,
      DEFAULT_ENDPOINT,
      DEFAULT_PUBLISHABLE_KEY,
      SHARED_SESSION_KEY
    };
  }

  global.ReviewAccountKit = createKit();
})(typeof window !== 'undefined' ? window : globalThis);
