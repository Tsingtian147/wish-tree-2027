/*
 * 新年祝福树 · 分享页逻辑
 * 账号（Cookie）由服务端自动创建；一个浏览器账号只能挂一条祝福，解封前可以修改自己那条。
 * 想对我说的话（祝福）在服务端加密保存；解封前公开接口不返回内容，只把本人写的那条回填给本人修改。
 */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const app = $('#app');
  const bgLayer = $('#bgLayer');
  const snowLayer = $('#snowLayer');
  const treeWrap = $('#treeWrap');
  const ornLayer = () => $('#ornLayer2d');
  const markerLayer = () => $('#slotMarker2d');
  const lockPill = $('#lockPill');
  const lockText = $('#lockText');
  const ctaBadge = $('#ctaBadge');
  const ctaTitle = $('#ctaTitle');
  const ctaSub = $('#ctaSub');
  const ctaBtn = $('#ctaBtn');
  const ctaBtnLong = $('#ctaBtnLong');
  const ctaBtnShort = $('#ctaBtnShort');
  const modeSwitch = $('#modeSwitch');
  const stageInner = $('#stageInner');
  const modeLoading = $('#modeLoading');
  const modeLoadingText = $('#modeLoadingText');
  const stageHint = $('#stageHint');
  const composer = $('#composer');
  const composerSheet = $('.composer-sheet');
  const reader = $('#reader');
  const ornGrid = $('#ornGrid');
  const pickedNote = $('#pickedNote');
  const composerEyebrow = $('#composerEyebrow');
  const composerTitle = $('#composerTitle');
  const composerLead = $('#composerLead');
  const composerTip = $('#composerTip');
  const wishForm = $('#wishForm');
  const nicknameInput = $('#nicknameInput');
  const messageInput = $('#messageInput');
  const charCount = $('#charCount');
  const formError = $('#formError');
  const submitBtn = $('#submitBtn');
  const submitBtnText = $('#submitBtnText');
  const toastEl = $('#toast');
  const readerOrn = $('#readerOrn');
  const readerOrnName = $('#readerOrnName');
  const readerMine = $('#readerMine');
  const readerMessage = $('#readerMessage');
  const readerName = $('#readerName');
  const readerTime = $('#readerTime');
  const readerNext = $('#readerNext');

  const PUBLIC_IDS = WishOrnaments.LIST.filter((o) => !o.exclusive).map((o) => o.id);
  const ALL_IDS = WishOrnaments.LIST.map((o) => o.id);

  const S = {
    loaded: false,
    revealed: false,
    submissionsOpen: true,
    capacity: 44,
    used: 0,
    wishes: [],
    me: { has_wish: false, wish_id: null, ornament: null, slot: null, invite_unlocked: false, draft: null },
    extraOrnaments: [],
    revealAtMs: 0,
    serverOffsetMs: 0,
    nicknameMax: 16,
    messageMax: 160,
    selectedOrnament: 'hotpot',
    composerMode: 'create',
    newWishId: null,
    lastSig: '',
    submitting: false,
    mode: '2d',
    readerWishId: null,
    refreshPromise: null,
    lastRevealPollAt: 0,
    pollTimer: 0,
    countdownTimer: 0,
    celebrateOnReveal: false,
  };

  let tree3d = null;
  let three3dState = 'idle'; // idle | loading | ready | failed
  let toastTimer = 0;
  let lastFocus = null;

  /* ------------------------------------------------------------------ */
  /* 小工具                                                              */
  /* ------------------------------------------------------------------ */
  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function storageSet(key, val) {
    try { window.localStorage.setItem(key, val); } catch (_) { /* ignore */ }
  }

  function formatDate(ms) {
    const d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function toast(msg, duration = 2800) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-show'), duration);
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
      const err = new Error('网络好像断开了，请检查一下再试');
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

  /* ------------------------------------------------------------------ */
  /* 初始化                                                              */
  /* ------------------------------------------------------------------ */
  function buildSnow() {
    let seed = 424242;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const n = 26;
    let html = '';
    for (let i = 0; i < n; i++) {
      const x = (rnd() * 100).toFixed(1);
      const s = (2.6 + rnd() * 4.2).toFixed(1);
      const d = (11 + rnd() * 13).toFixed(1);
      const delay = (-rnd() * 22).toFixed(1);
      const o = (0.32 + rnd() * 0.5).toFixed(2);
      const drift = ((rnd() - 0.4) * 70).toFixed(0);
      html += `<i style="--x:${x}%;--s:${s}px;--d:${d}s;--delay:${delay}s;--o:${o};--drift:${drift}px"></i>`;
    }
    snowLayer.innerHTML = html;
  }

  function init() {
    WishOrnaments.mountSprite();
    buildSnow();
    bgLayer.innerHTML = WishScene.buildBackgroundSVG();
    treeWrap.innerHTML = WishScene.buildTreeSVG();
    bindEvents();
    updateCharCount();

    const pref = storageGet('wish_mode');
    if (pref === '3d') {
      setMode('3d', { silent: true, initial: true });
    }

    updateCountdown();
    loadSession();
    S.pollTimer = window.setInterval(pollState, 25000);
    S.countdownTimer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pollState();
    });
  }

  async function loadSession() {
    const params = new URLSearchParams(window.location.search);
    const from = params.get('from');
    try {
      const data = await api('/api/session' + (from ? ('?from=' + encodeURIComponent(from)) : ''));
      if (from) {
        // 绑定完成后把 from 从地址栏去掉，让专属链接看起来和普通链接一样
        params.delete('from');
        const qs = params.toString();
        try {
          window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
        } catch (_) { /* ignore */ }
      }
      S.celebrateOnReveal = false;
      applyState(data, { initial: true });
    } catch (err) {
      S.loaded = false;
      app.dataset.ready = 'false';
      lockText.textContent = '连接失败 · 请刷新页面重试';
      setCta({
        title: '祝福树走丢了',
        sub: '没能连上服务器，检查一下网络再刷新试试',
        btnLong: '重新加载', btnShort: '重试', action: 'reload', gold: false, badge: 'seal',
      });
      hideStageHint();
      showToast(err && err.message ? err.message : '连接祝福树失败');
    }
  }

  async function pollState(force = false) {
    if (document.hidden && !force) return;
    if (S.refreshPromise) return S.refreshPromise;
    if (!S.loaded) {
      try { await loadSession(); } catch (_) { /* loadSession 内部已处理 */ }
      return;
    }
    S.refreshPromise = (async () => {
      try {
        const data = await api('/api/wishes');
        applyState(data, { fromPoll: true });
      } catch (_) {
        /* 静默失败，等下一次轮询 */
      } finally {
        S.refreshPromise = null;
      }
    })();
    return S.refreshPromise;
  }

  function stateSignature(d) {
    const wishes = (d.wishes || []).map((w) => [
      w.id, w.slot, w.ornament, w.mine ? 1 : 0, w.edited ? 1 : 0, w.updated_at_ms || 0,
      d.revealed ? (w.message || '') : '', d.revealed ? (w.nickname || '') : '',
    ]);
    const draft = d.me && d.me.draft
      ? [d.me.draft.ornament, d.me.draft.nickname, d.me.draft.message, d.me.draft.edited ? 1 : 0, d.me.draft.edit_count || 0]
      : null;
    return JSON.stringify([
      d.revealed, d.submissions_open, d.used, d.capacity, d.me && d.me.has_wish,
      d.me && d.me.ornament, d.me && d.me.slot, d.extra_ornaments, draft, wishes,
    ]);
  }

  function applyState(data, opts = {}) {
    const wasRevealed = S.revealed;
    S.loaded = true;
    S.serverOffsetMs = data.server_now_ms - Date.now();
    S.revealAtMs = data.reveal_at_ms;
    S.capacity = data.capacity;
    S.used = data.used;
    S.revealed = !!data.revealed;
    S.submissionsOpen = !!data.submissions_open;
    S.wishes = Array.isArray(data.wishes) ? data.wishes : [];
    S.me = data.me || S.me;
    S.extraOrnaments = Array.isArray(data.extra_ornaments) ? data.extra_ornaments : [];
    if (data.nickname_max) S.nicknameMax = data.nickname_max;
    if (data.message_max) S.messageMax = data.message_max;
    if (opts.newWishId) S.newWishId = opts.newWishId;

    app.dataset.ready = 'true';
    app.dataset.revealed = S.revealed ? 'true' : 'false';
    nicknameInput.maxLength = S.nicknameMax;
    messageInput.maxLength = S.messageMax;
    updateCharCount();

    const sig = stateSignature(data);
    const changed = sig !== S.lastSig;
    S.lastSig = sig;

    if (opts.initial || changed) {
      renderAll();
      if (!composer.hidden) {
        const shouldClose = S.revealed || (S.composerMode === 'edit'
          ? !S.me.has_wish
          : (S.me.has_wish || S.used >= S.capacity));
        if (shouldClose) closeModal('composer');
        else renderOrnGrid();
      }
      if (!reader.hidden && S.readerWishId) {
        const w = S.wishes.find((x) => x.id === S.readerWishId);
        if (!w || !S.revealed) closeModal('reader');
      }
    } else {
      updateCountdown();
    }

    if (S.newWishId) {
      window.setTimeout(() => { S.newWishId = null; }, 1600);
    }

    if (S.revealed && !wasRevealed && !opts.initial) {
      celebrate();
      if (S.celebrateOnReveal) S.celebrateOnReveal = false;
    }
    if (S.revealed) S.celebrateOnReveal = false;
  }

  function renderAll() {
    render2D();
    renderCta();
    updateCountdown();
    updateStageHint();
    sync3D();
  }

  /* ------------------------------------------------------------------ */
  /* 倒计时                                                              */
  /* ------------------------------------------------------------------ */
  function tick() {
    updateCountdown();
    if (!S.loaded || S.revealed || !S.revealAtMs) return;
    const now = Date.now() + S.serverOffsetMs;
    if (now >= S.revealAtMs && Date.now() - S.lastRevealPollAt > 4000) {
      S.lastRevealPollAt = Date.now();
      pollState(true);
    }
  }

  function updateCountdown() {
    if (!S.loaded) return;
    if (S.revealed) {
      lockText.textContent = '新年快乐 · 祝福已经全部拆开';
      lockPill.classList.remove('is-urgent');
      return;
    }
    const remain = Math.max(0, S.revealAtMs - (Date.now() + S.serverOffsetMs));
    const days = Math.floor(remain / 86400000);
    const hours = Math.floor((remain % 86400000) / 3600000);
    const mins = Math.floor((remain % 3600000) / 60000);
    const secs = Math.floor((remain % 60000) / 1000);
    if (remain <= 0) {
      lockText.textContent = '元旦到啦 · 正在拆开祝福…';
      lockPill.classList.add('is-urgent');
    } else if (days >= 1) {
      lockText.textContent = `祝福先保密 · 还有 ${days} 天 ${String(hours).padStart(2, '0')} 时一起拆开`;
      lockPill.classList.toggle('is-urgent', remain < 3600000);
    } else {
      lockText.textContent = `祝福先保密 · ${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} 后一起拆开`;
      lockPill.classList.add('is-urgent');
    }
  }

  /* ------------------------------------------------------------------ */
  /* 底部卡片                                                            */
  /* ------------------------------------------------------------------ */
  function setBadge(kind, ornamentId) {
    if (kind === 'orn' && ornamentId) {
      ctaBadge.className = 'cta-badge has-orn';
      ctaBadge.innerHTML = WishOrnaments.icon(ornamentId) + '<span class="badge-check">✓</span>';
    } else {
      ctaBadge.className = 'cta-badge';
      ctaBadge.innerHTML = '<span class="seal-char">福</span>';
    }
  }

  function setCta({ title, sub, btnLong, btnShort, action, gold, disabled, badge, ornament }) {
    ctaTitle.textContent = title;
    ctaSub.textContent = sub;
    setBadge(badge || 'seal', ornament);
    if (!btnLong || !action) {
      ctaBtn.hidden = true;
      ctaBtn.dataset.action = '';
      ctaBtn.disabled = true;
      return;
    }
    ctaBtn.hidden = false;
    ctaBtn.disabled = !!disabled;
    ctaBtn.dataset.action = action;
    ctaBtn.classList.toggle('is-gold', !!gold);
    ctaBtnLong.textContent = btnLong;
    ctaBtnShort.textContent = btnShort || btnLong;
  }

  function renderCta() {
    if (!S.loaded) return;
    if (S.revealed) {
      if (S.wishes.length === 0) {
        setCta({
          title: '新年快乐！树上还没有祝福',
          sub: '这一年的祝福树安安静静，等明年再一起来挂吧',
          action: '', badge: 'seal',
        });
      } else {
        setCta({
          title: `新年快乐！${S.wishes.length} 条祝福已拆开`,
          sub: '点开挂件，读读大家写给你的祝福',
          btnLong: '拆一条祝福', btnShort: '拆祝福', action: 'read', gold: true, badge: 'seal',
        });
      }
      return;
    }
    if (S.me.has_wish) {
      const edited = !!(S.me.draft && S.me.draft.edited);
      setCta({
        title: '你的祝福已经挂上树啦',
        sub: edited
          ? '已修改 · 解封前可继续改'
          : '已封存 · 解封前可随时修改',
        btnLong: '修改我的祝福', btnShort: '修改祝福', action: 'edit', gold: true, badge: 'orn', ornament: S.me.ornament,
      });
      return;
    }
    if (S.used >= S.capacity) {
      setCta({
        title: '祝福树已经挂满啦',
        sub: '谢谢每一份心意，元旦一起拆开',
        action: '', badge: 'seal',
      });
      return;
    }
    setCta({
      title: '挑个挂件，写句想说的话',
      sub: '祝福已封存，元旦 00:00 一起拆开',
      btnLong: '挂上我的祝福', btnShort: '挂祝福', action: 'add', gold: false, badge: 'seal',
    });
  }

  function handleCtaClick() {
    const action = ctaBtn.dataset.action;
    if (!action) return;
    if (action === 'reload') { window.location.reload(); return; }
    if (action === 'add') { openComposer(); return; }
    if (action === 'edit') { openEditComposer(); return; }
    if (action === 'findMine') { highlightMine(); return; }
    if (action === 'read') { openNextReader(); }
  }

  function highlightMine() {
    const mine = S.wishes.find((w) => w.mine);
    if (!mine) { toast('你的祝福正在树上发光，仔细看看 ✦'); return; }
    if (S.mode === '3d' && tree3d && three3dState === 'ready') {
      tree3d.pulseWish(mine.id);
    } else {
      const el = ornLayer() && ornLayer().querySelector(`.orn2d[data-wish-id="${mine.id}"]`);
      if (el) {
        el.classList.remove('is-pulse');
        void el.getBoundingClientRect();
        el.classList.add('is-pulse');
        window.setTimeout(() => el.classList.remove('is-pulse'), 2300);
      }
    }
    const o = WishOrnaments.BY_ID[mine.ornament] || { name: '挂件' };
    if (!S.revealed) toast(`这是你挂的「${o.name}」✦ 点下方“修改祝福”可以改内容`, 3400);
    else toast(`你的「${o.name}」正在树上发光 ✦`);
  }

  /* ------------------------------------------------------------------ */
  /* 2D 渲染                                                             */
  /* ------------------------------------------------------------------ */
  function ornamentAria(wish) {
    const o = WishOrnaments.BY_ID[wish.ornament] || { name: '挂件' };
    if (!S.revealed) {
      return wish.mine
        ? `${o.name}挂件，这是你挂的祝福，解封前可以修改`
        : `${o.name}挂件，祝福封存中，元旦 00:00 拆开`;
    }
    return `读一读${wish.nickname || '一位朋友'}写给你的祝福，挂件：${o.name}`;
  }

  function render2D() {
    const layer = ornLayer();
    const marker = markerLayer();
    if (!layer || !marker) return;
    const slots = WishScene.SLOTS;
    const sorted = S.wishes.slice().sort((a, b) => {
      const sa = slots[a.slot] || { y: 0 }, sb = slots[b.slot] || { y: 0 };
      return sa.y - sb.y;
    });
    let html = '';
    sorted.forEach((wish) => {
      const slot = slots[wish.slot];
      const o = WishOrnaments.BY_ID[wish.ornament];
      if (!slot || !o) return;
      const size = slot.size;
      const pivotY = slot.y - size * 0.42;
      const cls = ['orn2d'];
      if (wish.mine) cls.push('is-mine');
      if (S.newWishId === wish.id) cls.push('is-new');
      const dur = (4.3 + ((wish.id * 0.37) % 2.2)).toFixed(2);
      const delay = (-(((wish.id * 0.73) % 4.5))).toFixed(2);
      html += `<g class="${cls.join(' ')}" transform="translate(${slot.x} ${pivotY})" data-wish-id="${wish.id}" data-slot="${wish.slot}" role="button" tabindex="0" aria-label="${ornamentAria(wish)}">
        <g class="orn2d-swing" style="--dur:${dur}s;--delay:${delay}s">
          <g class="orn-pop">
            <g transform="rotate(${slot.rot})">
              <g class="orn-icon-wrap">
                <svg x="${-size / 2}" y="${-size * 0.0792}" width="${size}" height="${size}" viewBox="0 0 120 120" overflow="visible" aria-hidden="true" focusable="false"><use href="#orn-${wish.ornament}"></use></svg>
              </g>
            </g>
          </g>
          ${wish.mine ? `<g transform="translate(0 ${size * 0.86}) rotate(-3)">
            <rect x="-21" y="-11" width="42" height="22" rx="11" fill="#fff4da" stroke="#2c2338" stroke-width="2.6"/>
            <text x="0" y="4.6" text-anchor="middle" font-size="12.5" font-weight="700" fill="#1d2b4d" font-family="WenKai, KaiTi, STKaiti, sans-serif">我的</text>
          </g>` : ''}
        </g>
      </g>`;
    });
    layer.innerHTML = html;

    // 空位标记
    let mHtml = '';
    if (S.submissionsOpen && S.used < S.capacity) {
      const nextSlot = WishScene.nextFreeSlot(S.wishes.map((w) => w.slot));
      if (nextSlot !== null && nextSlot !== undefined) {
        const slot = slots[nextSlot];
        if (slot) {
          const size = slot.size;
          const r = size * 0.43;
          mHtml = `<g class="slot-marker" data-action="add" transform="translate(${slot.x} ${slot.y})" role="button" tabindex="0" aria-label="挂一条新年祝福">
            <circle class="marker-halo" r="${size * 0.68}" fill="rgba(255,214,120,.22)"/>
            <g class="marker-ring">
              <circle class="marker-core" r="${r}" fill="rgba(8,22,50,.48)" stroke="#ffe6a8" stroke-width="3.4" stroke-dasharray="7 7" stroke-linecap="round"/>
              <path d="M${-r * 0.38} 0 H${r * 0.38} M0 ${-r * 0.38} V${r * 0.38}" fill="none" stroke="#fff3cd" stroke-width="5.4" stroke-linecap="round"/>
            </g>
            <text x="0" y="${size * 0.8}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff4da" stroke="#0b1d42" stroke-width="4.6" paint-order="stroke" stroke-linejoin="round" font-family="WenKai, KaiTi, STKaiti, sans-serif">挂这里</text>
          </g>`;
        }
      }
    }
    marker.innerHTML = mHtml;
  }

  function handleMarkerClick() {
    if (!S.loaded) { toast('还在连接祝福树，稍等一下'); return; }
    openComposer();
  }

  function handleOrnamentClick(wishId) {
    if (!S.revealed) {
      const wish = S.wishes.find((w) => w.id === wishId);
      if (wish && wish.mine) {
        highlightMine();
        return;
      }
      toast('这条祝福还封存着，元旦 00:00 一起拆开');
      return;
    }
    openReader(wishId);
  }

  /* ------------------------------------------------------------------ */
  /* 写祝福面板                                                          */
  /* ------------------------------------------------------------------ */
  function availableOrnaments() {
    return WishOrnaments.LIST
      .filter((o) => !o.exclusive || S.extraOrnaments.includes(o.id))
      .map((o) => o.id);
  }

  function renderOrnGrid() {
    const avail = availableOrnaments();
    if (!avail.includes(S.selectedOrnament)) S.selectedOrnament = avail[0] || 'hotpot';
    ornGrid.innerHTML = avail.map((id) => {
      const o = WishOrnaments.BY_ID[id];
      const sel = id === S.selectedOrnament;
      return `<button type="button" class="orn-option${sel ? ' is-selected' : ''}" data-orn="${id}" role="radio" aria-checked="${sel ? 'true' : 'false'}" aria-label="${o.name}：${o.tagline}">
        ${WishOrnaments.icon(id)}
        <span class="orn-name">${o.name}</span>
      </button>`;
    }).join('');
    updatePickedNote();
  }

  function updatePickedNote() {
    const o = WishOrnaments.BY_ID[S.selectedOrnament];
    if (!o) { pickedNote.textContent = ''; return; }
    pickedNote.innerHTML = `<span class="pn-star">✦</span> 已选挂件：<b>${o.name}</b> · ${o.tagline}`;
  }

  function selectOrnament(id) {
    if (!WishOrnaments.BY_ID[id]) return;
    if (!availableOrnaments().includes(id)) return;
    S.selectedOrnament = id;
    $$('.orn-option', ornGrid).forEach((btn) => {
      const on = btn.dataset.orn === id;
      btn.classList.toggle('is-selected', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    updatePickedNote();
  }

  function updateCharCount() {
    if (!charCount) return;
    const max = S.messageMax || 160;
    const len = Array.from(messageInput.value || '').length;
    charCount.textContent = `${len} / ${max}`;
    charCount.classList.toggle('is-near', len >= Math.floor(max * 0.9));
  }

  function showFormError(msg) {
    formError.textContent = msg;
    formError.hidden = false;
  }
  function hideFormError() {
    formError.hidden = true;
    formError.textContent = '';
  }

  const COMPOSER_COPY = {
    create: {
      eyebrow: '<span>✦</span> 挂一条新年祝福 <span>✦</span>',
      title: '挑个挂件，写句想对我说的话',
      lead: '挂件会替你挂在祝福树上，想对我说的话会加密封存，元旦 00:00 才能一起拆开。',
      tip: '每个浏览器只能挂一条祝福，解封前可以随时修改；想对我说的话会加密保存，到点自动解封。',
      submit: '挂上祝福树',
      loading: '正在挂上…',
    },
    edit: {
      eyebrow: '<span>✦</span> 修改我的祝福 <span>✦</span>',
      title: '修改已经挂上的祝福',
      lead: '挂件和想对我说的话都可以改，树上的位置不变；改好后元旦 00:00 一起拆开。',
      tip: '解封前可以反复修改，树上的位置不变；祝福仍会加密保存，到点自动解封。',
      submit: '保存修改',
      loading: '正在保存…',
    },
  };

  function applyComposerModeCopy() {
    const c = COMPOSER_COPY[S.composerMode] || COMPOSER_COPY.create;
    composerEyebrow.innerHTML = c.eyebrow;
    composerTitle.textContent = c.title;
    composerLead.textContent = c.lead;
    composerTip.textContent = c.tip;
    submitBtnText.textContent = S.submitting ? c.loading : c.submit;
  }

  function setSubmitLoading(loading) {
    S.submitting = loading;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    const c = COMPOSER_COPY[S.composerMode] || COMPOSER_COPY.create;
    submitBtnText.textContent = loading ? c.loading : c.submit;
  }

  function openComposer() {
    if (!S.loaded) { toast('还在连接祝福树，稍等一下'); return; }
    if (S.revealed || !S.submissionsOpen) {
      toast('祝福树已经解封啦，点树上的挂件读祝福吧');
      return;
    }
    if (S.me.has_wish) {
      toast('你已经挂过一条祝福啦，点下方“修改祝福”可以改内容', 3400);
      return;
    }
    if (S.used >= S.capacity) {
      toast('祝福树已经挂满啦，谢谢你的心意');
      return;
    }
    S.composerMode = 'create';
    applyComposerModeCopy();
    hideFormError();
    setSubmitLoading(false);
    renderOrnGrid();
    if (composerSheet) composerSheet.scrollTop = 0;
    openModal('composer');
  }

  function openEditComposer() {
    if (!S.loaded) { toast('还在连接祝福树，稍等一下'); return; }
    if (S.revealed || !S.submissionsOpen) {
      toast('祝福树已经解封啦，不能再修改了');
      return;
    }
    if (!S.me.has_wish) { openComposer(); return; }
    const draft = S.me.draft;
    if (!draft) {
      toast('没有找到你挂的祝福，刷新一下再试');
      pollState(true);
      return;
    }
    S.composerMode = 'edit';
    applyComposerModeCopy();
    S.selectedOrnament = draft.ornament;
    nicknameInput.value = draft.nickname || '';
    messageInput.value = draft.message || '';
    updateCharCount();
    hideFormError();
    setSubmitLoading(false);
    renderOrnGrid();
    if (composerSheet) composerSheet.scrollTop = 0;
    openModal('composer');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (S.submitting) return;
    const ornament = S.selectedOrnament;
    const nickname = nicknameInput.value.trim();
    const message = messageInput.value.trim();
    if (!ornament || !availableOrnaments().includes(ornament)) {
      showFormError('先选一个喜欢的挂件吧');
      return;
    }
    if (!message) {
      showFormError('还没有写祝福呢，写一句想对我说的话吧');
      messageInput.focus();
      return;
    }
    if (Array.from(message).length > S.messageMax) {
      showFormError(`祝福最多写 ${S.messageMax} 个字`);
      return;
    }
    if (Array.from(nickname).length > S.nicknameMax) {
      showFormError(`称呼最多 ${S.nicknameMax} 个字`);
      return;
    }
    hideFormError();
    setSubmitLoading(true);
    const isEdit = S.composerMode === 'edit';
    try {
      const res = await api('/api/wish', {
        method: isEdit ? 'PATCH' : 'POST',
        body: { ornament, nickname, message },
      });
      setSubmitLoading(false);
      const newId = res.wish ? res.wish.id : (S.me.wish_id || null);
      if (isEdit) {
        closeModal('composer');
        S.newWishId = newId;
        applyState(res.state, { newWishId: newId });
        toast('祝福已经改好啦，元旦 00:00 一起拆开 ✦', 3200);
        return;
      }
      messageInput.value = '';
      nicknameInput.value = '';
      updateCharCount();
      closeModal('composer');
      applyState(res.state, { newWishId: newId });
      celebrate();
      toast('祝福已经挂上树啦，元旦 00:00 一起拆开 ✦', 3200);
    } catch (err) {
      setSubmitLoading(false);
      const code = err && err.code;
      if (isEdit) {
        if (code === 'NEED_SESSION') {
          showFormError('登录状态丢失了，请再点一次“保存修改”试试');
          try { await loadSession(); } catch (_) { /* ignore */ }
        } else if (code === 'SUBMISSIONS_CLOSED' || code === 'NO_WISH') {
          closeModal('composer');
          toast(err.message || '祝福树已经解封啦，不能再修改了');
          await pollState(true);
        } else if (code === 'INVALID_ORNAMENT') {
          showFormError(err.message || '这个挂件现在不能选，换一个试试');
          await pollState(true);
          renderOrnGrid();
        } else {
          showFormError(err && err.message ? err.message : '没有保存成功，请稍后再试');
        }
        return;
      }
      if (code === 'ALREADY_SUBMITTED') {
        closeModal('composer');
        toast('你已经挂过一条祝福啦，把机会留给其他朋友吧');
        await pollState(true);
      } else if (code === 'NEED_SESSION') {
        showFormError('登录状态丢失了，请再点一次“挂上祝福树”试试');
        try { await loadSession(); } catch (_) { /* ignore */ }
      } else if (code === 'TREE_FULL' || code === 'SUBMISSIONS_CLOSED') {
        closeModal('composer');
        toast(err.message || '祝福树已经挂满啦');
        await pollState(true);
      } else if (code === 'INVALID_ORNAMENT') {
        showFormError(err.message || '这个挂件现在不能选，换一个试试');
        await pollState(true);
        renderOrnGrid();
      } else {
        showFormError(err && err.message ? err.message : '没有挂上去，请稍后再试');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 拆祝福卡片                                                          */
  /* ------------------------------------------------------------------ */
  function openReader(wishId) {
    const wish = S.wishes.find((w) => w.id === wishId);
    if (!wish) return;
    if (!S.revealed) {
      toast('这条祝福还封存着，元旦 00:00 一起拆开');
      return;
    }
    const o = WishOrnaments.BY_ID[wish.ornament] || { name: '挂件', tagline: '' };
    S.readerWishId = wish.id;
    readerOrn.innerHTML = WishOrnaments.icon(wish.ornament);
    readerOrnName.textContent = o.tagline ? `${o.name} · ${o.tagline}` : o.name;
    readerMine.hidden = !wish.mine;
    readerMessage.textContent = wish.message || '（这条祝福是空白的）';
    readerName.textContent = wish.nickname || '一位朋友';
    readerTime.textContent = (wish.edited && wish.updated_at_ms)
      ? `修改于 ${formatDate(wish.updated_at_ms)}`
      : `${formatDate(wish.created_at_ms)} 挂上`;
    readerNext.hidden = S.wishes.length <= 1;
    openModal('reader');
  }

  function openNextReader() {
    if (!S.revealed || !S.wishes.length) {
      if (!S.wishes.length) toast('树上还没有祝福呢');
      return;
    }
    if (S.readerWishId && !reader.hidden) {
      const others = S.wishes.filter((w) => w.id !== S.readerWishId);
      if (!others.length) { toast('树上只有这一条祝福哦'); return; }
      const next = others[Math.floor(Math.random() * others.length)];
      openReader(next.id);
      return;
    }
    const pool = S.wishes;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openReader(pick.id);
  }

  /* ------------------------------------------------------------------ */
  /* 弹层管理                                                            */
  /* ------------------------------------------------------------------ */
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    window.clearTimeout(toastTimer);
    toastEl.classList.remove('is-show');
    lastFocus = document.activeElement;
    m.hidden = false;
    if (id === 'composer' && composerSheet) composerSheet.scrollTop = 0;
    document.body.classList.add('modal-open');
    const focusTarget = m.querySelector('.sheet-close') || m.querySelector('button');
    window.setTimeout(() => {
      if (focusTarget && !m.hidden) {
        try { focusTarget.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
      }
    }, 80);
  }

  function closeModal(id) {
    const m = document.getElementById(id);
    if (!m || m.hidden) return;
    m.hidden = true;
    if (composer.hidden && reader.hidden) document.body.classList.remove('modal-open');
    if (id === 'reader') S.readerWishId = null;
    if (lastFocus && document.contains(lastFocus)) {
      try { lastFocus.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
    }
  }

  function trapFocus(e) {
    if (e.key !== 'Tab') return;
    const open = !reader.hidden ? reader : (!composer.hidden ? composer : null);
    if (!open) return;
    const focusables = $$('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])', open)
      .filter((el) => !el.disabled && !el.hidden && el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3D 模式                                                             */
  /* ------------------------------------------------------------------ */
  function build3DState() {
    return {
      wishes: S.wishes,
      used: S.used,
      capacity: S.capacity,
      submissionsOpen: S.submissionsOpen,
      me: S.me,
    };
  }

  function sync3D() {
    if (tree3d && three3dState === 'ready') {
      tree3d.setState(build3DState());
    }
  }

  function updateModeTabs() {
    $$('.mode-btn', modeSwitch).forEach((btn) => {
      const on = btn.dataset.mode === S.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    modeSwitch.dataset.mode = S.mode;
  }

  function updateStageHint() {
    if (!S.loaded) { hideStageHint(); return; }
    let text = '';
    if (S.mode === '3d') {
      if (S.revealed && S.wishes.length) text = '拖动转一转 · 点挂件读祝福';
      else if (S.me.has_wish) text = '拖动转一转 · 点挂件找自己的祝福';
      else text = '拖动转一转 · 点 + 挂个祝福';
    } else if (S.revealed && S.wishes.length) {
      text = '点一点挂件，读一读祝福';
    }
    if (text) {
      stageHint.textContent = text;
      stageHint.classList.add('is-visible');
    } else {
      hideStageHint();
    }
  }
  function hideStageHint() {
    stageHint.classList.remove('is-visible');
  }

  function setMode(mode, opts = {}) {
    const silent = !!opts.silent;
    if (mode === '3d') {
      if (three3dState === 'failed') {
        if (!silent) toast('这台设备暂时画不出立体树，先看手绘版吧');
        return;
      }
      S.mode = '3d';
      app.dataset.mode = '3d';
      updateModeTabs();
      storageSet('wish_mode', '3d');
      const btn3d = modeSwitch.querySelector('[data-mode="3d"]');
      if (btn3d) btn3d.classList.remove('is-disabled');

      if (!tree3d) {
        three3dState = 'loading';
        modeLoading.hidden = false;
        modeLoadingText.textContent = '正在搭建立体祝福树…';
        tree3d = WishTree3D.create($('#tree3d'), {
          onOrnamentClick: handleOrnamentClick,
          onAddClick: handleMarkerClick,
        });
        tree3d.ready.then(() => {
          three3dState = 'ready';
          modeLoading.hidden = true;
          if (tree3d) {
            tree3d.setState(build3DState());
            tree3d.resize();
            if (S.mode === '3d') tree3d.start();
          }
        }).catch((err) => {
          three3dState = 'failed';
          tree3d = null;
          modeLoading.hidden = true;
          const b = modeSwitch.querySelector('[data-mode="3d"]');
          if (b) { b.classList.add('is-disabled'); b.title = '当前设备不支持 WebGL 3D'; }
          if (S.mode === '3d') {
            S.mode = '2d';
            app.dataset.mode = '2d';
            updateModeTabs();
            storageSet('wish_mode', '2d');
          }
          if (!silent) toast('这台设备暂时画不出立体树，先看手绘版吧');
          if (window.console && console.warn) console.warn('3D 模式初始化失败：', err);
          updateStageHint();
        });
      } else if (three3dState === 'ready') {
        modeLoading.hidden = true;
        tree3d.setState(build3DState());
        tree3d.resize();
        tree3d.start();
      } else if (three3dState === 'loading') {
        modeLoading.hidden = false;
        modeLoadingText.textContent = '正在搭建立体祝福树…';
      }
    } else {
      S.mode = '2d';
      app.dataset.mode = '2d';
      updateModeTabs();
      storageSet('wish_mode', '2d');
      modeLoading.hidden = true;
      if (tree3d) tree3d.stop();
    }
    updateStageHint();
  }

  /* ------------------------------------------------------------------ */
  /* 庆祝粒子                                                            */
  /* ------------------------------------------------------------------ */
  function celebrate() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);
    const colors = ['#ffd36b', '#ff7a5c', '#e5483d', '#7fe0d4', '#fff3c4', '#8fb8ff'];
    const cx = w / 2, cy = Math.min(h * 0.4, 380);
    const parts = [];
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 8.5;
      parts.push({
        x: cx + (Math.random() - 0.5) * 46, y: cy + (Math.random() - 0.5) * 32,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3.2,
        g: 0.14 + Math.random() * 0.1,
        size: 4 + Math.random() * 6.5,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length], shape: i % 3 === 0 ? 'star' : 'rect',
      });
    }
    const start = performance.now();
    function draw(now) {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      const alpha = Math.max(0, 1 - t / 1.9);
      if (alpha > 0) alive = true;
      parts.forEach((p) => {
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= 0.992; p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        } else {
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 === 0 ? p.size * 0.72 : p.size * 0.3;
            const ang = (k * Math.PI) / 4;
            const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      });
      if (alive && t < 2.2) requestAnimationFrame(draw);
      else canvas.remove();
    }
    requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------ */
  /* 事件绑定                                                            */
  /* ------------------------------------------------------------------ */
  function bindEvents() {
    ctaBtn.addEventListener('click', handleCtaClick);

    modeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-btn');
      if (!btn) return;
      if (btn.classList.contains('is-disabled')) {
        toast('这台设备暂时画不出立体树，先看手绘版吧');
        return;
      }
      const mode = btn.dataset.mode;
      if (mode !== S.mode) setMode(mode);
    });

    // 2D 树上的点击 / 键盘
    treeWrap.addEventListener('click', (e) => {
      const marker = e.target.closest('.slot-marker');
      if (marker) { handleMarkerClick(); return; }
      const orn = e.target.closest('.orn2d');
      if (orn) handleOrnamentClick(Number(orn.dataset.wishId));
    });
    treeWrap.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const marker = e.target.closest('.slot-marker');
      if (marker) { e.preventDefault(); handleMarkerClick(); return; }
      const orn = e.target.closest('.orn2d');
      if (orn) { e.preventDefault(); handleOrnamentClick(Number(orn.dataset.wishId)); }
    });

    // 挂件选择
    ornGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.orn-option');
      if (btn) selectOrnament(btn.dataset.orn);
    });

    messageInput.addEventListener('input', () => {
      updateCharCount();
      if (!formError.hidden) hideFormError();
    });
    nicknameInput.addEventListener('input', () => {
      if (!formError.hidden) hideFormError();
    });
    wishForm.addEventListener('submit', handleSubmit);

    // 弹层关闭
    [composer, reader].forEach((m) => {
      m.addEventListener('click', (e) => {
        const closer = e.target.closest('[data-close]');
        if (closer) closeModal(closer.dataset.close);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!reader.hidden) { closeModal('reader'); return; }
        if (!composer.hidden) { closeModal('composer'); return; }
      }
      trapFocus(e);
    });

    readerNext.addEventListener('click', openNextReader);

    // 3D 尺寸变化
    window.addEventListener('resize', () => {
      if (tree3d && S.mode === '3d') tree3d.resize();
    });
    window.addEventListener('orientationchange', () => {
      window.setTimeout(() => { if (tree3d && S.mode === '3d') tree3d.resize(); }, 260);
    });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        if (tree3d && S.mode === '3d') tree3d.resize();
      });
      ro.observe(stageInner);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
