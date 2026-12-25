/*!
 * jixie/account.js — 机械制造技术基础复习站 · 统一账户适配器（升级版）
 *
 * 依赖：同目录先引入 ./auth-ui.css 与 ./account-sdk.js
 * 兼容：100% 保持原有 window.reviewLogin(cb) 与 window.reviewSave(state) 调用约定
 * 数据隔离：site_id = 'jixie'；自动迁移旧版 jx.session.v1 -> rh.session.v1
 */
(function () {
  'use strict';

  if (!window.ReviewAccountKit) {
    console.error('[jixie/account.js] 缺少 account-sdk.js，请先引入 <script src="./account-sdk.js"></script>');
    return;
  }

  window.ReviewAccountKit.init({
    siteId: 'jixie',
    siteName: '机械制造技术基础',
    siteSubtitle: '期末复习站 · 统一账号',
    // 原有本地键名：用于无缝承接旧登录态与未同步草稿
    legacySessionKey: 'jx.session.v1',
    legacyStorageKey: 'mmtb_review_site_v2',
    legacyMigrationKey: 'jx.migrated',
    legacyDraftPrefix: 'jx.draft.',
    legacyCompat: true,
    allowGuestMode: false,
    autoMountUI: true,
    gateSelector: '#rh-gate',
    buttonSelector: '#account',
    syncDebounceMs: 350,
    // 机械制造站已在 Supabase hub.site_answer_keys 录入 72 题答案，
    // 服务端会优先进行权威判分，此处仅提供辅助汇总字段。
    getStats: function (data) {
      if (!data || typeof data !== 'object') return undefined;
      const mcq = Object.keys(data.mcq || {}).length;
      const tf = Object.keys(data.tf || {}).length;
      const fill = Object.values(data.fill || {}).filter(v => v && v.checked).length;
      const answered = mcq + tf + fill;
      return {
        answered,
        progress_pct: Math.min(100, Math.round((answered / 72) * 1000) / 10)
      };
    }
  });
})();
