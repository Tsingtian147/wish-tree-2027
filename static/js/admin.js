/*
 * 新年祝福树 · 后台逻辑
 * 仅通过 /api/admin/* 读取数据；解封前后台拿到的祝福条目里没有正文字段。
 */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const loginView = $('#loginView');
  const dashView = $('#dashView');
  const loginForm = $('#loginForm');
  const loginPassword = $('#loginPassword');
  const loginError = $('#loginError');
  const loginBtn = $('#loginBtn');
  const loginBtnText = $('#loginBtnText');
  const pwToggle = $('#pwToggle');

  const statusPill = $('#statusPill');
  const statusText = $('#statusText');
  const refreshBtn = $('#refreshBtn');
  const logoutBtn = $('#logoutBtn');
  const ovEyebrow = $('#ovEyebrow');
  const ovCount = $('#ovCount');
  const ovDate = $('#ovDate');
  const ovNote = $('#ovNote');
  const statWishes = $('#statWishes');
  const statCap = $('#statCap');
  const statInviteWishes = $('#statInviteWishes');
  const statRegularWishes = $('#statRegularWishes');
  const statBound = $('#statBound');
  const statInviteTotal = $('#statInviteTotal');
  const shareBase = $('#shareBase');
  const saveBaseBtn = $('#saveBaseBtn');
  const baseHint = $('#baseHint');
  const regularLink = $('#regularLink');
  const copyRegularBtn = $('#copyRegularBtn');
  const inviteForm = $('#inviteForm');
  const inviteLabel = $('#inviteLabel');
  const inviteUses = $('#inviteUses');
  const inviteCreateBtn = $('#inviteCreateBtn');
  const inviteList = $('#inviteList');
  const wishesSub = $('#wishesSub');
  const wishList = $('#wishList');
  const exportBtn = $('#exportBtn');
  const adminToast = $('#adminToast');

  let OV = null;
  let serverOffset = 0;
  let tickTimer = 0;
  let pollTimer = 0;
  let lastRevealTry = 0;
  let toastTimer = 0;
  let loadingOverview = false;

  const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="10.5" rx="3.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 10V7.6a4 4 0 018 0V10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.2" r="1.6" fill="currentColor"/></svg>';
  const MAIL_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="16" width="48" height="34" rx="7" fill="#ffe9c4" stroke="#c99a5a" stroke-width="3"/><path d="M10 21l22 15 22-15" fill="none" stroke="#c99a5a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 38l-4 5 4 4 4-4z" fill="#e5483d"/></svg>';

  /* ------------------------------------------------------------------ */
  /* 工具                                                                */
  /* ------------------------------------------------------------------ */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function toast(msg, duration = 2600) {
    if (!msg) return;
    adminToast.textContent = msg;
    adminToast.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => adminToast.classList.remove('is-show'), duration);
  }

  async function api(url, opts = {}) {
    const init = {
      method: opts.method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' },
    };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    let res;
    try {
      res = await fetch(url, init);
    } catch (_) {
      const err = new Error('连不上服务器，请检查网络后再试');
      err.code = 'NETWORK';
      throw err;
    }
    let data = null;
    try { data = await res.json(); } catch (_) { /* ignore */ }
    if (!res.ok || !data || data.ok === false) {
      const err = new Error((data && data.message) || '请求没有成功，请稍后再试');
      err.code = (data && data.error) || ('HTTP_' + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* 继续用兜底方案 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function formatCN(ms, withTime = true) {
    if (!ms) return '';
    try {
      const d = new Date(ms);
      const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(d).reduce((acc, p) => { acc[p.type] = p.value; return acc; }, {});
      const date = `${parts.year} 年 ${Number(parts.month)} 月 ${Number(parts.day)} 日`;
      if (!withTime) return date;
      return `${date} ${parts.hour}:${parts.minute}`;
    } catch (_) {
      const d = new Date(ms);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  }

  function formatClock(ms) {
    if (!ms) return '';
    try {
      const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false,
      }).formatToParts(new Date(ms)).reduce((acc, p) => { acc[p.type] = p.value; return acc; }, {});
      return `${parts.hour}:${parts.minute}`;
    } catch (_) {
      const d = new Date(ms);
      return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 视图切换                                                            */
  /* ------------------------------------------------------------------ */
  function showLogin(message) {
    dashView.hidden = true;
    loginView.hidden = false;
    OV = null;
    loginError.hidden = !message;
    loginError.textContent = message || '';
    window.setTimeout(() => { try { loginPassword.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }, 60);
  }

  function showDash() {
    loginView.hidden = true;
    dashView.hidden = false;
  }

  function effectiveBase() {
    const stored = OV && OV.share_base ? String(OV.share_base).trim() : '';
    return (stored || window.location.origin).replace(/\/+$/, '');
  }

  function inviteLink(code) {
    return effectiveBase() + '/?from=' + encodeURIComponent(code);
  }

  /* ------------------------------------------------------------------ */
  /* 登录 / 退出                                                         */
  /* ------------------------------------------------------------------ */
  async function handleLogin(e) {
    e.preventDefault();
    const pw = loginPassword.value;
    if (!pw) {
      loginError.textContent = '先输入后台口令吧';
      loginError.hidden = false;
      loginPassword.focus();
      return;
    }
    loginError.hidden = true;
    loginBtn.disabled = true;
    loginBtnText.textContent = '正在核对…';
    try {
      await api('/api/admin/login', { method: 'POST', body: { password: pw } });
      loginPassword.value = '';
      loginPassword.type = 'password';
      pwToggle.textContent = '显示';
      loginBtn.disabled = false;
      loginBtnText.textContent = '进入后台';
      showDash();
      await loadOverview();
    } catch (err) {
      loginBtn.disabled = false;
      loginBtnText.textContent = '进入后台';
      loginError.textContent = err && err.message ? err.message : '登录失败，请稍后再试';
      loginError.hidden = false;
      loginPassword.select();
    }
  }

  async function handleLogout() {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch (_) { /* ignore */ }
    showLogin('已退出后台');
    toast('已安全退出后台');
  }

  /* ------------------------------------------------------------------ */
  /* 读取概览                                                            */
  /* ------------------------------------------------------------------ */
  async function loadOverview(opts = {}) {
    if (loadingOverview) return;
    loadingOverview = true;
    try {
      const data = await api('/api/admin/overview');
      OV = data;
      serverOffset = data.server_now_ms - Date.now();
      renderAll();
      showDash();
    } catch (err) {
      if (err && err.code === 'ADMIN_UNAUTHORIZED') {
        showLogin('');
      } else if (err && err.code === 'ADMIN_FORBIDDEN') {
        showLogin('后台仅限局域网 IPv4 访问，当前地址不能进入。');
      } else if (!OV) {
        showLogin(err && err.message ? err.message : '读取后台数据失败');
      } else if (!opts.silent) {
        toast(err && err.message ? err.message : '刷新失败，请稍后再试');
      }
    } finally {
      loadingOverview = false;
    }
  }

  function renderAll() {
    if (!OV) return;
    renderOverview();
    renderShare();
    renderInvites();
    renderWishes();
  }

  /* ------------------------------------------------------------------ */
  /* 概览与倒计时                                                        */
  /* ------------------------------------------------------------------ */
  function renderOverview() {
    const st = OV.stats;
    statWishes.textContent = st.total_wishes;
    statCap.textContent = `/ ${st.capacity}`;
    statInviteWishes.textContent = st.invite_wishes;
    statRegularWishes.textContent = st.regular_wishes;
    statBound.textContent = st.bound_accounts;
    statInviteTotal.textContent = `/ ${st.invite_links}`;

    ovDate.textContent = `${formatCN(OV.reveal_at_ms, true)} 自动解封（北京时间）`;
    statusPill.classList.toggle('is-open', !!OV.revealed);
    statusText.textContent = OV.revealed ? '已解封' : '封存中';
    ovEyebrow.textContent = OV.revealed ? '祝福树已经解封' : '距离元旦解封还有';
    ovCount.classList.toggle('is-open', !!OV.revealed);
    ovNote.textContent = OV.revealed
      ? '祝福已解密，可以慢慢看了；祝福树也已经停止接收新的祝福。'
      : '解封前，祝福内容在后台同样不可见；只显示挂件、时间和来源。';
    wishesSub.textContent = OV.revealed
      ? `已解密 ${st.total_wishes} 条祝福；没挂满的位置就留作今年的小遗憾吧。`
      : '封存期间只显示挂件、时间和来源；元旦 00:00 自动解密祝福。';
    exportBtn.hidden = !(OV.revealed && st.total_wishes > 0);
    renderCountdown();
  }

  function renderCountdown() {
    if (!OV) return;
    if (OV.revealed) {
      ovCount.textContent = '新年快乐 ✦';
      return;
    }
    const remain = Math.max(0, OV.reveal_at_ms - (Date.now() + serverOffset));
    if (remain <= 0) {
      ovCount.textContent = '正在解封…';
      if (Date.now() - lastRevealTry > 4000) {
        lastRevealTry = Date.now();
        loadOverview({ silent: true });
      }
      return;
    }
    const days = Math.floor(remain / 86400000);
    const hours = Math.floor((remain % 86400000) / 3600000);
    const mins = Math.floor((remain % 3600000) / 60000);
    const secs = Math.floor((remain % 60000) / 1000);
    ovCount.textContent = days > 0
      ? `${days} 天 ${pad(hours)}:${pad(mins)}:${pad(secs)}`
      : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }

  /* ------------------------------------------------------------------ */
  /* 分享链接                                                            */
  /* ------------------------------------------------------------------ */
  function renderShare() {
    const stored = (OV.share_base || '').trim();
    if (document.activeElement !== shareBase) shareBase.value = stored;
    const base = effectiveBase();
    regularLink.textContent = base + '/';
    if (stored) {
      baseHint.textContent = '链接会以这个地址开头；修改后记得重新复制发给朋友。';
      baseHint.classList.remove('is-warn');
    } else {
      baseHint.textContent = '还没有设置对外分享基址，下面暂时用当前后台地址（局域网 IP）拼链接；朋友在外网打不开，建议填公网 IPv6 地址或域名。';
      baseHint.classList.add('is-warn');
    }
  }

  async function handleSaveBase() {
    const raw = shareBase.value.trim();
    saveBaseBtn.disabled = true;
    saveBaseBtn.textContent = '保存中…';
    try {
      const res = await api('/api/admin/settings', { method: 'POST', body: { share_base: raw } });
      OV.share_base = res.share_base || '';
      shareBase.blur();
      renderShare();
      renderInvites();
      toast(res.share_base ? '分享基址已保存 ✦' : '已清空分享基址，将使用当前后台地址');
    } catch (err) {
      toast(err && err.message ? err.message : '保存失败');
    } finally {
      saveBaseBtn.disabled = false;
      saveBaseBtn.textContent = '保存';
    }
  }

  async function handleCopy(text, btn) {
    const ok = await copyText(text);
    if (ok) {
      if (btn) {
        const old = btn.textContent;
        btn.textContent = '已复制 ✓';
        btn.classList.add('is-done');
        window.setTimeout(() => { btn.textContent = old; btn.classList.remove('is-done'); }, 1600);
      }
      toast('链接已复制，去发给朋友吧 ✦');
    } else {
      toast('复制没有成功，请手动选中链接复制');
    }
  }

  /* ------------------------------------------------------------------ */
  /* 专属链接                                                            */
  /* ------------------------------------------------------------------ */
  function renderInvites() {
    const list = OV.invites || [];
    if (!list.length) {
      inviteList.innerHTML = '<div class="invite-empty">还没有专属链接。给好朋友生成一条，后台就知道是谁挂的啦。</div>';
      return;
    }
    const base = effectiveBase();
    inviteList.innerHTML = list.map((inv) => {
      const full = inv.max_uses > 0 && inv.used >= inv.max_uses;
      const statusBadge = !inv.active
        ? '<span class="inv-badge off">已停用</span>'
        : (full ? '<span class="inv-badge full">已用完</span>' : '<span class="inv-badge">启用中</span>');
      const link = base + '/?from=' + encodeURIComponent(inv.code);
      const labelChar = Array.from(inv.label || '友')[0] || '友';
      const canDelete = inv.used === 0 && inv.wish_count === 0;
      return `<div class="invite-item${inv.active ? '' : ' is-off'}" data-code="${esc(inv.code)}">
        <div class="inv-avatar" aria-hidden="true">${esc(labelChar)}</div>
        <div class="inv-main">
          <div class="inv-top">
            <span class="inv-label">${esc(inv.label || '未命名好友')}</span>
            ${statusBadge}
            ${inv.wish_count > 0 ? `<span class="inv-badge">已挂 ${inv.wish_count} 条祝福</span>` : ''}
          </div>
          <div class="inv-link-row">
            <code title="${esc(link)}">${esc(link)}</code>
          </div>
          <div class="inv-meta">
            <span>已绑定 ${inv.used}${inv.max_uses > 0 ? ' / ' + inv.max_uses : ' / 不限'} 个浏览器</span>
            <span>生成于 ${esc(formatCN(Date.parse(inv.created_at) || 0, true))}</span>
          </div>
        </div>
        <div class="inv-actions">
          <button type="button" class="mini-btn" data-action="copy" data-code="${esc(inv.code)}">复制链接</button>
          <button type="button" class="mini-btn" data-action="toggle" data-code="${esc(inv.code)}">${inv.active ? '停用' : '启用'}</button>
          ${canDelete ? `<button type="button" class="mini-btn danger" data-action="delete" data-code="${esc(inv.code)}">删除</button>` : ''}
        </div>
      </div>`;
    }).join('');
  }

  async function handleCreateInvite(e) {
    e.preventDefault();
    const label = inviteLabel.value.trim();
    if (!label) {
      toast('先写一下这条链接是给谁的（只有后台能看到）');
      inviteLabel.focus();
      return;
    }
    const maxUses = Number(inviteUses.value);
    inviteCreateBtn.disabled = true;
    try {
      const res = await api('/api/admin/invites', { method: 'POST', body: { label, max_uses: maxUses } });
      inviteLabel.value = '';
      await loadOverview({ silent: true });
      const link = inviteLink(res.invite.code);
      const ok = await copyText(link);
      toast(ok ? `已生成并复制给「${label}」的专属链接 ✦` : `已生成给「${label}」的专属链接，点“复制链接”即可`);
    } catch (err) {
      toast(err && err.message ? err.message : '生成失败，请稍后再试');
    } finally {
      inviteCreateBtn.disabled = false;
    }
  }

  async function handleInviteAction(btn) {
    const action = btn.dataset.action;
    const code = btn.dataset.code;
    if (!action || !code || !OV) return;
    const inv = (OV.invites || []).find((i) => i.code === code);
    if (!inv) return;
    if (action === 'copy') {
      await handleCopy(inviteLink(code), btn);
      return;
    }
    if (action === 'toggle') {
      btn.disabled = true;
      try {
        await api('/api/admin/invites/' + encodeURIComponent(code), {
          method: 'PATCH', body: { active: !inv.active },
        });
        await loadOverview({ silent: true });
        toast(inv.active ? `已停用给「${inv.label}」的链接` : `已重新启用给「${inv.label}」的链接`);
      } catch (err) {
        btn.disabled = false;
        toast(err && err.message ? err.message : '操作失败');
      }
      return;
    }
    if (action === 'delete') {
      if (!window.confirm(`确定删除给「${inv.label}」的专属链接吗？删除后无法恢复。`)) return;
      btn.disabled = true;
      try {
        await api('/api/admin/invites/' + encodeURIComponent(code), { method: 'DELETE' });
        await loadOverview({ silent: true });
        toast('专属链接已删除');
      } catch (err) {
        btn.disabled = false;
        toast(err && err.message ? err.message : '删除失败');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 祝福清单                                                            */
  /* ------------------------------------------------------------------ */
  function renderWishes() {
    const list = OV.wishes || [];
    if (!list.length) {
      wishList.innerHTML = `<div class="wish-empty">${MAIL_SVG}<b>还没有人挂上祝福</b>把链接发给朋友，等第一条祝福出现吧。</div>`;
      return;
    }
    wishList.innerHTML = list.map((w) => {
      const o = (window.WishOrnaments && WishOrnaments.BY_ID[w.ornament]) || { name: w.ornament };
      const src = w.source === 'invite'
        ? `<span class="wish-src invite">专属 · ${esc(w.invite_label || '好友')}</span>`
        : '<span class="wish-src regular">常规链接</span>';
      const edited = w.edited
        ? `<span class="wish-edited" title="解封前由本人修改过${w.edit_count > 1 ? ' ' + w.edit_count + ' 次' : ''}">已修改${w.edit_count > 1 ? ' ×' + w.edit_count : ''}</span>`
        : '';
      let content;
      if (w.sealed || !OV.revealed) {
        content = `<div class="sealed-box">${LOCK_SVG}<span><b>已加密封存</b> · 元旦 00:00 自动解封，现在后台也看不到内容</span></div>`;
      } else {
        content = `<div class="wish-letter">
          <div class="wish-letter-top"><span class="wish-from">来自 ${esc(w.nickname || '一位朋友')}</span><span>挂件：${esc(o.name)}</span>${w.edited && w.updated_at_ms ? `<span>修改于 ${esc(formatCN(w.updated_at_ms, true))}</span>` : ''}</div>
          <p class="wish-msg">${esc(w.message || '')}</p>
        </div>`;
      }
      return `<article class="wish-item">
        <div class="wish-orn" aria-hidden="true">${WishOrnaments.icon(w.ornament)}</div>
        <div class="wish-body">
          <div class="wish-head">
            <span class="wish-name">${esc(o.name)}</span>
            <span class="wish-no">#${String(w.id).padStart(2, '0')} · 树位 ${w.slot + 1}</span>
            ${src}
            ${edited}
            <span class="wish-time">${esc(formatCN(w.created_at_ms, true))}</span>
          </div>
          <div class="wish-content">${content}</div>
        </div>
      </article>`;
    }).join('');
  }

  function handleExport() {
    if (!OV || !OV.revealed) { toast('元旦解封后才能导出祝福内容'); return; }
    const payload = {
      exported_at: new Date().toISOString(),
      reveal_at: OV.reveal_at,
      wishes: (OV.wishes || []).map((w) => ({
        id: w.id,
        ornament: w.ornament,
        ornament_name: (WishOrnaments.BY_ID[w.ornament] || {}).name || w.ornament,
        nickname: w.nickname || '',
        message: w.message || '',
        created_at: w.created_at,
        edited: !!w.edited,
        edit_count: w.edit_count || 0,
        updated_at: w.updated_at || null,
        source: w.source,
        invite_label: w.invite_label || '',
      })),
    };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'blessing-tree-wishes.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('祝福清单已导出为 JSON ✦');
    } catch (_) {
      toast('导出失败，请换一个浏览器试试');
    }
  }

  /* ------------------------------------------------------------------ */
  /* 事件绑定                                                            */
  /* ------------------------------------------------------------------ */
  function bind() {
    loginForm.addEventListener('submit', handleLogin);
    pwToggle.addEventListener('click', () => {
      const show = loginPassword.type === 'password';
      loginPassword.type = show ? 'text' : 'password';
      pwToggle.textContent = show ? '隐藏' : '显示';
      loginPassword.focus();
    });
    loginPassword.addEventListener('input', () => { loginError.hidden = true; });

    logoutBtn.addEventListener('click', handleLogout);
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      await loadOverview({ silent: false });
      refreshBtn.disabled = false;
      toast('已刷新 ✦');
    });
    saveBaseBtn.addEventListener('click', handleSaveBase);
    shareBase.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); handleSaveBase(); } });
    copyRegularBtn.addEventListener('click', () => handleCopy(regularLink.textContent, copyRegularBtn));
    inviteForm.addEventListener('submit', handleCreateInvite);
    inviteList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (btn) handleInviteAction(btn);
    });
    exportBtn.addEventListener('click', handleExport);
  }

  function init() {
    if (window.WishOrnaments) WishOrnaments.mountSprite();
    bind();
    tickTimer = window.setInterval(renderCountdown, 1000);
    pollTimer = window.setInterval(() => {
      if (!document.hidden && OV && !dashView.hidden) loadOverview({ silent: true });
    }, 30000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && OV && !dashView.hidden) loadOverview({ silent: true });
    });
    loadOverview({ silent: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
