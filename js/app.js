/* 말로일기 v2 · 화면
   같은 파일을 팝업(빠른 기록) · 사이드패널(이어 쓰기) · 전체 탭(달력·사진 다시 보기) · iPhone 웹이 함께 쓴다. */
(() => {
  'use strict';
  const M = window.MalloModel, S = window.MalloStore, F = window.MalloFaces;
  const root = document.documentElement;
  const hasChrome = typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id);
  const surface = root.dataset.surface || (hasChrome ? 'tab' : 'web');
  root.dataset.surface = surface;
  const isPopup = surface === 'popup';
  const API_ROOT = location.protocol === 'chrome-extension:' ? 'http://127.0.0.1:47821/api/' : new URL('api/', location.href).href;
  const ACTIVE_WINDOW = 30 * 60 * 1000;
  const LS = {scene: 'mallo.h.scene', current: 'mallo.h.current', draft: 'mallo.h.draft'};
  const VIEWS = ['today', 'calendar', 'insights', 'settings'];
  const BASIC_QUESTIONS = [
    '그 순간 몸은 어떤 느낌이었나요?',
    '오늘 이 장면에 이름을 붙인다면 뭐라고 부를까요?',
    '그때 곁에 누가 있었나요? 혹은 누가 있었으면 했나요?',
    '며칠 뒤의 나에게 이 기록에서 하나만 전한다면요?',
    '그 일이 있기 직전과 직후, 마음이 어떻게 달랐나요?'
  ];

  /* ---------- 작은 도구 ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'value') el.value = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false && kid !== '') el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  // replaceChildren은 배열을 펼치지 않고 null도 "null" 글자로 넣는다. 화면 갈아 끼우기는 이 함수로 한다.
  function fill(el, ...kids) {
    el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== '').map(k => k.nodeType ? k : document.createTextNode(String(k))));
    return el;
  }
  const circ =(x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const ICONS = {
    mic: 'M12 14.5a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5.5a3 3 0 0 0 3 3ZM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20M9 20h6',
    pen: 'M4.5 19.5h4l10-10-4-4-10 10v4ZM13 7l4 4',
    calendar: 'M5 6.5h14v13H5zM5 10.5h14M9 4.5v4M15 4.5v4',
    panel: 'M4 5.5h16v13H4zM14.5 5.5v13',
    external: 'M13.5 4.5h6v6M19.5 4.5l-8 8M17.5 13.5v6h-13v-13h6',
    info: circ(12, 12, 8.5) + 'M12 11v5.5M12 7.8v.4',
    photo: 'M4.5 7.5h3l1.8-2.2h5.4l1.8 2.2h3v11.5h-15z' + circ(12, 12.8, 3.4),
    undo: 'M9 6.5 5 10.5l4 4M5 10.5h9.5a4.5 4.5 0 0 1 0 9H12',
    plus: 'M12 5v14M5 12h14',
    search: circ(10.8, 10.8, 6) + 'M15.4 15.4l4.6 4.6',
    close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    today: 'M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.5 1.5M16.5 16.5 18 18M6 18l1.5-1.5M16.5 7.5 18 6' + circ(12, 12, 3.8),
    chart: 'M5 19.5v-7M10 19.5V6M15 19.5v-10M20 19.5v-4M3.5 19.5h18',
    sliders: 'M4.5 7.5h9M18.5 7.5h1M4.5 16.5h3M11.5 16.5h8' + circ(16, 7.5, 2.3) + circ(9.5, 16.5, 2.3),
    chevronL: 'M14.5 6l-6 6 6 6', chevronR: 'M9.5 6l6 6-6 6',
    check: 'M5.5 12.5l4.2 4.2 8.8-9.4',
    question: circ(12, 12, 8.5) + 'M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4M12 16.6v.4',
    trash: 'M5 7h14M9.5 7V5h5v2M7 7l.8 12h8.4L17 7',
    pin: 'M12 20s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10Z' + circ(12, 10, 2),
    copy: 'M9 9h10v10H9zM5 15V5h10',
    sparkle: 'M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M7 17l2-2M15 9l2-2'
  };
  function icon(name, size) {
    const s = size || 18;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', s); svg.setAttribute('height', s);
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); svg.setAttribute('class', 'icon');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICONS[name]); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.7'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    svg.append(p);
    return svg;
  }
  const fmt = {
    full: new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: 'long', day: 'numeric', weekday: 'long'}),
    day: new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', weekday: 'long'}),
    short: new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric'}),
    month: new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: 'long'}),
    time: new Intl.DateTimeFormat('ko-KR', {hour: 'numeric', minute: '2-digit'})
  };
  const dayText = key => fmt.day.format(M.dateOf(key));
  const timeText = ms => (ms ? fmt.time.format(new Date(ms)) : '');
  const lsGet = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const lsSet = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const lsDel = key => { try { localStorage.removeItem(key); } catch (e) { /* 무시 */ } };
  const idle = fn => ('requestIdleCallback' in window ? requestIdleCallback(fn, {timeout: 3000}) : setTimeout(fn, 800));

  /* ---------- 상태 ---------- */
  const state = {
    view: 'today', entries: new Map(), customTags: [], credits: {}, migration: null, connection: null, windowId: undefined,
    scene: (lsGet(LS.scene) in M.SCENES) ? lsGet(LS.scene) : 'jeju',
    month: M.dayKey().slice(0, 7) + '-01', selectedDay: M.dayKey(), query: '', moodFilter: '', evidence: null, focusEntry: '',
    periodType: 'week', anchor: M.dayKey()
  };
  const today = {
    mode: 'fresh', activeId: null, shownMood: '', undo: [], form: null, newDate: null,
    saveTimer: 0, saveState: 'idle', saveError: null, conflict: null, slipError: null, moreTags: false, voice: null, voiceNote: '', aiNote: ''
  };
  const photoUrls = new Map();
  const T = {};

  let chain = Promise.resolve();
  function enqueue(fn) { const run = chain.then(fn); chain = run.catch(() => {}); return run; }
  const remember = e => { if (e && e.id) state.entries.set(e.id, e); return e; };
  const entriesList = () => [...state.entries.values()];
  const activeEntry = () => (today.activeId ? state.entries.get(today.activeId) || null : null);

  /* ---------- 화면 뼈대 ---------- */
  const app = document.getElementById('app');
  const view = h('main', {id: 'view', tabindex: '-1'});
  const toastBox = h('div', {class: 'toast', role: 'status', 'aria-live': 'polite'});
  const sheet = h('dialog', {class: 'sheet', 'aria-labelledby': 'sheetTitle'});
  let navButtons = {};

  function buildShell() {
    const brand = h('a', {class: 'brand', href: '#today', onclick: ev => { ev.preventDefault(); go('today'); }},
      h('span', {class: 'brand-mark', 'aria-hidden': 'true'}), h('span', {class: 'brand-name'}, '말로일기'));
    let nav;
    if (isPopup) {
      nav = h('div', {class: 'popup-actions'},
        hasChrome && chrome.sidePanel ? h('button', {class: 'icon-btn', type: 'button', title: '사이드패널에서 이어 쓰기', 'aria-label': '사이드패널에서 이어 쓰기', onclick: openPanel}, icon('panel')) : null,
        h('button', {class: 'pill-btn', type: 'button', onclick: () => openTab('calendar')}, icon('calendar', 16), '달력', icon('external', 13)));
    } else {
      const items = [['today', '오늘', 'today'], ['calendar', '달력', 'calendar'], ['insights', '돌아보기', 'chart'], ['settings', '설정', 'sliders']];
      nav = h('nav', {class: 'tabs', 'aria-label': '주 메뉴'}, items.map(([key, label, ic]) => {
        const b = h('button', {type: 'button', 'data-view': key, onclick: () => go(key)}, icon(ic, 17), h('span', {}, label));
        navButtons[key] = b;
        return b;
      }));
      if (surface === 'panel' && hasChrome) nav.append(h('button', {type: 'button', class: 'icon-btn', title: '전체 화면으로 열기', 'aria-label': '전체 화면으로 열기', onclick: () => openTab(state.view)}, icon('external', 16)));
    }
    fill(app, h('header', {class: 'topbar'}, h('div', {class: 'shell topbar-inner'}, brand, nav)), view, toastBox, sheet);
  }

  let toastTimer = 0;
  /* action: {label, onClick} — 시안 D 팝업은 저장할 때마다 '되돌리기' 버튼을 함께 띄운다(shadcn/ui Sonner 구조). */
  function toast(message, ms, action) {
    clearTimeout(toastTimer);
    fill(toastBox, h('span', {class: 'toast-text'}, message),
      action ? h('button', {type: 'button', class: 'toast-action', onclick: () => { clearTimeout(toastTimer); toastBox.classList.remove('show'); action.onClick(); }}, action.label) : null);
    toastBox.classList.add('show');
    if (isPopup) anim(toastBox, {transform: ['translateY(14px) scale(.97)', 'translateY(0px) scale(1)']}, spring(0.25, 0.45));
    toastTimer = setTimeout(() => toastBox.classList.remove('show'), ms || (action ? 5200 : 2600));
  }

  /* ---------- 이동 ---------- */
  function parseHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    const [name, arg] = raw.split('/');
    return {name: VIEWS.includes(name) || name === 'entry' ? name : '', arg: arg || ''};
  }
  function applyRoute(name, arg) {
    if (name === 'entry') {
      const e = state.entries.get(arg);
      if (e) { state.selectedDay = e.date; state.month = e.date.slice(0, 7) + '-01'; state.focusEntry = e.id; }
      name = 'calendar';
    }
    if (name === 'calendar' && M.isDayKey(arg)) { state.selectedDay = arg; state.month = arg.slice(0, 7) + '-01'; state.evidence = null; }
    if (name === 'today' && arg && state.entries.has(arg)) { editEntry(arg, true); return; }
    state.view = name || 'today';
    render();
  }
  function go(name, arg) {
    if (isPopup && name !== 'today') { openTab(name + (arg ? '/' + arg : '')); return; }
    if (state.view === 'today' && name !== 'today') flushText();
    const hash = '#' + name + (arg ? '/' + encodeURIComponent(arg) : '');
    if (location.hash !== hash) history.replaceState(null, '', hash);
    applyRoute(name, arg);
    view.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', () => { const r = parseHash(); if (r.name) applyRoute(r.name, r.arg); });

  async function openTab(hash) {
    if (!hasChrome) { location.hash = '#' + hash; return; }
    try {
      flushText();
      const r = await chrome.runtime.sendMessage({action: 'open-journal', hash});
      if (!r || !r.ok) throw Error('open failed');
      if (isPopup) window.close();
    } catch (e) { toast('전체 화면을 열지 못했어요. 다시 눌러 주세요.'); }
  }
  function openPanel() {
    // 사이드패널은 클릭 직후(사용자 동작 안)에서만 열 수 있어 창 ID를 미리 받아 둔다.
    if (!hasChrome || !chrome.sidePanel || state.windowId === undefined) { toast('사이드패널을 열 수 없어요. 달력 버튼으로 전체 화면을 열어 주세요.'); return; }
    flushText();
    chrome.sidePanel.open({windowId: state.windowId}).then(() => { if (isPopup) window.close(); }, () => toast('사이드패널을 열지 못했어요. 달력 버튼으로 전체 화면을 열어 주세요.'));
  }

  function render() {
    for (const [key, b] of Object.entries(navButtons)) { if (key === state.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    root.dataset.view = state.view;
    if (state.view === 'today') renderToday();
    else if (state.view === 'calendar') renderCalendar();
    else if (state.view === 'insights') renderInsights();
    else renderSettings();
  }

  /* ---------- 사진 ---------- */
  async function photoSrcs(ids) {
    const missing = ids.filter(id => !photoUrls.has(id));
    if (missing.length) {
      const records = await S.photos(missing);
      records.forEach((r, i) => { if (r && r.blob) photoUrls.set(missing[i], URL.createObjectURL(r.blob)); });
    }
    return ids.map(id => photoUrls.get(id) || '');
  }
  function dropPhotoUrl(id) { const u = photoUrls.get(id); if (u) URL.revokeObjectURL(u); photoUrls.delete(id); }
  async function compress(file) {
    if (!/^image\//.test(file.type)) throw new S.StoreError('type', '이미지 파일만 붙일 수 있어요.');
    let source = null, url = '', w = 0, hgt = 0;
    try {
      source = await createImageBitmap(file, {imageOrientation: 'from-image'}); w = source.width; hgt = source.height;
    } catch (e) {
      url = URL.createObjectURL(file);
      const img = new Image(); img.src = url;
      try { await img.decode(); } catch (err) { URL.revokeObjectURL(url); throw new S.StoreError('type', '이 사진을 열 수 없어요. 다른 사진을 골라 주세요.'); }
      source = img; w = img.naturalWidth; hgt = img.naturalHeight;
    }
    const scale = Math.min(1, 1440 / Math.max(w, hgt));
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(hgt * scale));
    const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(source, 0, 0, cw, ch);
    if (source.close) source.close();
    if (url) URL.revokeObjectURL(url);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    if (!blob) throw new S.StoreError('type', '사진을 줄이지 못했어요.');
    return {id: M.newId(), blob, width: cw, height: ch};
  }

  /* ---------- 저장 공통 ---------- */
  function newRecord(id, extra) {
    const date = (today.form && today.form.id === id && today.form.date) || today.newDate || M.dayKey();
    return {id, date, scene: state.scene, createdAt: Date.now(), ...extra};
  }
  /* 큐 안에서만 부른다. 이미 있으면 그대로, 없으면 지금 입력칸의 글과 함께 만든다. */
  async function ensureCreated(extra) {
    const id = today.activeId;
    let entry = state.entries.get(id);
    const f = today.form && today.form.id === id ? today.form : null;
    if (!entry) {
      entry = remember(await S.create(newRecord(id, {...(f ? {original: f.values.original, polished: f.values.polished, inputs: f.inputs} : {}), ...(extra || {})})));
      if (f) { f.created = true; f.base = {original: entry.original, polished: entry.polished}; f.baseRevision = entry.revision; }
      touchCurrent();
    }
    return entry;
  }
  /* 기분·활동처럼 사용자가 방금 직접 누른 값은 최신 기록 위에 덮어 쓴다. 다른 창 값이 바뀌어 있었다면 알려 준다. */
  async function updateLatest(entry, patch, base) {
    try { return remember(await S.update(entry.id, entry.revision, patch, base)); }
    catch (err) {
      if (err.code !== 'conflict') throw err;
      toast('다른 창에서 바꾼 내용 위에 방금 고른 값을 저장했어요.');
      return remember(await S.update(entry.id, err.latest.revision, patch, null, {force: true}));
    }
  }
  function describeError(err) {
    if (err && err.code === 'quota') return '저장 공간이 부족해 저장하지 못했어요. 쓴 내용은 이 창에 그대로 있어요. 사진을 지우거나 공간을 비운 뒤 다시 시도해 주세요.';
    return (err && err.message) || '저장을 마치지 못했어요. 다시 시도해 주세요.';
  }
  function touchCurrent() {
    if (!today.activeId) return;
    lsSet(LS.current, {id: today.activeId, at: Date.now(), undo: today.undo.slice(-10)});
  }

  /* ---------- 오늘: 빠른 기록 ---------- */
  function pickMood(key) {
    const mood = M.MOOD_BY_KEY[key];
    if (!mood) return;
    if (today.activeId && today.shownMood === key) { // 연타·더블클릭: 같은 기록, 아무것도 바꾸지 않는다
      if (T.slip) { T.slip.classList.remove('pulse'); void T.slip.offsetWidth; T.slip.classList.add('pulse'); }
      return;
    }
    const prev = activeEntry();
    if (!today.activeId) { today.activeId = M.newId(); today.undo = [{type: 'create', id: today.activeId}]; }
    else today.undo.push({type: 'mood', id: today.activeId, mood: today.shownMood, pickedAt: prev ? prev.moodPickedAt : 0});
    if (today.undo.length > 10) today.undo.shift();
    today.shownMood = key;
    today.slipError = null;
    const wasDone = today.mode === 'done';
    if (today.mode === 'fresh' || wasDone) today.mode = 'quick';
    const id = today.activeId, at = Date.now();
    touchCurrent();
    if (wasDone) renderToday();
    syncFaces(); renderSlip('saving');
    // 돌려주는 promise는 시안 D 팝업만 쓴다(저장이 끝나면 '되돌리기' 토스트를 띄우려고). v2 화면은 반환값을 쓰지 않는다.
    return enqueue(async () => {
      const patch = {mood: key, moodLabel: mood.label, moodPickedAt: at};
      let entry = state.entries.get(id);
      if (!entry) { entry = await ensureCreated(patch); if (entry.mood === key) return entry; }
      return updateLatest(entry, patch, {mood: entry.mood});
    }).then(saved => {
      if (today.activeId !== id) return {ok: false, stale: true};
      today.shownMood = saved.mood;
      touchCurrent();
      syncFaces(); renderSlip(); renderFooter();
      return {ok: true, saved};
    }).catch(err => {
      if (today.activeId !== id) return {ok: false, stale: true};
      const stored = state.entries.get(id);
      today.shownMood = stored ? stored.mood : '';
      today.undo.pop();
      if (!stored) { today.activeId = today.form && !today.form.created ? today.activeId : null; if (!today.activeId) today.mode = 'fresh'; }
      today.slipError = {message: describeError(err), retry: () => (isPopup ? dRetryMood(key) : pickMood(key))};
      syncFaces(); renderSlip();
      return {ok: false};
    });
  }

  function undoLast() {
    const step = today.undo.pop();
    if (!step) return Promise.resolve();
    return enqueue(async () => {
      const cur = state.entries.get(step.id);
      if (!cur) return {kind: 'gone'};
      // 시안 D 팝업의 활동·한 줄 저장 되돌리기: 이전 값으로. 그 저장으로 처음 생긴 기록이고 남는 내용이 없으면 기록을 지운다.
      if (step.type === 'tags' || step.type === 'text') {
        const patch = step.type === 'tags' ? {tags: step.tags || []} : {original: step.original || ''};
        if (step.created && !M.hasContent({...cur, ...patch})) { await S.remove(cur.id); state.entries.delete(cur.id); return {kind: 'removed', what: step.type}; }
        return {kind: step.type, entry: remember(await S.update(cur.id, cur.revision, patch, null, {force: true}))};
      }
      if (step.type === 'create') {
        if (M.hasContent({...cur, mood: ''})) {
          return {kind: 'cleared', entry: remember(await S.update(cur.id, cur.revision, {mood: '', moodLabel: '', moodPickedAt: 0}, null, {force: true}))};
        }
        await S.remove(cur.id); state.entries.delete(cur.id);
        return {kind: 'removed'};
      }
      const label = step.mood ? M.MOOD_BY_KEY[step.mood].label : '';
      return {kind: 'reverted', label, entry: remember(await S.update(cur.id, cur.revision, {mood: step.mood, moodLabel: label, moodPickedAt: step.pickedAt || (step.mood ? Date.now() : 0)}, null, {force: true}))};
    }).then(r => {
      if (r.kind === 'removed' || r.kind === 'gone') {
        resetToday();
        toast(r.what === 'tags' ? '방금 고른 활동을 되돌렸어요. 기록이 지워졌어요.' : r.what === 'text' ? '방금 남긴 한 줄을 되돌렸어요. 기록이 지워졌어요.' : '방금 남긴 기분을 되돌렸어요. 기록이 지워졌어요.');
        return;
      }
      if (r.kind === 'tags' || r.kind === 'text') {
        const f = today.form;
        if (r.kind === 'text' && f && f.id === r.entry.id && !textDirty(f)) {
          f.base = {original: r.entry.original, polished: r.entry.polished}; f.values = {...f.base}; f.baseRevision = r.entry.revision;
          if (T.original) T.original.value = r.entry.original;
        }
        touchCurrent();
        toast(r.kind === 'tags' ? '활동을 되돌렸어요.' : '한 줄을 되돌렸어요.');
        if (isPopup && state.view === 'today') renderToday(); else { syncTags(); renderSlip(); renderFooter(); }
        return;
      }
      today.shownMood = r.entry.mood;
      touchCurrent();
      toast(r.kind === 'cleared' ? '기분 선택만 되돌렸어요. 쓴 글은 그대로예요.' : '‘' + r.label + '’' + M.josa(r.label, '으로', '로') + ' 되돌렸어요.');
      if (isPopup && state.view === 'today') { D.picking = null; renderToday(); }
      syncFaces(); renderSlip(); renderFooter();
    }).catch(err => { today.undo.push(step); toast(describeError(err)); });
  }

  function resetToday(keepDate) {
    clearTimeout(today.saveTimer);
    if (today.voice) { today.voice.userStop = true; try { today.voice.rec.abort(); } catch (e) { /* 이미 끝남 */ } today.voice = null; }
    if (D.voice) D.voice.abort();
    Object.assign(today, {mode: 'fresh', activeId: null, shownMood: '', undo: [], form: null, saveState: 'idle', saveError: null, conflict: null, slipError: null, moreTags: false, voiceNote: '', aiNote: ''});
    Object.assign(D, {picking: null, editing: false, scene: '', preview: '', voiceNote: '', voiceUsed: false});
    if (!keepDate) today.newDate = null;
    lsDel(LS.current); lsDel(LS.draft);
    if (state.view === 'today' && location.hash.startsWith('#today/')) history.replaceState(null, '', '#today');
    if (state.view === 'today') renderToday();
  }
  function startNew(date) {
    flushText().finally(() => { resetToday(); today.newDate = date && date !== M.dayKey() ? date : null; if (state.view === 'today') renderToday(); else go('today'); });
  }

  function pickScene(key) {
    if (!M.SCENES[key]) return;
    state.scene = key;
    lsSet(LS.scene, key);
    const e = activeEntry();
    syncScene();
    if (e && e.scene !== key) enqueue(() => { const cur = state.entries.get(e.id); return cur ? updateLatest(cur, {scene: key}, {scene: cur.scene}) : null; }).catch(err => toast(describeError(err)));
  }

  /* ---------- 오늘: 덧붙이기(작성) ---------- */
  function makeForm(entry) {
    const id = entry ? entry.id : (today.activeId || M.newId());
    return {
      id, created: !!entry, date: entry ? entry.date : (today.newDate || M.dayKey()),
      base: {original: entry ? entry.original : '', polished: entry ? entry.polished : ''},
      values: {original: entry ? entry.original : '', polished: entry ? entry.polished : ''},
      baseRevision: entry ? entry.revision : 0, inputs: entry ? [...(entry.inputs || [])] : []
    };
  }
  function openComposer(withVoice) {
    const e = activeEntry();
    if (!today.form || today.form.id !== (e ? e.id : today.activeId)) today.form = makeForm(e);
    today.activeId = today.form.id;
    today.mode = 'compose';
    today.undo = [];
    touchCurrent();
    renderToday();
    if (withVoice) startVoice(); else setTimeout(() => T.original && T.original.focus(), 30);
  }
  function editEntry(id, fromRoute) {
    const e = state.entries.get(id);
    if (!e) { toast('이 기록을 찾을 수 없어요.'); return; }
    if (isPopup) { openTab('today/' + id); return; }
    const proceed = () => {
      resetToday();
      today.activeId = e.id; today.shownMood = e.mood; today.form = makeForm(e); today.mode = 'compose';
      if (fromRoute) { state.view = 'today'; render(); } else go('today', e.id);
    };
    flushText().finally(proceed);
  }
  const textDirty = f => !!f && (f.values.original !== f.base.original || f.values.polished !== f.base.polished);
  function writeDraft() {
    const f = today.form;
    if (!f) return;
    if (!textDirty(f)) { lsDel(LS.draft); return; }
    lsSet(LS.draft, {id: f.id, created: f.created, date: f.date, original: f.values.original, polished: f.values.polished, inputs: f.inputs, scene: state.scene,
      baseOriginal: f.base.original, basePolished: f.base.polished, baseRevision: f.baseRevision, at: Date.now()});
  }
  function onTextInput() {
    const f = today.form;
    if (!f) return;
    f.values.original = T.original.value;
    if (T.polished) f.values.polished = T.polished.value;
    if (!f.inputs.includes('typed') && document.activeElement === T.original) f.inputs.push('typed');
    writeDraft();
    today.saveState = 'pending';
    renderSaveState();
    clearTimeout(today.saveTimer);
    today.saveTimer = setTimeout(() => saveText(), 900);
  }
  function flushText() {
    clearTimeout(today.saveTimer);
    if (today.form && textDirty(today.form) && !today.conflict) return saveText();
    return Promise.resolve();
  }
  /* 아직 만들어지지 않은 글 양식(시안 D 팝업에서 기록 없이 쓰기 시작)인데, 그 사이 표정·활동으로 지금 기록이 생겼다면
     글을 따로 새 기록으로 만들지 않고 그 기록에 붙인다. v2 화면에서는 양식 ID가 늘 지금 기록 ID라 해당 없음. */
  function retargetForm(f) {
    if (f && !f.created && today.activeId && f.id !== today.activeId && state.entries.has(today.activeId)) { f.id = today.activeId; f.created = true; }
  }
  function saveText(options) {
    clearTimeout(today.saveTimer);
    const f = today.form;
    if (!f) return Promise.resolve();
    retargetForm(f);
    const force = options && options.force;
    today.saveState = 'saving'; renderSaveState();
    return enqueue(async () => {
      const values = {...f.values};
      let entry = state.entries.get(f.id);
      if (!entry) {
        if (!values.original.trim() && !values.polished.trim()) return {skipped: true};
        today.activeId = f.id;
        entry = await ensureCreated();
      }
      const patch = {}, base = {};
      for (const k of ['original', 'polished']) if (values[k] !== f.base[k]) { patch[k] = values[k]; base[k] = f.base[k]; }
      if (JSON.stringify(f.inputs) !== JSON.stringify(entry.inputs || [])) patch.inputs = [...new Set([...(entry.inputs || []), ...f.inputs])];
      if (!Object.keys(patch).length) return {entry};
      if ('original' in patch && !M.hasContent({...entry, ...patch})) return {empty: true};
      const saved = remember(await S.update(f.id, force ? entry.revision : f.baseRevision, patch, base, force ? {force: true} : undefined));
      f.base = {original: saved.original, polished: saved.polished}; f.baseRevision = saved.revision;
      return {entry: saved, values};
    }).then(r => {
      if (today.form !== f) return;
      today.conflict = null; today.saveError = null;
      if (r.skipped) { today.saveState = 'idle'; lsDel(LS.draft); }
      else if (r.empty) today.saveState = 'empty';
      else {
        if (r.values) { f.base = {...f.base}; }
        today.saveState = textDirty(f) ? 'pending' : 'saved';
        if (!textDirty(f)) lsDel(LS.draft);
        touchCurrent();
      }
      renderSaveState(); renderConflict(); renderFooter();
      if (today.saveState === 'pending') { clearTimeout(today.saveTimer); today.saveTimer = setTimeout(() => saveText(), 900); }
    }).catch(err => {
      if (today.form !== f) return;
      if (err.code === 'conflict') { today.conflict = {latest: err.latest, fields: err.fields}; today.saveState = 'conflict'; }
      else if (err.code === 'missing') { today.saveState = 'error'; today.saveError = '이 기록은 다른 창에서 지워졌어요. 쓴 글은 새 기록으로 저장할 수 있어요.'; f.created = false; f.id = M.newId(); today.activeId = f.id; f.base = {original: '', polished: ''}; }
      else { today.saveState = 'error'; today.saveError = describeError(err); }
      renderSaveState(); renderConflict();
    });
  }
  function resolveConflict(useTheirs) {
    const f = today.form, c = today.conflict;
    if (!f || !c) return;
    if (useTheirs) {
      f.values = {original: c.latest.original, polished: c.latest.polished};
      f.base = {...f.values}; f.baseRevision = c.latest.revision; remember(c.latest);
      today.conflict = null; today.saveState = 'saved'; lsDel(LS.draft);
      T.original.value = f.values.original; if (T.polished) T.polished.value = f.values.polished;
      renderSaveState(); renderConflict(); syncFaces();
      toast('다른 창에서 쓴 글을 불러왔어요.');
    } else {
      remember(c.latest); today.conflict = null;
      saveText({force: true}).then(() => toast('지금 쓴 글로 저장했어요.'));
    }
  }

  function toggleTag(tag) {
    if (!today.form) today.form = makeForm(activeEntry());
    today.activeId = today.form.id;
    const before = activeEntry();
    const has = before ? before.tags.includes(tag) : false;
    const btns = T.tagButtons ? T.tagButtons.filter(b => b.dataset.tag === tag) : [];
    btns.forEach(b => b.setAttribute('aria-pressed', String(!has)));
    enqueue(async () => {
      const entry = await ensureCreated();
      const on = !entry.tags.includes(tag);
      return updateLatest(entry, {tags: on ? [...entry.tags, tag] : entry.tags.filter(t => t !== tag)}, {tags: entry.tags});
    }).then(() => { syncTags(); renderFooter(); today.saveState = textDirty(today.form) ? today.saveState : 'saved'; renderSaveState(); })
      .catch(err => { syncTags(); toast(describeError(err), 4200); });
  }

  async function addFiles(fileList) {
    const files = [...fileList];
    if (!files.length) return;
    if (!today.form) today.form = makeForm(activeEntry());
    today.activeId = today.form.id;
    const current = activeEntry();
    const room = S.MAX_PHOTOS - (current ? current.photoIds.length : 0);
    if (room <= 0) { toast('한 기록에 사진은 ' + S.MAX_PHOTOS + '장까지 담을 수 있어요.'); return; }
    T.photoNote.textContent = '사진을 1,440px 이하로 줄이는 중…';
    try {
      const items = [];
      for (const file of files.slice(0, room)) items.push(await compress(file));
      await enqueue(async () => { const entry = await ensureCreated(); return remember(await S.addPhotos(entry.id, items)); });
      T.photoNote.textContent = files.length > room ? '사진은 ' + S.MAX_PHOTOS + '장까지만 담았어요.' : '이 기기에 사진을 저장했어요.';
      renderComposerPhotos(); renderFooter();
    } catch (err) {
      T.photoNote.textContent = describeError(err);
    }
  }
  function confirmRemovePhoto(entryId, photoId, after) {
    showSheet('이 사진을 지울까요?', [h('p', {}, '이 기기에서 사진이 지워져요. 되돌릴 수 없어요.')], [
      ['그대로 두기', null],
      ['지우기', async () => {
        try {
          await enqueue(async () => remember(await S.removePhoto(entryId, photoId)));
          dropPhotoUrl(photoId);
          toast('사진을 지웠어요.');
          if (after) after();
        } catch (err) { toast(describeError(err), 4200); }
      }, 'danger']
    ]);
  }

  /* ---------- 음성 ---------- */
  /* 폰 v2: 감정 말하기. 말하는 동안 알아들은 낱말이 바로 글칸에 써진다(interimResults).
     휴대폰 크롬은 잠깐 조용하면 듣기를 스스로 끝내서, 사용자가 '그만 말하기'를 누르기 전까지는 다시 듣기를 이어 간다(최대 30번). */
  function setMicLook(on) {
    if (!T.mic) return;
    T.mic.classList.toggle('listening', on);
    T.mic.setAttribute('aria-pressed', String(on));
    fill(T.mic, h('span', {class: 'talk-icon'}, icon('mic', 30)), h('span', {class: 'talk-label'}, on ? '그만 말하기' : '감정 말하기'));
  }
  function startVoice() {
    if (today.voice) { today.voice.userStop = true; try { today.voice.rec.stop(); } catch (e) { /* 이미 끝남 */ } return; }
    if (!today.form) openComposer(false);
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    const fallback = message => { today.voiceNote = message; renderVoiceNote(); if (T.original) T.original.focus(); };
    if (!Speech) { fallback('이 브라우저는 음성 입력을 지원하지 않아요. 키보드의 마이크 버튼으로 말하거나 바로 적어 주세요.'); return; }
    let rec;
    try { rec = new Speech(); } catch (e) { fallback('음성 입력을 시작할 수 없어요. 키보드로 바로 적어 주세요.'); return; }
    rec.lang = 'ko-KR'; rec.continuous = true; rec.interimResults = true;
    const target = today.form;
    const join = (a, b) => (a && b ? (a.endsWith(' ') || a.endsWith('\n') ? a + b : a + ' ' + b) : a || b);
    const session = {rec, userStop: false, restarts: 0, base: T.original ? T.original.value : target.values.original, heard: false};
    const showLive = interim => {
      if (!T.live) return;
      T.live.hidden = !interim;
      T.live.textContent = interim ? '듣는 중: ' + interim : '';
    };
    rec.onresult = ev => {
      if (today.form !== target || !T.original) return;
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i], said = (r[0] && r[0].transcript || '').trim();
        if (!said) continue;
        if (r.isFinal) { session.base = join(session.base, said); session.heard = true; }
        else interim = join(interim, said);
      }
      T.original.value = join(session.base, interim).slice(0, 8000);
      if (!target.inputs.includes('voice')) target.inputs.push('voice');
      showLive(interim);
      onTextInput();
    };
    rec.onerror = ev => {
      if (ev.error === 'no-speech' || ev.error === 'aborted') return; // 잠깐 조용했던 것: onend에서 다시 듣는다
      session.userStop = true;
      const denied = ev.error === 'not-allowed' || ev.error === 'service-not-allowed';
      fallback(denied ? '마이크 권한이 없어 감정 말하기를 하지 못했어요. 브라우저 설정에서 마이크를 허용하거나 키보드로 적어 주세요.'
        : '음성 인식을 쓸 수 없어요(' + (ev.error || '알 수 없음') + '). 키보드로 바로 적어 주세요.');
    };
    rec.onend = () => {
      const again = !session.userStop && today.form === target && session.restarts < 30;
      if (again) {
        session.restarts += 1;
        session.base = T.original ? T.original.value : session.base; // 듣는 중이던 낱말은 그대로 둔다
        try { rec.start(); return; } catch (e) { /* 다시 듣기 실패: 아래에서 끝낸다 */ }
      }
      today.voice = null; setMicLook(false); showLive('');
      if (today.form === target) {
        today.voiceNote = session.heard ? '말한 그대로 적었어요. 고칠 곳이 있으면 직접 고쳐 주세요.' : (today.voiceNote.startsWith('듣고') ? '들린 말이 없었어요. 다시 누르거나 키보드로 적어 주세요.' : today.voiceNote);
        renderVoiceNote(); flushText();
      }
    };
    try {
      rec.start(); today.voice = session;
      setMicLook(true);
      today.voiceNote = '듣고 있어요… 말하는 대로 바로 적혀요. 다 말하면 ‘그만 말하기’를 눌러 주세요.'; renderVoiceNote();
    } catch (e) { session.userStop = true; rec.onerror({error: 'start'}); rec.onend(); }
  }

  /* ---------- AI (사용자가 누를 때만) ---------- */
  async function api(action, data, timeout) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), timeout);
    try {
      const res = await fetch(API_ROOT + action, {method: 'POST', redirect: 'error', headers: {'Content-Type': 'application/json', 'X-Mallo-Client': 'journal-v1'}, body: JSON.stringify(data), signal: abort.signal, credentials: 'omit'});
      if (!res.ok) throw Error('요청을 처리하지 못했어요.');
      return await res.json();
    } finally { clearTimeout(timer); }
  }
  async function connection(refresh) {
    if (state.connection && !refresh) return state.connection;
    try { state.connection = await api('status', {}, 2500); } catch (e) { state.connection = {}; }
    return state.connection;
  }
  async function askAI(action, data, apply) {
    const conn = await connection();
    if (!conn[action]) { handoff(action, data, apply, '자동 연결이 켜져 있지 않아요.'); return; }
    try {
      toast('응답을 기다리고 있어요…', 60000);
      const r = await api(action, data, 85000);
      if (typeof r.text !== 'string' || !r.text.trim()) throw Error('빈 응답');
      apply(r.text.trim(), r.provider || 'AI');
      toast((r.provider || 'AI') + ' 응답을 받았어요.');
    } catch (e) { toast('자동 호출이 끝나지 않았어요.'); handoff(action, data, apply, '서비스에 연결하지 못했어요.'); }
  }
  function handoff(action, data, apply, reason) {
    const claude = action === 'draft' || action === 'reflect';
    const name = claude ? 'Claude' : 'ChatGPT';
    const prompt = h('textarea', {rows: '5', readonly: true, 'aria-label': '보낼 요청문'}); prompt.value = window.MalloPrompt(action, data);
    const answer = h('textarea', {rows: '3', maxlength: '8000', placeholder: name + '가 보낸 답을 여기에 붙여넣어 주세요.', 'aria-label': '받은 답'});
    showSheet(name + '에 직접 물어보기', [
      h('p', {}, reason + ' 아래 요청문을 복사해 ' + name + '에 보내고, 받은 답을 붙여넣으면 이 기록에 따로 보관돼요.'),
      prompt,
      h('div', {class: 'row-actions'},
        h('button', {type: 'button', class: 'ghost-btn', onclick: async () => { try { await navigator.clipboard.writeText(prompt.value); toast('요청문을 복사했어요.'); } catch (e) { prompt.select(); toast('선택된 요청문을 복사해 주세요.'); } }}, icon('copy', 16), '요청문 복사'),
        h('a', {class: 'ghost-btn', href: claude ? 'https://claude.ai/new' : 'https://chatgpt.com/', target: '_blank', rel: 'noopener noreferrer'}, name + ' 열기', icon('external', 14))),
      h('label', {class: 'field-label'}, '받은 답', answer)
    ], [['닫기', null], ['답 넣기', () => { const t = answer.value.trim(); if (!t) { toast('먼저 받은 답을 붙여넣어 주세요.'); return false; } apply(t, 'paste'); }, 'primary']]);
  }

  /* ---------- 시트(대화상자) ---------- */
  function showSheet(title, body, actions) {
    const buttons = (actions || [['닫기', null]]).map(([label, fn, kind]) => h('button', {type: 'button', class: kind === 'primary' ? 'primary-btn' : kind === 'danger' ? 'danger-btn' : 'ghost-btn', onclick: async () => {
      if (fn) { const keep = await fn(); if (keep === false) return; }
      sheet.close();
    }}, label));
    fill(sheet, h('div', {class: 'sheet-inner'},
      h('div', {class: 'sheet-head'}, h('h2', {id: 'sheetTitle'}, title), h('button', {type: 'button', class: 'icon-btn', 'aria-label': '닫기', onclick: () => sheet.close()}, icon('close'))),
      h('div', {class: 'sheet-body'}, body),
      h('div', {class: 'sheet-actions'}, buttons)));
    if (!sheet.open) sheet.showModal();
  }
  sheet.addEventListener('click', ev => { if (ev.target === sheet) sheet.close(); });

  /* ---------- 오늘 화면 그리기 ---------- */
  function renderToday() {
    if (isPopup) { renderTodayD(); return; } // v3 P0: 팝업의 '오늘'은 시안 D 문장 화면. 사이드 패널·탭·iPhone 웹은 아직 v2 화면.
    const e = activeEntry();
    const date = (today.form && today.form.date) || (e && e.date) || today.newDate || M.dayKey();
    const past = date < M.dayKey();
    // 폰 v2: 풍경 사진(제주 바다·알프스·일본 숲)을 뺐다. 날짜만 위에 둔다.
    T.img = null;
    T.date = h('time', {class: 'stamp-date', datetime: date}, fmt.full.format(M.dateOf(date)));
    const hero = h('section', {class: 'day-head', 'aria-label': '날짜'}, T.date);

    T.faceButtons = M.MOODS.map(m => h('button', {type: 'button', class: 'mood', 'data-mood': m.key, 'aria-pressed': 'false', onclick: () => pickMood(m.key)},
      h('span', {class: 'mood-face'}, F.face(m.key, isPopup ? 46 : 50)), h('span', {class: 'mood-label'}, m.label)));
    T.ask = h('h1', {class: 'ask', id: 'askTitle'}, past ? '그날 마음은 어땠어요?' : '지금 마음은 어때요?');
    T.slip = h('div', {class: 'slip', hidden: true, 'aria-live': 'polite'});
    T.alt = h('div', {class: 'alt-inputs'},
      h('button', {type: 'button', class: 'talk-btn', onclick: () => openComposer(true)}, h('span', {class: 'talk-icon'}, icon('mic', 30)), h('span', {class: 'talk-label'}, '감정 말하기')),
      h('button', {type: 'button', class: 'soft-btn write-btn', onclick: () => openComposer(false)}, icon('pen', 18), '마음쓰기'),
      h('span', {class: 'alt-hint'}, '마음을 먼저 고르면 더 잘 살펴볼 수 있어요'));
    T.composer = h('div', {class: 'composer-slot'});
    T.done = h('div', {class: 'done-slot'});
    T.footer = h('div', {class: 'today-foot'});
    const paper = h('section', {class: 'paper', 'aria-labelledby': 'askTitle'},
      h('div', {class: 'ask-row'}, T.ask, past ? h('span', {class: 'past-tag'}, fmt.short.format(M.dateOf(date)) + '의 기록') : null),
      h('div', {class: 'moods', role: 'group', 'aria-label': '기분 고르기 · 누르면 바로 저장돼요'}, T.faceButtons),
      T.slip, T.alt, T.composer, T.done);
    fill(view, h('div', {class: 'shell today-view'}, hero, paper, T.footer));
    syncScene(); syncFaces(); renderSlip(); renderFooter();
    T.alt.hidden = today.mode !== 'fresh';
    if (today.mode === 'compose') buildComposer();
    if (today.mode === 'done') buildDone();
  }
  function toggleSceneInfo() {
    const open = T.sceneDetail.hidden;
    T.sceneDetail.hidden = !open;
    T.sceneInfo.setAttribute('aria-expanded', String(open));
  }
  function syncScene() {
    if (!T.img) return;
    const e = activeEntry();
    const key = e ? e.scene : state.scene;
    const s = M.SCENES[key];
    const credit = state.credits[key] || {};
    if (!T.img.src.endsWith('scenery/' + key + '.webp')) T.img.src = 'scenery/' + key + '.webp';
    T.img.alt = credit.alt || s.label;
    fill(T.sceneLabel, icon('pin', 14), h('b', {}, credit.label || s.label), h('span', {}, credit.generated === false ? '사진' : 'AI로 그린 풍경'));
    T.sceneDetail.textContent = (credit.label || s.label) + ' · ' + (credit.credit || 'AI로 생성한 풍경 이미지') + '. 실제 장소를 찍은 사진이 아니라 분위기를 위한 배경이에요. 내가 붙인 사진은 ‘내 사진’에 따로 보관돼요.';
    for (const b of T.scenes) b.setAttribute('aria-pressed', String(b.dataset.scene === key));
  }
  function syncFaces() {
    if (!T.faceButtons) return;
    for (const b of T.faceButtons) b.setAttribute('aria-pressed', String(b.dataset.mood === today.shownMood));
  }
  function renderSlip(phase) {
    if (!T.slip) return;
    // 저장 실패 안내는 화면 상태와 상관없이 보여 준다(첫 저장이 실패하면 처음 화면으로 돌아가기 때문).
    const show = !!today.slipError || (today.mode === 'quick' && !!today.activeId);
    T.slip.hidden = !show;
    if (T.alt) T.alt.hidden = today.mode !== 'fresh';
    if (!show) return;
    if (today.slipError) {
      T.slip.className = 'slip error';
      fill(T.slip, h('div', {class: 'slip-copy'}, h('strong', {}, '저장하지 못했어요'), h('p', {}, today.slipError.message)),
        h('div', {class: 'slip-actions'}, h('button', {type: 'button', class: 'primary-btn', onclick: () => { const r = today.slipError.retry; today.slipError = null; r(); }}, '다시 시도')));
      return;
    }
    const e = activeEntry();
    const saving = phase === 'saving' || !e;
    const fam = M.MOOD_BY_KEY[today.shownMood] || null;
    const shownLabel = fam ? ((e && e.mood === fam.key && e.moodLabel) || fam.label) : '';
    const mood = fam ? M.moodOf({mood: fam.key, moodLabel: shownLabel}) : null;
    const past = e && e.date < M.dayKey();
    const title = saving ? '저장하는 중…' : mood ? (past ? '그날의 마음을 남겼어요' : '오늘의 마음을 남겼어요') : '오늘의 한마디를 남겼어요';
    const detail = saving ? '이 기기에 바로 저장하고 있어요.' : [mood && mood.label, timeText(e.createdAt), '이 기기에 저장됨'].filter(Boolean).join(' · ');
    const extra = e && (e.original.trim() || e.tags.length || e.photoIds.length);
    // 폰 v2: 마음 무리를 고르면 더 가까운 마음 낱말을 고를 수 있고, 바로 감정 말하기·마음쓰기로 이어진다.
    const feelBox = fam ? h('div', {class: 'feelings', role: 'group', 'aria-label': '더 가까운 마음 고르기'},
      h('p', {class: 'feel-ask'}, '어떤 마음에 더 가까워요?'),
      h('div', {class: 'chips'}, fam.feelings.map(w => h('button', {type: 'button', class: 'chip feel-chip', 'aria-pressed': String(shownLabel === w), disabled: saving || undefined, onclick: () => pickFeeling(w)}, w)))) : null;
    T.slip.className = 'slip' + (saving ? ' saving' : ' saved');
    fill(T.slip,
      h('span', {class: 'slip-mark', 'aria-hidden': 'true'}, saving ? h('span', {class: 'spinner'}) : icon('check', 18)),
      h('div', {class: 'slip-copy'}, h('strong', {}, title), h('p', {}, detail), extra ? h('p', {class: 'slip-quote'}, e.original.trim() ? '“' + e.original.trim().slice(0, 60) + (e.original.trim().length > 60 ? '…' : '') + '”' : e.tags.join(' · ')) : null),
      h('div', {class: 'slip-actions'},
        today.undo.length ? h('button', {type: 'button', class: 'text-btn', onclick: undoLast, disabled: saving}, icon('undo', 16), '되돌리기') : null),
      feelBox,
      h('div', {class: 'pour-actions'},
        h('p', {class: 'feel-ask'}, extra ? '이어서 마음을 더 꺼내 볼까요?' : '이 마음을 그대로 꺼내 볼까요?'),
        h('button', {type: 'button', class: 'talk-btn', onclick: () => openComposer(true), disabled: saving}, h('span', {class: 'talk-icon'}, icon('mic', 30)), h('span', {class: 'talk-label'}, '감정 말하기')),
        h('button', {type: 'button', class: 'soft-btn write-btn', onclick: () => openComposer(false), disabled: saving}, icon('pen', 18), '마음쓰기')));
  }
  function pickFeeling(word) {
    const id = today.activeId;
    if (!id || !state.entries.get(id)) return;
    enqueue(async () => { const cur = state.entries.get(id); return cur ? updateLatest(cur, {moodLabel: word}, {moodLabel: cur.moodLabel}) : null; })
      .then(() => { renderSlip(); renderFooter(); })
      .catch(err => toast(describeError(err), 4200));
  }
  function renderFooter() {
    if (!T.footer) return;
    const date = (today.form && today.form.date) || (activeEntry() && activeEntry().date) || today.newDate || M.dayKey();
    const count = entriesList().filter(e => e.date === date).length;
    const isToday = date === M.dayKey();
    fill(T.footer, 
      h('p', {}, h('span', {class: 'count-dot', 'aria-hidden': 'true'}), (isToday ? '오늘' : fmt.short.format(M.dateOf(date))) + ' 남긴 기록 ', h('b', {}, count + '개')),
      h('div', {class: 'foot-actions'},
        count ? h('button', {type: 'button', class: 'text-btn', onclick: () => go('calendar', date)}, '달력에서 보기', isPopup ? icon('external', 13) : null) : null,
        today.activeId || today.newDate ? h('button', {type: 'button', class: 'ghost-btn', onclick: () => startNew()}, icon('plus', 16), today.newDate && !today.activeId ? '오늘로 돌아가기' : '새 기록') : null));
  }

  function buildComposer() {
    const f = today.form;
    const e = activeEntry();
    T.original = h('textarea', {id: 'original', class: 'lined', rows: isPopup ? '3' : '6', maxlength: '8000', placeholder: '지금 마음을 있는 그대로 쏟아내 보세요. 무슨 일이 있었는지, 그때 어떤 마음이었는지. 말하거나 적은 그대로 남아요.', 'aria-label': '마음쓰기', oninput: onTextInput, onblur: () => { if (!today.voice) flushText(); }});
    T.original.value = f.values.original;
    T.mic = h('button', {type: 'button', class: 'talk-btn' + (today.voice ? ' listening' : ''), onclick: startVoice, 'aria-pressed': String(!!today.voice)},
      h('span', {class: 'talk-icon'}, icon('mic', 30)), h('span', {class: 'talk-label'}, today.voice ? '그만 말하기' : '감정 말하기'));
    T.voiceNote = h('p', {class: 'voice-note', role: 'status'});
    T.live = h('p', {class: 'live-line', 'aria-live': 'polite', hidden: true});
    T.tagsBox = h('div', {class: 'tags-box'});
    T.photoGrid = h('div', {class: 'photo-grid'});
    T.photoNote = h('p', {class: 'photo-note', role: 'status'});
    const fileInput = h('input', {type: 'file', accept: 'image/*', multiple: true, class: 'visually-hidden', id: 'photoInput', onchange: ev => { addFiles(ev.target.files).finally(() => { ev.target.value = ''; }); }});
    T.saveState = h('span', {class: 'save-state', role: 'status'});
    T.conflictBox = h('div', {class: 'conflict', hidden: true, role: 'alert'});
    T.polished = h('textarea', {rows: '3', maxlength: '8000', 'aria-label': 'AI 초안', placeholder: 'AI 초안이 여기에 들어와요. 직접 고쳐도 원문은 그대로 남아요.', oninput: onTextInput, onblur: () => flushText()});
    T.polished.value = f.values.polished;
    T.aiNote = h('p', {class: 'ai-note', role: 'status'});
    const ai = h('details', {class: 'ai-tools', open: !!f.values.polished || undefined, ontoggle: ev => { if (ev.target.open) connection(); }},
      h('summary', {}, icon('sparkle', 16), 'AI 도움 받기 ', h('small', {}, '선택 · 누를 때만 전달')),
      h('div', {class: 'ai-inner'},
        h('p', {class: 'hint'}, '아래 버튼을 누르면 지금 입력한 원문만 Claude로 보내요. 원문과 AI 초안은 따로 저장돼요.'),
        h('div', {class: 'row-actions'},
          h('button', {type: 'button', class: 'ghost-btn', onclick: () => {
            const original = T.original.value.trim();
            if (!original) { toast('먼저 원문을 적어 주세요.'); return; }
            askAI('draft', {original}, text => { T.polished.value = text; onTextInput(); T.aiNote.textContent = 'AI 초안을 받았어요. 원문은 바뀌지 않았어요.'; });
          }}, '내 말투로 초안 만들기'),
          h('button', {type: 'button', class: 'ghost-btn', onclick: () => {
            const original = T.original.value.trim(), polished = T.polished.value.trim();
            if (!original || !polished) { toast('원문과 초안이 모두 있어야 대조할 수 있어요.'); return; }
            askAI('review', {original, polished}, text => {
              enqueue(async () => { const entry = await ensureCreated(); return updateLatest(entry, {review: text}, {review: entry.review}); }).then(() => { T.aiNote.textContent = '대조 결과: ' + text; }).catch(err => toast(describeError(err)));
            });
          }}, '원문과 초안 대조')),
        h('label', {class: 'field-label'}, 'AI 초안 ', h('small', {}, '원문과 따로 보관'), T.polished),
        T.aiNote));
    const composer = h('section', {class: 'composer', 'aria-label': '마음쓰기'},
      h('div', {class: 'composer-head'}, h('h2', {}, '마음쓰기'), h('p', {}, '말하거나 직접 쓴 글은 고치지 않고 그대로 보관해요. 다 쓰면 질문 하나를 건넬게요.')),
      h('div', {class: 'voice-row'}, T.mic, h('div', {class: 'voice-side'}, T.voiceNote, T.live)),
      T.original,
      h('fieldset', {class: 'tags'}, h('legend', {}, '무엇을 했나요?'), T.tagsBox),
      h('div', {class: 'photos-block'},
        h('div', {class: 'photos-head'}, h('h3', {}, '내 사진'), h('small', {}, surface === 'web' ? '직접 고른 사진 · 이 기기에만 보관' : '직접 고른 사진 · 위의 풍경 배경과 따로 보관')),
        T.photoGrid,
        h('div', {class: 'photo-actions'}, h('button', {type: 'button', class: 'soft-btn', onclick: () => fileInput.click()}, icon('photo', 17), '사진 붙이기'), fileInput, T.photoNote)),
      surface === 'web' ? null : ai, // 폰 v2: 폰 주소에는 AI 연결 서버가 없어 'AI 도움 받기'를 숨긴다
      T.conflictBox,
      h('div', {class: 'composer-foot'}, T.saveState,
        h('button', {type: 'button', class: 'primary-btn', onclick: finishComposer}, icon('check', 16), '다 썼어요')));
    fill(T.composer, composer);
    renderTags(); renderComposerPhotos(); renderSaveState(); renderConflict(); renderVoiceNote();
  }
  function renderVoiceNote() { if (T.voiceNote) T.voiceNote.textContent = today.voiceNote; }
  function renderTags() {
    if (!T.tagsBox) return;
    const e = activeEntry();
    const selected = new Set(e ? e.tags : []);
    const chip = tag => h('button', {type: 'button', class: 'chip', 'data-tag': tag, 'aria-pressed': String(selected.has(tag)), onclick: () => toggleTag(tag)}, tag);
    const quick = M.QUICK_TAGS.map(chip);
    const known = new Set([...M.QUICK_TAGS, ...state.customTags]);
    const other = [...selected].filter(t => !known.has(t)); // 다른 체계에서 온 태그도 보이게 둔다
    const more = h('div', {class: 'more-tags', hidden: !today.moreTags},
      h('div', {class: 'tag-block'}, h('h4', {}, '나만의 활동'), h('div', {class: 'chips'}, [...state.customTags, ...other].map(chip),
        h('button', {type: 'button', class: 'chip add', onclick: () => go('settings')}, icon('plus', 14), '추가'))));
    const toggle = h('button', {type: 'button', class: 'text-btn more-toggle', 'aria-expanded': String(today.moreTags), onclick: () => { today.moreTags = !today.moreTags; renderTags(); }}, today.moreTags ? '접기' : '더 보기 · 나만의 활동');
    fill(T.tagsBox, h('div', {class: 'chips'}, quick, toggle), more);
    T.tagButtons = [...T.tagsBox.querySelectorAll('[data-tag]')];
  }
  function syncTags() {
    if (!T.tagButtons) return;
    const e = activeEntry();
    const selected = new Set(e ? e.tags : []);
    for (const b of T.tagButtons) b.setAttribute('aria-pressed', String(selected.has(b.dataset.tag)));
  }
  function renderComposerPhotos() {
    if (!T.photoGrid) return;
    const e = activeEntry();
    const ids = e ? e.photoIds : [];
    T.photoGrid.hidden = !ids.length;
    const figs = ids.map((pid, i) => {
      const img = h('img', {alt: '내 사진 ' + (i + 1), loading: 'lazy'});
      return h('figure', {class: 'thumb'}, img, i === 0 ? h('span', {class: 'cover-tag'}, '대표') : null,
        h('button', {type: 'button', class: 'thumb-remove', 'aria-label': (i + 1) + '번째 사진 지우기', onclick: () => confirmRemovePhoto(e.id, pid, renderComposerPhotos)}, icon('close', 14)));
    });
    fill(T.photoGrid, ...figs);
    photoSrcs(ids).then(srcs => srcs.forEach((src, i) => { const img = figs[i] && figs[i].querySelector('img'); if (img && src) img.src = src; })).catch(() => {});
  }
  function renderSaveState() {
    if (!T.saveState) return;
    const e = activeEntry();
    const map = {
      idle: e ? '이 기기에 저장돼 있어요' : '적기 시작하면 자동으로 저장돼요',
      pending: '적는 중… 잠시 뒤 자동 저장',
      saving: '저장하는 중…',
      saved: '저장됨' + (e ? ' · ' + timeText(e.updatedAt) : ''),
      empty: '내용이 비어 있어요. 지우려면 달력의 엽서에서 삭제를 눌러 주세요.',
      conflict: '다른 창과 내용이 달라 저장을 멈췄어요',
      error: today.saveError || '저장하지 못했어요'
    };
    T.saveState.className = 'save-state ' + today.saveState;
    fill(T.saveState, map[today.saveState] || '',
      today.saveState === 'error' ? h('button', {type: 'button', class: 'text-btn', onclick: () => saveText()}, '다시 저장') : null);
  }
  function renderConflict() {
    if (!T.conflictBox) return;
    const c = today.conflict;
    T.conflictBox.hidden = !c;
    if (!c) return;
    fill(T.conflictBox, 
      h('strong', {}, '다른 창에서 이 기록의 글이 바뀌었어요.'),
      h('p', {}, '지금 쓴 글은 입력칸에 그대로 있어요. 어느 쪽을 남길지 골라 주세요.'),
      h('blockquote', {}, c.latest.original || '(다른 창의 글이 비어 있어요)'),
      h('div', {class: 'row-actions'},
        h('button', {type: 'button', class: 'ghost-btn', onclick: () => resolveConflict(true)}, '다른 창의 글 불러오기'),
        h('button', {type: 'button', class: 'primary-btn', onclick: () => resolveConflict(false)}, '지금 쓴 글로 저장')));
  }
  function finishComposer() {
    if (today.voice) { today.voice.userStop = true; try { today.voice.rec.stop(); } catch (e) { /* 이미 끝남 */ } }
    flushText().then(() => {
      if (today.conflict || today.saveState === 'error') return;
      const e = activeEntry();
      if (!e) { resetToday(); return; }
      today.mode = 'done'; today.form = null;
      lsDel(LS.draft);
      // 폰 v2: 다 쓰면 위로 한마디·질문 하나·선인의 문장을 바로 건넨다(이미 받은 질문이 있으면 그대로 둔다).
      if (surface === 'web' && !e.question && window.MalloReflect) setReflection(e.id, {quiet: true}).then(() => { if (state.view === 'today') renderToday(); });
      else renderToday();
    });
  }
  function buildDone() {
    const e = activeEntry();
    if (!e) { today.mode = 'fresh'; return; }
    fill(T.done, h('div', {class: 'done-note'}, icon('check', 18), h('span', {}, '마음을 남겼어요. 아래 질문에 천천히 답해 봐도 좋아요.')), postcard(e, {from: 'today'}));
    const box = T.done.querySelector('.pc-reflect');
    if (box) setTimeout(() => box.scrollIntoView({behavior: 'smooth', block: 'center'}), 120);
  }
  /* 폰 v2: 규칙으로 고른 위로·질문·문장을 기록에 넣는다. 답한 질문은 지난 질문으로 옮겨 둔다. */
  function setReflection(id, opts) {
    return enqueue(async () => {
      const e = state.entries.get(id);
      if (!e) return null;
      const past = [...(e.pastReflections || [])];
      if (e.question && e.answer) past.push({question: e.question, answer: e.answer, source: e.questionSource, at: Date.now()});
      const r = window.MalloReflect.make(e, past.length + (e.question ? 1 : 0));
      return updateLatest(e, {question: r.question, questionSource: 'mallo-rule', comfort: r.comfort, quoteId: r.quoteId, answer: '', pastReflections: past}, {question: e.question});
    }).then(saved => {
      if (!(opts && opts.quiet)) { toast('새 질문을 건넸어요. 답은 원할 때만 써도 돼요.'); refreshViews(); }
      return saved;
    }).catch(err => { toast(describeError(err), 4200); return null; });
  }

  /* ---------- 오늘 · 시안 D "말로 쓰는 한 문장" (팝업 · v3 P0) ----------
     기준 문서: prototypes/mallo/DESIGN.md · 원본 시안: design/lab-src/p-d-sentence.js
     - "오늘은 [표정] 하루였어요. [무엇을] 했고, 기억에 남는 건 [말로 남기기]." 빈칸을 채우는 것이 곧 기록이다.
     - 저장은 위의 v2 규칙(pickMood · saveText · undoLast · 다른 창과 충돌 확인)을 그대로 쓰고, 화면만 문장으로 바꾼다.
     - 움직임은 확장 안의 vendor/motion.js(Motion 15.0.1, MIT)를 쓰고, 없으면 Web Animations API로 같은 동작을 한다.
     - 낱말 올라오기는 React Bits 'RotatingText', 문장 흐림→선명은 'BlurText' 방식을 바닐라로 옮겼다(MIT + Commons Clause). */
  const D = {picking: null, editing: false, pop: null, popAnchor: null, popDone: null, sceneNote: false, scene: '', sig: '', stale: false, pickedAt: 0,
    preview: '', voice: null, voiceNote: '', voiceUsed: false, root: null, strip: null, sceneNoteEl: null, hint: null, foot: null, ta: null, micBtn: null, voiceEl: null};
  const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const spring = (bounce, duration) => ({type: 'spring', bounce, duration});
  /* 모든 움직임은 이 함수 하나로: Motion이 있으면 Motion, 없으면 Web Animations API, '움직임 줄이기'면 길이 0.
     spring은 키프레임 2개까지(Motion 규칙). 끝나면 인라인 값을 지워 CSS 상태(호버 등)로 돌아가게 한다. */
  function anim(el, frames, opts) {
    if (!el || !el.isConnected) return Promise.resolve();
    opts = reducedMotion() ? {duration: 0} : (opts || {duration: 0.3});
    const clear = () => { for (const k of Object.keys(frames)) el.style[k] = ''; };
    const lib = window.Motion && typeof window.Motion.animate === 'function' ? window.Motion : null;
    if (lib) {
      try { const c = lib.animate(el, frames, opts); return (c && c.finished ? c.finished : Promise.resolve()).then(clear, clear); }
      catch (e) { /* 아래 Web Animations API로 */ }
    }
    if (typeof el.animate !== 'function') return Promise.resolve();
    const kf = {};
    for (const [k, v] of Object.entries(frames)) kf[k] = [].concat(v).map(String);
    const a = el.animate(kf, {
      duration: (opts.duration == null ? 0.3 : opts.duration) * 1000, delay: (opts.delay || 0) * 1000, fill: 'both',
      easing: opts.type === 'spring' ? 'cubic-bezier(.2,.9,.25,1.12)' : Array.isArray(opts.ease) ? 'cubic-bezier(' + opts.ease.join(',') + ')' : 'ease-out'
    });
    return a.finished.then(() => a.cancel(), () => {});
  }
  /* FLIP: 누른 표정이 있던 자리(first)에서 지금 자리로 미끄러지게 */
  function flipFrom(el, first, opts) {
    if (!el || !first || !first.width) return Promise.resolve();
    const last = el.getBoundingClientRect();
    if (!last.width) return Promise.resolve();
    el.style.transformOrigin = '0 0';
    const from = 'translate(' + (first.left - last.left) + 'px,' + (first.top - last.top) + 'px) scale(' + first.width / last.width + ',' + first.height / last.height + ')';
    return anim(el, {transform: [from, 'translate(0px,0px) scale(1,1)']}, opts).then(() => { el.style.transformOrigin = ''; });
  }
  const focusD = sel => { const el = view.querySelector(sel); if (el) el.focus({preventScroll: true}); return !!el; };

  /* 한국어: 조사는 받침으로 고른다(M.josa). ['산책','휴식','일'] → '산책, 휴식과 일' */
  const withJosa = (word, pair) => { const [a, b] = pair.split('/'); return word + M.josa(word, a, b); };
  function joinKo(tags) {
    const ws = (tags || []).map(M.tagName).filter(Boolean);
    if (ws.length < 2) return ws.join('');
    return ws.slice(0, -2).map(w => w + ', ').join('') + withJosa(ws[ws.length - 2], '과/와') + ' ' + ws[ws.length - 1];
  }
  const actsPhrase = tags => { const j = joinKo(tags); return j ? withJosa(j, '을/를') : ''; };
  const clipText = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() + '…' : s);
  // 지금 표정이면 낱말(차분한), 예전 체계의 기분이면 저장된 라벨을 그대로 쓴다(바꿔 부르지 않는다).
  const moodWord = m => (m.known && m.adj ? m.adj : '‘' + m.label + '’ 기분의');
  function sentenceOf(e) {
    const m = M.moodOf(e), acts = actsPhrase(e.tags), adj = m ? moodWord(m) : '';
    let lead = adj && acts ? adj + ' 하루였고, ' + acts + ' 했어요.' : adj ? adj + ' 하루였어요.' : acts ? acts + ' 했어요.' : '';
    const quote = (e.original || '').trim();
    if (!lead && !quote) lead = (e.photoIds || []).length ? '사진 ' + e.photoIds.length + '장을 남겼어요.' : (e.polished || '').trim() ? 'AI 초안만 있는 기록이에요.' : '빈 기록이에요.';
    return {lead, quote};
  }
  const dDate = () => (today.form && today.form.date) || (activeEntry() || {}).date || today.newDate || M.dayKey();
  const dDayWord = key => (key === M.dayKey() ? '오늘' : fmt.short.format(M.dateOf(key)));
  const sceneKeyD = () => { const e = activeEntry(); return D.scene || (e ? e.scene : state.scene); };
  function dWord(text, mark, inline) {
    const w = inline ? h('span', {class: 'd-word is-inline'}, text)
      : h('span', {class: 'd-word'}, h('span', {class: 'd-sweep', 'aria-hidden': 'true'}), h('span', {class: 'd-txt'}, text));
    if (mark) w.style.setProperty('--mark', mark);
    return w;
  }
  /* 낱말이 채워질 때: 글자는 아래에서 올라오고(RotatingText 방식) 형광펜이 왼쪽부터 그어진다 */
  function sweepD(slot) {
    const w = slot && slot.querySelector('.d-word');
    if (!w) return;
    if (w.classList.contains('is-inline')) { anim(w, {backgroundSize: ['0% .42em', '100% .42em']}, {duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.05}); return; }
    anim(w.querySelector('.d-txt'), {transform: ['translateY(70%)', 'translateY(0%)'], opacity: [0, 1]}, spring(0.25, 0.45));
    anim(w.querySelector('.d-sweep'), {transform: ['scaleX(0)', 'scaleX(1)']}, {duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.12});
  }
  /* 화면에 보이는 내용의 요약. 저장이 끝나 수정 번호만 바뀐 경우에는 다시 그리지 않는다(움직이는 중인 낱말이 끊기지 않게). */
  function sigD() {
    const e = activeEntry(), dateKey = dDate();
    const others = entriesList().filter(x => x.date === dateKey && x.id !== today.activeId).map(x => [x.id, x.mood, x.tags.join('|'), x.original, x.photoIds.length, x.sample]);
    return JSON.stringify([today.activeId, today.shownMood, e ? e.tags.join('|') : '', e ? e.original : '', sceneKeyD(), dateKey, others]);
  }
  function refreshTodayD() {
    if (D.pop || (D.editing && today.form)) { if (sigD() !== D.sig) D.stale = true; paintHintD(); paintFootD(); return; }
    if (sigD() !== D.sig) renderTodayD(); else { paintHintD(); paintFootD(); }
  }

  function renderTodayD() {
    if (D.pop) closePopD(true);
    D.stale = false;
    const e = activeEntry(), dateKey = dDate();
    const mood = today.shownMood ? (M.MOOD_BY_KEY[today.shownMood] ? M.moodOf({mood: today.shownMood}) : M.moodOf(e)) : null;
    const picking = D.picking == null ? !mood : D.picking;
    const editing = D.editing && !!today.form;
    if (!editing) D.editing = false;
    D.ta = null; D.micBtn = null; D.voiceEl = null;

    D.strip = h('section', {class: 'd-strip', 'aria-label': '오늘의 풍경'});
    D.sceneNoteEl = h('p', {class: 'd-scene-note', id: 'dSceneNote', hidden: true});
    paintStripD();

    // ① 오늘은 [표정] 하루였어요.
    let moodSlot;
    if (picking) {
      moodSlot = h('span', {class: 'd-slot d-pick', role: 'group', 'aria-label': '기분 고르기 · 누르면 바로 저장돼요',
        onkeydown: ev => { if (ev.key === 'Escape' && mood) { ev.preventDefault(); D.picking = null; D.preview = ''; renderTodayD(); focusD('.d-chosen'); } }},
      M.MOODS.map(m => h('button', {type: 'button', class: 'd-face', 'data-mood': m.key, title: m.label, 'aria-label': m.label + ' · 누르면 바로 저장', 'aria-pressed': String(today.shownMood === m.key),
        onclick: ev => dPickMood(m.key, ev.currentTarget), onpointerenter: () => dPreview(m.label), onpointerleave: () => dPreview(''), onfocus: () => dPreview(m.label), onblur: () => dPreview('')},
      F.face(m.key, 28))));
    } else {
      moodSlot = h('button', {type: 'button', class: 'd-slot d-chosen', 'aria-label': '기분 ' + mood.label + ' · 눌러서 바꾸기', onclick: dRepick},
        F.face(mood, 24), dWord(moodWord(mood), mood.mark));
    }
    // ② [무엇을] 했고,
    const acts = actsPhrase(e ? e.tags : []);
    const actSlot = h('button', {type: 'button', class: 'd-slot d-act' + (acts ? ' is-filled' : ''), 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
      'aria-label': acts ? '활동: ' + acts + ' · 바꾸기' : '무엇을 했는지 고르기', onclick: ev => openActsD(ev.currentTarget)},
    acts ? dWord(acts, null, true) : h('span', {class: 'd-ph'}, '무엇을'));
    // ③ 기억에 남는 건 [말로 남기기].
    let saySlot;
    if (editing) {
      const ta = h('textarea', {class: 'd-edit', rows: '2', maxlength: '8000', placeholder: '말하듯 적어 주세요', 'aria-label': '기억에 남는 것', 'aria-describedby': 'dHint'});
      ta.value = today.form.values.original;
      ta.addEventListener('input', () => dTyping(ta));
      ta.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229) { ev.preventDefault(); dSaveSay(); }
        else if (ev.key === 'Escape') { ev.preventDefault(); dEndEdit(); }
      });
      D.ta = ta;
      D.micBtn = h('button', {type: 'button', class: 'ui-btn', 'data-variant': 'ghost', 'data-size': 'sm', 'aria-pressed': 'false', onclick: dVoice});
      D.voiceEl = h('span', {class: 'd-voice-note', role: 'status'}, D.voiceNote);
      paintMicD();
      saySlot = h('span', {class: 'd-editor'}, ta,
        h('span', {class: 'd-edit-actions'}, D.micBtn, h('span', {class: 'd-flex'}),
          h('button', {type: 'button', class: 'ui-btn', 'data-variant': 'ghost', 'data-size': 'sm', onclick: () => dEndEdit()}, '취소'),
          h('button', {type: 'button', class: 'ui-btn', 'data-size': 'sm', onclick: dSaveSay}, '남기기')),
        D.voiceEl);
      requestAnimationFrame(() => autosizeD(ta));
    } else {
      const text = e ? e.original.trim() : '';
      saySlot = h('button', {type: 'button', class: 'd-slot d-say' + (text ? ' is-filled' : ''), title: text ? text.slice(0, 300) : null,
        'aria-label': text ? '기억에 남는 것: ' + clipText(text, 120) + ' · 고치기' : '기억에 남는 것 말로 남기기', onclick: dOpenSay},
      text ? dWord('“' + clipText(text, 80) + '”', null, true) : h('span', {class: 'd-ph'}, '말로 남기기'),
      // 문장 끝 마침표를 버튼 안에 둔다: 버튼은 한 덩어리로 줄을 차지해서, 밖에 두면 긴 글일 때 '.'만 다음 줄로 떨어진다(v3.0.1).
      h('span', {class: 'd-end', 'aria-hidden': 'true'}, '.'));
    }
    const soft = !e && !mood;
    const s1 = h('p', {class: 'd-sent'}, h('span', {class: 'd-w'}, dDayWord(dateKey) + '은 '), moodSlot, h('span', {class: 'd-w'}, ' 하루였어요.'));
    const s2 = h('p', {class: 'd-sent d-rest' + (soft ? ' is-soft' : '')}, actSlot, h('span', {class: 'd-w'}, ' 했고,'));
    const s3 = h('p', {class: 'd-sent d-rest' + (soft ? ' is-soft' : '')}, h('span', {class: 'd-w'}, '기억에 남는 건 '), saySlot);
    D.hint = h('p', {class: 'd-hint', id: 'dHint'});
    paintHintD();
    D.foot = h('footer', {class: 'd-foot'});
    paintFootD();
    D.root = h('div', {class: 'd-root'}, D.strip, D.sceneNoteEl,
      h('section', {class: 'd-today', 'aria-label': dDayWord(dateKey) + '의 한 문장'}, s1, s2, s3, D.hint),
      othersD(dateKey), D.foot);
    fill(view, D.root);
    D.sig = sigD();
  }

  function paintStripD() {
    if (!D.strip) return;
    const key = sceneKeyD(), s = M.SCENES[key] || M.SCENES.jeju, credit = state.credits[s.key] || {}, dateKey = dDate();
    const kind = credit.generated === false ? '사진' : 'AI로 그린 풍경';
    const had = D.strip.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    fill(D.strip,
      h('img', {class: 'd-strip-img', src: 'scenery/' + s.key + '.webp', alt: credit.alt || s.label, decoding: 'async'}),
      h('button', {type: 'button', class: 'd-scene-info', 'data-k': 'info', 'aria-expanded': String(D.sceneNote), 'aria-controls': 'dSceneNote',
        'aria-label': (credit.label || s.label) + ' · ' + kind + ' · 이미지 정보', onclick: () => { D.sceneNote = !D.sceneNote; paintStripD(); }}, h('span', {}, kind)),
      h('time', {class: 'd-strip-date', datetime: dateKey}, fmt.day.format(M.dateOf(dateKey))),
      h('div', {class: 'd-scenes', role: 'group', 'aria-label': '풍경 고르기'}, Object.values(M.SCENES).map(x =>
        h('button', {type: 'button', 'data-k': x.key, 'aria-pressed': String(x.key === s.key), 'aria-label': x.label, onclick: () => { D.scene = x.key; pickScene(x.key); paintStripD(); }},
          x.label.split(' ').pop()))));
    if (had) { const b = D.strip.querySelector('[data-k="' + had + '"]'); if (b) b.focus({preventScroll: true}); }
    if (D.sceneNoteEl) {
      D.sceneNoteEl.hidden = !D.sceneNote;
      D.sceneNoteEl.textContent = (credit.label || s.label) + ' · ' + (credit.credit || 'AI로 생성한 풍경 이미지') + '. 실제 장소를 찍은 사진이 아니라 분위기를 위한 배경이에요.';
    }
  }
  function dPreview(label) { D.preview = label; paintHintD(); }
  function paintHintD() {
    const el = D.hint;
    if (!el) return;
    el.removeAttribute('role');
    if (today.slipError) {
      el.setAttribute('role', 'alert');
      fill(el, h('span', {class: 'd-err'}, today.slipError.message), ' ',
        h('button', {type: 'button', class: 'd-link', onclick: () => { const r = today.slipError && today.slipError.retry; today.slipError = null; paintHintD(); if (r) r(); }}, '다시 시도'));
      return;
    }
    const e = activeEntry();
    fill(el, D.preview ? '‘' + D.preview + '’ — 누르면 바로 저장돼요'
      : D.editing && today.form ? 'Enter로 남겨요 · Shift+Enter는 줄바꿈 · Esc는 취소'
        : today.activeId && !e ? '저장하는 중…'
          : !e ? '표정 하나를 누르면 바로 저장돼요 · 빈칸은 채우고 싶을 때만'
            : '이 기기에 저장됨 · ' + timeText(e.updatedAt || e.createdAt) + ' · 낱말을 누르면 고칠 수 있어요');
  }
  function paintFootD() {
    if (!D.foot) return;
    const dateKey = dDate(), count = entriesList().filter(x => x.date === dateKey).length;
    fill(D.foot,
      h('div', {class: 'd-foot-row'},
        h('p', {class: 'd-count'}, dDayWord(dateKey) + ' 남긴 기록 ', h('b', {}, count + '개')),
        h('div', {class: 'd-foot-actions'},
          count ? h('button', {type: 'button', class: 'ui-btn', 'data-variant': 'ghost', 'data-size': 'sm', onclick: () => go('calendar', dateKey)}, '달력에서 보기', icon('external', 13)) : null,
          today.activeId ? h('button', {type: 'button', class: 'ui-btn', 'data-variant': 'outline', 'data-size': 'sm', onclick: () => startNew()}, icon('plus', 14), '새 문장') : null)),
      hasChrome && chrome.sidePanel ? h('p', {class: 'd-more'}, '사진 붙이기와 AI 도움은 ', h('button', {type: 'button', class: 'd-link', onclick: openPanel}, '사이드 패널'), '에서 이어서 할 수 있어요.') : null);
  }
  function itemD(e) {
    const s = sentenceOf(e), m = M.moodOf(e);
    return h('article', {class: 'd-item'},
      h('span', {class: 'd-item-mark'}, m ? F.face(m, 20) : h('span', {class: 'd-dash', 'aria-hidden': 'true'})),
      h('div', {}, h('p', {class: 'd-item-s'}, s.lead, s.quote ? h('span', {class: 'd-item-q'}, (s.lead ? ' ' : '') + '“' + clipText(s.quote, 60) + '”') : null),
        h('p', {class: 'd-item-meta'}, [timeText(M.timeOf(e)), e.sample ? '시연용 기록' : '', (e.photoIds || []).length ? '사진 ' + e.photoIds.length + '장' : ''].filter(Boolean).join(' · '))));
  }
  function othersD(dateKey) {
    const others = entriesList().filter(x => x.date === dateKey && x.id !== today.activeId).sort(M.byTime).reverse();
    if (!others.length) return null;
    return h('section', {class: 'd-others', 'aria-label': dDayWord(dateKey) + ' 남긴 다른 문장'},
      h('p', {class: 'd-label'}, dDayWord(dateKey) + ' 남긴 다른 문장 ' + others.length + '개'),
      others.slice(0, 3).map(itemD),
      others.length > 3 ? h('button', {type: 'button', class: 'd-link', onclick: () => go('calendar', dateKey)}, '나머지 ' + (others.length - 3) + '개는 달력에서 보기') : null);
  }

  /* 표정 한 번 = 저장. 같은 세션에서 다른 표정을 누르면 기록이 늘지 않고 기분만 바뀐다(v2 pickMood 규칙). */
  function dPickMood(key, btn) {
    const m = M.MOOD_BY_KEY[key];
    D.preview = '';
    if (today.activeId && today.shownMood === key) { D.picking = null; renderTodayD(); focusD('.d-chosen'); return; }
    const svg = btn && btn.querySelector('svg');
    const first = svg ? svg.getBoundingClientRect() : null;
    const prev = today.shownMood, firstSave = !today.activeId;
    D.picking = null; D.pickedAt = performance.now();
    const done = pickMood(key); // 이 줄에서 today.shownMood · today.activeId가 바로 바뀐다
    renderTodayD();
    const chosen = view.querySelector('.d-chosen');
    if (chosen) { flipFrom(chosen.querySelector('svg'), first, spring(0.3, 0.55)); sweepD(chosen); }
    if (firstSave) view.querySelectorAll('.d-rest').forEach((p, i) => anim(p, {opacity: [0.3, 1], filter: ['blur(4px)', 'blur(0px)']}, {duration: 0.5, delay: 0.15 + i * 0.08}));
    focusD('.d-chosen');
    Promise.resolve(done).then(r => {
      if (!r || r.stale) return;
      if (!r.ok) { renderTodayD(); return; }
      paintHintD(); paintFootD();
      toast((prev ? '바꿨어요 · ' : '남겼어요 · ') + m.adj + ' 하루', 5200, {label: '되돌리기', onClick: dUndo});
    });
  }
  function dRetryMood(key) { D.picking = null; dPickMood(key, null); }
  function dRepick() {
    if (performance.now() - D.pickedAt < 450) return; // 더블클릭의 두 번째 누름으로 표정이 다시 펼쳐지지 않게
    D.picking = true;
    renderTodayD();
    view.querySelectorAll('.d-face').forEach((f, i) => anim(f, {transform: ['scale(.5)', 'scale(1)'], opacity: [0, 1]}, Object.assign(spring(0.4, 0.4), {delay: 0.035 * i})));
    if (!focusD('.d-face[aria-pressed="true"]')) focusD('.d-face');
  }
  function dUndo() { if (D.pop) closePopD(true); return undoLast(); }
  function pushUndoD(step) { today.undo.push(step); if (today.undo.length > 10) today.undo.shift(); touchCurrent(); }

  /* 활동 빈칸: shadcn/ui Popover + Command 구조(찾기 · 여러 개 고르기 · 새로 쓰기 · 완료) */
  function closePopD(skipFocus) {
    const p = D.pop, anchor = D.popAnchor;
    if (!p) return;
    D.pop = null; D.popAnchor = null; D.popDone = null;
    if (anchor && anchor.isConnected) { anchor.setAttribute('aria-expanded', 'false'); if (!skipFocus) anchor.focus({preventScroll: true}); }
    anim(p, {opacity: [1, 0]}, {duration: 0.12}).then(() => p.remove());
  }
  function openActsD(anchor) {
    if (D.pop) { if (D.popDone) D.popDone(); return; }
    const e = activeEntry();
    const prev = e ? e.tags.slice() : [];
    const sel = new Set(prev), added = [];
    const options = () => [...new Set([...M.QUICK_TAGS, ...state.customTags, ...prev, ...added])];
    const input = h('input', {class: 'd-cmd-input', type: 'text', maxlength: '20', placeholder: '활동 찾기 · 새로 쓰기', 'aria-label': '활동 찾기 또는 새로 쓰기', autocomplete: 'off'});
    const list = h('div', {class: 'd-cmd-list', role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': '활동'});
    function renderList(focusTag) {
      const q = input.value.trim(), all = options();
      const shown = all.filter(t => !q || M.tagName(t).includes(q) || t.includes(q));
      const kids = shown.map(t => h('button', {type: 'button', role: 'option', class: 'd-opt', 'data-tag': t, 'aria-selected': String(sel.has(t)),
        onclick: () => { if (sel.has(t)) sel.delete(t); else sel.add(t); renderList(t); }}, h('span', {class: 'd-check', 'aria-hidden': 'true'}), h('span', {}, t)));
      if (q && !all.some(t => M.tagName(t) === M.tagName(q))) kids.push(h('button', {type: 'button', class: 'd-opt is-new', onclick: () => addNew(q)}, '＋ ‘' + q + '’ 새로 쓰기'));
      fill(list, kids.length ? kids : h('p', {class: 'd-cmd-empty'}, '찾는 활동이 없어요'));
      if (focusTag) { const b = [...list.querySelectorAll('.d-opt')].find(x => x.dataset.tag === focusTag); if (b) b.focus({preventScroll: true}); }
    }
    function addNew(q) {
      const name = q.trim().slice(0, 20);
      if (!name) return;
      const same = options().find(t => M.tagName(t) === M.tagName(name));
      if (!same) added.push(name);
      sel.add(same || name);
      input.value = '';
      renderList();
      input.focus({preventScroll: true});
    }
    function done() {
      if (D.pop !== pop) return;
      const all = options();
      const cur = activeEntry(), before = cur ? cur.tags.slice() : [];
      const tags = [...before.filter(t => sel.has(t)), ...all.filter(t => sel.has(t) && !before.includes(t))];
      closePopD();
      const unchanged = tags.length === before.length && tags.every((t, i) => t === before[i]);
      if (unchanged || (!tags.length && !cur)) { if (D.stale) renderTodayD(); return; }
      const fresh = tags.filter(t => added.includes(t) && !state.customTags.includes(t));
      if (fresh.length) { const next = [...state.customTags, ...fresh]; S.setMeta('customTags', next).then(() => { state.customTags = next; }).catch(() => {}); }
      dSaveTags(tags, before);
    }
    function cancel() { if (D.pop !== pop) return; closePopD(); if (D.stale) renderTodayD(); }
    input.addEventListener('input', () => renderList());
    input.addEventListener('keydown', ev => {
      if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) { ev.preventDefault(); const q = input.value.trim(); if (q) addNew(q); else done(); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); const b = list.querySelector('.d-opt'); if (b) b.focus({preventScroll: true}); }
    });
    list.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      ev.preventDefault();
      const opts = [...list.querySelectorAll('.d-opt')], i = opts.indexOf(document.activeElement);
      if (ev.key === 'ArrowUp' && i <= 0) { input.focus({preventScroll: true}); return; }
      const n = opts[Math.max(0, Math.min(opts.length - 1, i + (ev.key === 'ArrowDown' ? 1 : -1)))];
      if (n) n.focus({preventScroll: true});
    });
    const pop = h('div', {class: 'ui-popover d-pop', role: 'dialog', 'aria-label': '무엇을 했나요', onkeydown: ev => { if (ev.key === 'Escape') { ev.preventDefault(); cancel(); } }},
      input, list,
      h('div', {class: 'd-pop-foot'}, h('span', {class: 'd-pop-hint'}, '여러 개 고를 수 있어요'),
        h('button', {type: 'button', class: 'ui-btn', 'data-size': 'sm', onclick: done}, '완료')));
    D.pop = pop; D.popAnchor = anchor; D.popDone = done;
    anchor.setAttribute('aria-expanded', 'true');
    renderList();
    D.root.append(pop);
    placePopD(pop, anchor, list);
    anim(pop, {opacity: [0, 1], transform: ['translateY(-4px) scale(.98)', 'translateY(0px) scale(1)']}, spring(0.2, 0.35));
    input.focus({preventScroll: true});
  }
  function placePopD(pop, anchor, list) {
    const rr = D.root.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    const W = D.root.clientWidth, w = Math.min(300, W - 24);
    pop.style.width = w + 'px';
    pop.style.left = Math.round(Math.max(12, Math.min(ar.left - rr.left, W - w - 12))) + 'px';
    // 툴바 팝업 창은 높이 600px까지만 커진다. 아래 자리가 모자라면 목록을 줄이고, 그래도 모자라면 위로 연다.
    const limit = Math.max(isPopup ? 600 : window.innerHeight, document.documentElement.scrollHeight);
    const below = limit - (ar.bottom + window.scrollY) - 16;
    let ph = pop.offsetHeight;
    if (ph > below && below >= 170) { list.style.maxHeight = Math.max(90, list.offsetHeight - (ph - below)) + 'px'; ph = pop.offsetHeight; }
    pop.style.top = Math.round(ph <= below ? ar.bottom - rr.top + 8 : Math.max(8, ar.top - rr.top - ph - 8)) + 'px';
  }
  // 팝오버 바깥을 누르면 고른 것을 그대로 남기고 닫는다(고른 것이 사라지지 않게). Esc는 취소.
  document.addEventListener('pointerdown', ev => {
    if (!D.pop || D.pop.contains(ev.target) || (D.popAnchor && D.popAnchor.contains(ev.target))) return;
    if (D.popDone) D.popDone();
  }, true);
  function dSaveTags(tags, before) {
    if (!today.activeId) today.activeId = M.newId();
    const id = today.activeId;
    let created = false;
    paintHintD();
    enqueue(async () => {
      const entry = state.entries.get(id);
      if (!entry) { created = true; return ensureCreated({tags}); }
      return updateLatest(entry, {tags}, {tags: entry.tags});
    }).then(() => {
      if (today.activeId !== id) return;
      pushUndoD({type: 'tags', id, tags: before, created});
      renderTodayD();
      sweepD(view.querySelector('.d-act'));
      focusD('.d-act');
      toast(tags.length ? actsPhrase(tags) + ' 했다고 남겼어요' : '활동을 비웠어요', 5200, {label: '되돌리기', onClick: dUndo});
    }).catch(err => {
      if (today.activeId === id && !state.entries.has(id) && !(today.form && today.form.id === id)) today.activeId = null;
      toast(describeError(err), 4200);
      renderTodayD();
    });
  }

  /* 말로 남기기: Enter = 남기기(한글 조합 중이면 무시), Shift+Enter = 줄바꿈, Esc = 취소.
     쓰는 동안 임시 글을 이 기기에 적어 두고, 팝업이 닫히면(pagehide) v2 규칙대로 저장한다. */
  function autosizeD(ta) { if (!ta || !ta.isConnected) return; ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 180) + 'px'; }
  function dOpenSay() {
    if (D.pop) closePopD(true);
    const e = activeEntry();
    if (!today.form || (e && today.form.id !== e.id)) today.form = makeForm(e);
    D.editing = true; D.voiceNote = ''; D.voiceUsed = false;
    renderTodayD();
    requestAnimationFrame(() => { if (D.ta) { D.ta.focus({preventScroll: true}); const n = D.ta.value.length; D.ta.setSelectionRange(n, n); } });
  }
  function dTyping(ta, fromVoice) {
    const f = today.form;
    if (!f) return;
    retargetForm(f);
    f.values.original = ta.value.slice(0, 8000);
    const kind = fromVoice ? 'voice' : 'typed';
    if (!f.inputs.includes(kind)) f.inputs.push(kind);
    writeDraft();
    autosizeD(ta);
  }
  function dSaveSay() {
    const f = today.form;
    if (!f) { dEndEdit(); return; }
    if (D.voice) D.voice.stop();
    if (D.ta) f.values.original = D.ta.value.slice(0, 8000);
    retargetForm(f);
    const before = state.entries.get(f.id);
    const prevText = before ? before.original : '';
    if (!textDirty(f) || (!before && !f.values.original.trim())) { dEndEdit(); return; }
    saveText().then(() => {
      if (today.form !== f) return;
      if (today.conflict) { dConflict(); return; }
      if (today.saveState === 'error') { toast(today.saveError || '저장하지 못했어요. 다시 시도해 주세요.', 4200); return; }
      if (today.saveState === 'empty') { toast('글을 모두 지우면 저장하지 않아요. 기록을 지우려면 달력의 엽서에서 삭제를 눌러 주세요.', 4600); dEndEdit(); return; }
      const saved = state.entries.get(f.id);
      if (!saved) { dEndEdit(); return; }
      pushUndoD({type: 'text', id: saved.id, original: prevText, created: !before});
      dEndEdit(true);
      toast(before ? '문장을 이어 썼어요' : '글만 있는 문장을 남겼어요', 5200, {label: '되돌리기', onClick: dUndo});
    });
  }
  function dEndEdit(sweep) {
    if (D.voice) D.voice.abort();
    D.editing = false; D.voiceNote = ''; D.voiceUsed = false;
    today.form = null; today.conflict = null; today.saveState = 'idle';
    lsDel(LS.draft);
    renderTodayD();
    if (sweep) sweepD(view.querySelector('.d-say'));
    focusD('.d-say');
  }
  function dConflict() {
    const c = today.conflict, f = today.form;
    if (!c || !f) return;
    showSheet('다른 창에서 이 글이 바뀌었어요', [
      h('p', {}, '방금 쓴 글은 편집칸에 그대로 있어요. 어느 쪽을 남길지 골라 주세요.'),
      h('p', {class: 'field-label'}, '다른 창의 글'),
      h('blockquote', {}, c.latest.original || '(비어 있어요)')
    ], [
      ['다른 창의 글 불러오기', () => { remember(c.latest); dEndEdit(); toast('다른 창에서 쓴 글을 불러왔어요.'); }],
      ['지금 쓴 글로 저장', () => {
        remember(c.latest); today.conflict = null;
        const prevText = c.latest.original;
        return saveText({force: true}).then(() => {
          if (today.conflict || today.saveState === 'error') { toast(today.saveError || '저장하지 못했어요. 다시 시도해 주세요.', 4200); return; }
          pushUndoD({type: 'text', id: f.id, original: prevText, created: false});
          dEndEdit(true);
          toast('지금 쓴 글로 저장했어요.', 5200, {label: '되돌리기', onClick: dUndo});
        });
      }, 'primary']
    ]);
  }
  function paintMicD() {
    if (!D.micBtn) return;
    D.micBtn.setAttribute('aria-pressed', String(!!D.voice));
    fill(D.micBtn, icon('mic', 15), D.voice ? '그만 듣기' : '말로');
  }
  function dVoice() {
    if (D.voice) { D.voice.stop(); return; }
    const note = msg => { D.voiceNote = msg; if (D.voiceEl) D.voiceEl.textContent = msg; };
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) { note('이 브라우저는 음성 입력을 지원하지 않아요. 키보드로 바로 적어 주세요.'); return; }
    let rec;
    try { rec = new Speech(); } catch (e) { note('음성 입력을 시작할 수 없어요. 키보드로 바로 적어 주세요.'); return; }
    rec.lang = 'ko-KR'; rec.continuous = false; rec.interimResults = false;
    rec.onresult = ev => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (!ev.results[i].isFinal || !D.ta) continue;
        D.ta.value = (D.ta.value.trimEnd() + ' ' + ev.results[i][0].transcript).trim().slice(0, 8000);
        D.voiceUsed = true;
        dTyping(D.ta, true);
      }
      note('말한 그대로 적었어요. 고칠 곳이 있으면 직접 고쳐 주세요.');
    };
    rec.onerror = ev => {
      const denied = ev.error === 'not-allowed' || ev.error === 'service-not-allowed';
      note(denied ? '마이크 권한이 없어 음성 입력을 하지 못했어요. 키보드로 바로 적어 주세요. 사이드 패널이나 전체 화면에서는 마이크 권한을 다시 물어볼 수 있어요.'
        : ev.error === 'no-speech' ? '들린 말이 없었어요. 다시 누르거나 키보드로 적어 주세요.'
          : '음성 인식을 쓸 수 없어요(' + (ev.error || '알 수 없음') + '). 키보드로 바로 적어 주세요.');
    };
    rec.onend = () => { if (D.voice === rec) D.voice = null; paintMicD(); };
    try { rec.start(); D.voice = rec; paintMicD(); note('듣고 있어요… 말을 마치면 그대로 적혀요.'); }
    catch (e) { rec.onerror({error: 'start'}); D.voice = null; paintMicD(); }
  }

  /* ---------- 엽서 (기록 카드) ---------- */
  function postmark(e) {
    const d = M.dateOf(e.date);
    return h('span', {class: 'postmark', 'aria-hidden': 'true'}, h('b', {}, (d.getMonth() + 1) + '.' + M.pad(d.getDate())), h('small', {}, timeText(e.createdAt) || d.getFullYear()));
  }
  function postcard(e, opts) {
    const mood = M.moodOf(e);
    const card = h('article', {class: 'postcard' + (state.focusEntry === e.id ? ' focus' : ''), id: 'pc-' + e.id, 'data-id': e.id});
    // 폰 v2: 풍경 사진 대신 고른 마음의 색 띠
    const head = h('div', {class: 'pc-band', style: '--band:' + (mood && mood.known ? mood.color : '#e4dfd3')},
      e.sample ? h('span', {class: 'sample-badge'}, '시연용 기록') : null,
      postmark(e));
    const moodRow = h('div', {class: 'pc-mood'},
      mood ? F.face(mood, 44) : h('span', {class: 'pc-note'}, F.note(30)),
      h('div', {}, h('strong', {}, mood ? mood.label : '기분 미선택'),
        h('small', {}, [fmt.full.format(M.dateOf(e.date)), timeText(e.createdAt), e.origin === 'mallo.entry.v1' ? '이전 말로일기에서 옮긴 기록' : '', (e.inputs || []).includes('voice') ? '말로 남김' : ''].filter(Boolean).join(' · '))));
    const quote = e.original.trim()
      ? h('blockquote', {class: 'pc-quote'}, e.original)
      : h('p', {class: 'pc-empty'}, mood ? '글 없이 기분만 남긴 기록이에요.' : '내용이 비어 있어요.');
    const shownTags = e.tags.filter((t, i) => e.tags.findIndex(o => M.tagName(o) === M.tagName(t)) === i); // 같은 활동은 한 번만 보여 준다(저장값은 그대로)
    const tags = shownTags.length ? h('ul', {class: 'pc-tags', 'aria-label': '고른 활동'}, shownTags.map(t => h('li', {}, t))) : null;
    const photos = e.photoIds.length ? photoStrip(e) : null;
    const reflect = reflectionBlock(e);
    const ai = e.polished || e.review ? h('details', {class: 'pc-ai'}, h('summary', {}, 'AI 초안 보기 ', h('small', {}, '원문과 따로 보관')),
      e.polished ? h('p', {}, e.polished) : null, e.review ? h('p', {class: 'pc-review'}, '대조: ' + e.review) : null) : null;
    const actions = h('div', {class: 'pc-actions'},
      h('button', {type: 'button', class: 'ghost-btn', onclick: () => editEntry(e.id)}, icon('pen', 16), '마음쓰기'),
      h('button', {type: 'button', class: 'ghost-btn', onclick: () => (surface === 'web' ? setReflection(e.id) : requestQuestion(e.id))}, icon('question', 16), e.question ? '다른 질문 받기' : '질문 받기'),
      h('button', {type: 'button', class: 'icon-btn danger', 'aria-label': '이 기록 삭제', title: '삭제', onclick: () => confirmDelete(e.id)}, icon('trash', 17)));
    card.append(head, h('div', {class: 'pc-body'}, moodRow, quote, tags, photos, reflect, ai, actions));
    return card;
  }
  function photoStrip(e) {
    const ids = e.photoIds;
    const cover = h('img', {alt: '내 사진 1 (대표)', loading: 'lazy'});
    const rest = h('div', {class: 'pc-photo-rest', hidden: true});
    const wrap = h('div', {class: 'pc-photos'},
      h('p', {class: 'pc-photo-label'}, icon('photo', 15), '내 사진 ' + ids.length + '장 ', h('small', {}, '직접 붙인 사진')),
      h('button', {type: 'button', class: 'pc-cover', onclick: () => zoomPhoto(e, 0)}, cover),
      ids.length > 1 ? h('button', {type: 'button', class: 'text-btn', 'aria-expanded': 'false', onclick: ev => {
        const open = rest.hidden; rest.hidden = !open; ev.currentTarget.setAttribute('aria-expanded', String(open));
        ev.currentTarget.textContent = open ? '접기' : '나머지 ' + (ids.length - 1) + '장 펼치기';
        if (open) fillRest();
      }}, '나머지 ' + (ids.length - 1) + '장 펼치기') : null,
      rest);
    let filled = false;
    function fillRest() {
      if (filled) return; filled = true;
      const imgs = ids.slice(1).map((pid, i) => { const img = h('img', {alt: '내 사진 ' + (i + 2), loading: 'lazy'}); rest.append(h('button', {type: 'button', class: 'pc-thumb', onclick: () => zoomPhoto(e, i + 1)}, img)); return img; });
      photoSrcs(ids.slice(1)).then(srcs => srcs.forEach((s, i) => { if (s) imgs[i].src = s; })).catch(() => {});
    }
    photoSrcs([ids[0]]).then(([s]) => { if (s) cover.src = s; }).catch(() => {});
    return wrap;
  }
  function zoomPhoto(e, index) {
    const img = h('img', {class: 'zoom-img', alt: '내 사진 ' + (index + 1)});
    photoSrcs([e.photoIds[index]]).then(([s]) => { img.src = s; });
    showSheet('내 사진 ' + (index + 1) + ' / ' + e.photoIds.length, [img], [['닫기', null],
      ['사진 지우기', () => { confirmRemovePhoto(e.id, e.photoIds[index], () => refreshViews()); return false; }, 'danger']]);
  }
  function reflectionBlock(e) {
    if (!e.question && !(e.pastReflections || []).length) return null;
    const box = h('div', {class: 'pc-reflect'});
    if (e.question) {
      const src = {claude: 'Claude가 제안한 질문', paste: '붙여넣은 질문', builtin: '기본 질문 · AI 아님', 'mallo-v1': '이전 말로일기의 질문', 'mallo-rule': '고른 마음과 글 속 낱말로 고른 질문 · AI 분석 아님'}[e.questionSource] || '돌아보기 질문';
      if (e.comfort) box.append(h('p', {class: 'reflect-comfort'}, e.comfort));
      box.append(h('small', {class: 'reflect-src'}, src), h('p', {class: 'reflect-q'}, e.question));
      if (e.answer) {
        box.append(h('p', {class: 'reflect-a'}, e.answer), h('button', {type: 'button', class: 'text-btn', onclick: () => editAnswer(box, e)}, '답 고치기'));
      } else editAnswer(box, e, true);
      const q = e.quoteId && window.MalloReflect ? window.MalloReflect.QUOTE_BY_ID[e.quoteId] : null;
      if (q) box.append(h('figure', {class: 'reflect-quote'},
        h('blockquote', {}, q.text),
        h('figcaption', {}, h('b', {}, q.who), ' · ' + q.book),
        h('details', {class: 'quote-orig'}, h('summary', {}, '원문 보기'), h('p', {lang: /[一-鿿]/.test(q.orig) ? 'zh-Hant' : q.orig.includes('영역') ? 'en' : 'la'}, q.orig),
          h('small', {}, '우리말은 말로일기가 옮겼어요 · ', h('a', {href: q.url, target: '_blank', rel: 'noopener noreferrer'}, '확인한 원문 페이지')))));
    }
    if ((e.pastReflections || []).length) {
      box.append(h('details', {class: 'past-q'}, h('summary', {}, '지난 질문 ' + e.pastReflections.length + '개'),
        e.pastReflections.map(r => h('div', {}, h('p', {class: 'reflect-q'}, r.question), r.answer ? h('p', {class: 'reflect-a'}, r.answer) : null))));
    }
    return box;
  }
  function editAnswer(box, e, append) {
    const ta = h('textarea', {rows: '2', maxlength: '3000', placeholder: '남기고 싶을 때만 답해도 좋아요.', 'aria-label': '나의 답'});
    ta.value = e.answer || '';
    const form = h('div', {class: 'answer-form'}, ta, h('button', {type: 'button', class: 'primary-btn', onclick: () => {
      const value = ta.value.trim();
      enqueue(async () => remember(await S.update(e.id, e.revision, {answer: value}, {answer: e.answer})))
        .then(() => { toast('답을 저장했어요.'); refreshViews(); })
        .catch(err => {
          if (err.code === 'conflict') { toast('다른 창에서 답이 바뀌었어요. 최신 내용을 불러왔어요. 쓴 답은 입력칸에 남겨 둘게요.', 4200); remember(err.latest); }
          else toast(describeError(err), 4200);
        });
    }}, '답 저장'));
    if (append) box.append(form);
    else { box.querySelectorAll('.reflect-a, .text-btn').forEach(n => n.remove()); box.append(form); }
  }
  function requestQuestion(id) {
    const e = state.entries.get(id);
    if (!e) return;
    const mood = M.moodOf(e);
    const context = [mood && '기분: ' + mood.label, e.tags.length && '활동: ' + [...new Set(e.tags.map(M.tagName))].join(', ')].filter(Boolean).join(' / ');
    const useText = h('input', {type: 'checkbox', checked: !!e.original.trim() || undefined, disabled: !e.original.trim() || undefined});
    const useContext = h('input', {type: 'checkbox', disabled: !context || undefined});
    const status = h('p', {class: 'hint', role: 'status'});
    const composeData = () => {
      const parts = [];
      if (useText.checked && e.original.trim()) parts.push(e.original.trim());
      if (useContext.checked && context) parts.push('(' + context + ')');
      return parts.join('\n');
    };
    const apply = source => text => setQuestion(id, text, source);
    connection().then(conn => { status.textContent = conn.reflect ? 'Claude 자동 연결이 켜져 있어요.' : 'Claude 자동 연결이 꺼져 있어요. 요청문을 복사해 직접 물어볼 수 있어요.'; });
    showSheet('질문 하나 받기', [
      h('p', {}, '고른 내용만 Claude에게 보내요. 원문과 받은 질문은 따로 보관돼요.'),
      h('label', {class: 'check-row'}, useText, h('span', {}, h('b', {}, '내가 쓴 원문'), h('small', {}, e.original.trim() ? '“' + e.original.trim().slice(0, 80) + (e.original.trim().length > 80 ? '…' : '') + '”' : '이 기록에는 원문이 없어요'))),
      h('label', {class: 'check-row'}, useContext, h('span', {}, h('b', {}, '고른 기분과 활동'), h('small', {}, context || '고른 기분과 활동이 없어요'))),
      status
    ], [
      ['AI 없이 기본 질문', () => {
        const n = (e.pastReflections || []).length + (e.question ? 1 : 0);
        const seed = [...e.id].reduce((a, c) => a + c.charCodeAt(0), 0);
        setQuestion(id, BASIC_QUESTIONS[(seed + n) % BASIC_QUESTIONS.length], 'builtin');
      }],
      ['Claude에게 받기', () => {
        const data = composeData();
        if (!data) { toast('보낼 내용을 하나 이상 골라 주세요.'); return false; }
        sheet.close();
        askAI('reflect', {original: data}, (text, provider) => apply(provider === 'paste' ? 'paste' : 'claude')(text));
        return false;
      }, 'primary']
    ]);
  }
  function setQuestion(id, question, source) {
    enqueue(async () => {
      const e = state.entries.get(id);
      const past = [...(e.pastReflections || [])];
      if (e.question && e.answer) past.push({question: e.question, answer: e.answer, source: e.questionSource, at: Date.now()});
      return updateLatest(e, {question, questionSource: source, answer: '', pastReflections: past}, {question: e.question});
    }).then(() => { toast('질문을 엽서에 넣었어요. 답은 원할 때만 써도 돼요.'); refreshViews(); })
      .catch(err => toast(describeError(err), 4200));
  }
  function confirmDelete(id) {
    const e = state.entries.get(id);
    if (!e) return;
    showSheet('이 기록을 지울까요?', [h('p', {}, fmt.full.format(M.dateOf(e.date)) + ' ' + timeText(e.createdAt) + ' 기록' + (e.photoIds.length ? '과 사진 ' + e.photoIds.length + '장' : '') + '이 이 기기에서 지워져요. 되돌릴 수 없어요.')], [
      ['그대로 두기', null],
      ['지우기', async () => {
        try {
          await enqueue(() => S.remove(id));
          e.photoIds.forEach(dropPhotoUrl);
          state.entries.delete(id);
          if (today.activeId === id) resetToday();
          toast('기록을 지웠어요.');
          refreshViews();
        } catch (err) { toast(describeError(err), 4200); }
      }, 'danger']
    ]);
  }

  /* ---------- 달력 ---------- */
  const C = {};
  function renderCalendar() {
    C.search = h('input', {type: 'search', class: 'search-input', placeholder: '활동, 날짜, 원문, 기분으로 찾기 (예: 산책)', 'aria-label': '전체 기록 검색', value: state.query,
      oninput: ev => { state.query = ev.target.value; state.evidence = null; fillCalendar(); }});
    C.filters = h('div', {class: 'mood-filter', role: 'group', 'aria-label': '기분으로 거르기'});
    C.layout = h('div', {class: 'cal-layout'});
    fill(view, h('div', {class: 'shell calendar-view'},
      h('header', {class: 'view-head'}, h('div', {}, h('h1', {}, '나의 기록 달력'), h('p', {}, '표정을 누르면 그날의 엽서가 시간순으로 열려요.')),
        h('button', {type: 'button', class: 'primary-btn', onclick: () => startNew(state.selectedDay <= M.dayKey() ? state.selectedDay : M.dayKey())}, icon('plus', 16), '새 기록')),
      h('div', {class: 'search-row'}, h('span', {class: 'search-icon'}, icon('search', 18)), C.search),
      C.filters, C.layout));
    fillCalendar();
    if (state.focusEntry) {
      const target = document.getElementById('pc-' + state.focusEntry);
      if (target) setTimeout(() => target.scrollIntoView({block: 'center'}), 60);
      state.focusEntry = '';
    }
  }
  function fillCalendar() {
    if (!C.layout || state.view !== 'calendar') return;
    fill(C.filters, h('button', {type: 'button', class: 'chip', 'aria-pressed': String(!state.moodFilter), onclick: () => { state.moodFilter = ''; fillCalendar(); }}, '모든 기분'),
      M.MOODS.map(m => h('button', {type: 'button', class: 'chip face-chip', 'aria-pressed': String(state.moodFilter === m.key), onclick: () => { state.moodFilter = state.moodFilter === m.key ? '' : m.key; state.evidence = null; fillCalendar(); }}, F.face(m.key, 20), m.label)),
      h('button', {type: 'button', class: 'chip', 'aria-pressed': String(state.moodFilter === 'none'), onclick: () => { state.moodFilter = state.moodFilter === 'none' ? '' : 'none'; state.evidence = null; fillCalendar(); }}, F.note(16), '글만'));
    const searching = !!(state.query.trim() || state.moodFilter || state.evidence);
    C.layout.classList.toggle('searching', searching);
    fill(C.layout, monthCard(), dayPanel());
  }
  function monthCard() {
    const items = entriesList();
    const byDay = new Map();
    for (const e of items) { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); }
    const range = M.period(state.month, 'month');
    const first = M.dateOf(range.start);
    const now = M.dayKey();
    const cells = [];
    for (let i = 0; i < first.getDay(); i++) cells.push(h('span', {class: 'day blank', 'aria-hidden': 'true'}));
    for (const date of M.daysBetween(range.start, range.end)) {
      const list = byDay.get(date) || [];
      const marker = M.dayMarker(list);
      const d = Number(date.slice(-2));
      let label = dayText(date) + ', ' + (list.length ? '기록 ' + list.length + '개' : '기록 없음');
      const mark = h('span', {class: 'day-mark'});
      if (marker && marker.kind === 'mood') { mark.append(F.face(marker.mood, 30)); label += ', 가장 최근에 고른 기분 ' + marker.mood.label; }
      if (marker && marker.kind === 'note') { mark.append(F.note(22)); label += ', 글만 남긴 날'; }
      if (marker && marker.extra) { mark.append(h('span', {class: 'day-extra'}, '+' + (marker.extra > 99 ? '99' : marker.extra))); label += ', 다른 기록 ' + marker.extra + '개 더'; }
      cells.push(h('button', {type: 'button', class: 'day' + (list.length ? ' has' : '') + (date > now ? ' future' : ''), 'data-date': date,
        'aria-pressed': String(date === state.selectedDay && !state.evidence), 'aria-current': date === now ? 'date' : null, 'aria-label': label, title: label,
        onclick: () => { state.selectedDay = date; state.evidence = null; state.query = ''; state.moodFilter = ''; if (C.search) C.search.value = ''; fillCalendar(); history.replaceState(null, '', '#calendar/' + date); const panel = document.querySelector('.day-panel'); if (panel && window.innerWidth < 900) panel.scrollIntoView({behavior: 'smooth', block: 'start'}); }},
        h('span', {class: 'day-num'}, String(d)), mark));
    }
    const monthItems = items.filter(e => e.date >= range.start && e.date <= range.end);
    const days = new Set(monthItems.map(e => e.date)).size;
    const canNext = state.month < M.dayKey().slice(0, 7) + '-01';
    return h('section', {class: 'month-card', 'aria-label': '기록 달력'},
      h('div', {class: 'month-bar'},
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': '지난달', onclick: () => { state.month = M.shiftMonth(state.month, -1); fillCalendar(); }}, icon('chevronL')),
        h('h2', {'aria-live': 'polite'}, fmt.month.format(first)),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': '다음 달', disabled: !canNext || undefined, onclick: () => { state.month = M.shiftMonth(state.month, 1); fillCalendar(); }}, icon('chevronR'))),
      h('div', {class: 'weekdays', 'aria-hidden': 'true'}, ['일', '월', '화', '수', '목', '금', '토'].map(w => h('span', {}, w))),
      h('div', {class: 'month-grid'}, cells),
      h('div', {class: 'legend'},
        h('span', {}, F.face('calm', 18), '직접 고른 표정'), h('span', {}, F.note(15), '글만 남긴 날'), h('span', {}, h('b', {class: 'day-extra'}, '+2'), '같은 날 다른 기록')),
      h('div', {class: 'month-glance'},
        h('p', {}, '이달 기록 ', h('b', {}, monthItems.length + '건'), ' · 기록한 날 ', h('b', {}, days + '일')),
        h('button', {type: 'button', class: 'text-btn', onclick: () => { state.periodType = 'month'; state.anchor = range.start; go('insights'); }}, '이달 돌아보기', icon('chevronR', 14))));
  }
  function dayPanel() {
    const items = entriesList();
    let title, sub, list, actions = null, emptyText;
    if (state.evidence) {
      list = state.evidence.ids.map(id => state.entries.get(id)).filter(Boolean).sort(M.byTime);
      title = '근거 기록'; sub = state.evidence.title + ' · ' + list.length + '건';
      actions = h('button', {type: 'button', class: 'text-btn', onclick: () => { state.evidence = null; fillCalendar(); }}, '닫기');
      emptyText = '해당하는 기록이 없어요.';
    } else if (state.query.trim() || state.moodFilter) {
      list = items.filter(e => M.matches(e, state.query) && (!state.moodFilter || (state.moodFilter === 'none' ? !e.mood : e.mood === state.moodFilter)))
        .sort((a, b) => b.date.localeCompare(a.date) || M.byTime(b, a));
      title = '찾은 기록'; sub = list.length + '건 · 최근 순';
      actions = h('button', {type: 'button', class: 'text-btn', onclick: () => { state.query = ''; state.moodFilter = ''; if (C.search) C.search.value = ''; fillCalendar(); }}, '모두 지우기');
      emptyText = '찾는 기록이 없어요. 다른 낱말로 찾아볼까요?';
    } else {
      list = items.filter(e => e.date === state.selectedDay).sort(M.byTime);
      title = dayText(state.selectedDay); sub = list.length ? '기록 ' + list.length + '개 · 남긴 순서대로' : '';
      actions = state.selectedDay <= M.dayKey() ? h('button', {type: 'button', class: 'ghost-btn', onclick: () => startNew(state.selectedDay)}, icon('plus', 16), '이날 기록 추가') : null;
      emptyText = state.selectedDay > M.dayKey() ? '아직 오지 않은 날이에요.' : '이날은 비어 있어요. 다른 날짜를 누르거나 기록을 남겨 보세요.';
    }
    return h('section', {class: 'day-panel', 'aria-live': 'polite'},
      h('div', {class: 'day-head'}, h('div', {}, h('h2', {}, title), sub ? h('p', {}, sub) : null), actions),
      list.length ? h('div', {class: 'postcards'}, list.map(e => postcard(e))) : h('p', {class: 'empty'}, emptyText));
  }
  function openEvidence(title, ids) {
    state.evidence = {title, ids: [...ids]};
    state.query = ''; state.moodFilter = '';
    if (isPopup) return;
    go('calendar');
  }

  /* ---------- 돌아보기 ---------- */
  function renderInsights() {
    const range = M.period(state.anchor, state.periodType);
    const sum = M.summarize(entriesList(), range);
    const label = state.periodType === 'week' ? fmt.short.format(M.dateOf(range.start)) + ' – ' + fmt.short.format(M.dateOf(range.end)) : fmt.month.format(M.dateOf(range.start));
    const num = (text, ids, title) => h('button', {type: 'button', class: 'num-btn', onclick: () => openEvidence(label + ' · ' + title, ids), title: '근거 기록 ' + ids.length + '건 열기'}, text);
    const allIds = sum.selected.map(e => e.id);
    const seg = h('div', {class: 'segment', role: 'group', 'aria-label': '기간'},
      [['week', '주간'], ['month', '월간']].map(([v, t]) => h('button', {type: 'button', 'aria-pressed': String(state.periodType === v), onclick: () => { state.periodType = v; renderInsights(); }}, t)));
    const nav = h('div', {class: 'period-nav'},
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': '이전 기간', onclick: () => { state.anchor = state.periodType === 'week' ? M.shiftDay(state.anchor, -7) : M.shiftMonth(state.anchor, -1); renderInsights(); }}, icon('chevronL')),
      h('h2', {}, label),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': '다음 기간', disabled: range.end >= M.dayKey() || undefined, onclick: () => { state.anchor = state.periodType === 'week' ? M.shiftDay(state.anchor, 7) : M.shiftMonth(state.anchor, 1); if (state.anchor > M.dayKey()) state.anchor = M.dayKey(); renderInsights(); }}, icon('chevronR')));
    const kpis = h('div', {class: 'kpis'},
      h('div', {class: 'kpi'}, h('small', {}, '기록'), sum.recordCount ? num(sum.recordCount + '건', allIds, '모든 기록') : h('b', {}, '0건'), h('span', {}, '남긴 횟수')),
      h('div', {class: 'kpi'}, h('small', {}, '기록한 날'), h('b', {}, sum.dayCount + '일'), h('span', {}, '하루에 여러 번 남겨도 하루로 세요')),
      h('div', {class: 'kpi'}, h('small', {}, '기분을 고른 기록'), h('b', {}, sum.withMoodCount + '건'),
        h('span', {}, '미선택 ', sum.unselected.length ? num(sum.unselected.length + '건', sum.unselected, '기분을 고르지 않은 기록') : '0건')));
    const body = [];
    if (!sum.recordCount) {
      body.push(h('div', {class: 'empty-card'}, h('p', {}, '이 기간에는 기록이 없어요.'), h('button', {type: 'button', class: 'ghost-btn', onclick: () => go('today')}, '기록하러 가기')));
    } else {
      const moodRows = sum.moods.filter(m => m.ids.length).map(m => h('div', {class: 'bar-row'},
        h('span', {class: 'bar-label'}, F.face(m.mood, 26), m.mood.label),
        h('span', {class: 'bar'}, h('i', {style: 'width:' + (m.ids.length / sum.recordCount * 100) + '%;background:' + m.mood.color})),
        num(m.ids.length + '건', m.ids, '‘' + m.mood.label + '’' + M.josa(m.mood.label, '을', '를') + ' 고른 기록')));
      if (sum.unselected.length) moodRows.push(h('div', {class: 'bar-row'}, h('span', {class: 'bar-label'}, F.note(20), '기분 미선택'),
        h('span', {class: 'bar'}, h('i', {style: 'width:' + (sum.unselected.length / sum.recordCount * 100) + '%;background:#e2dccd'})), num(sum.unselected.length + '건', sum.unselected, '기분을 고르지 않은 기록')));
      body.push(h('section', {class: 'insight-card'}, h('h3', {}, '어떤 기분을 골랐나요'),
        h('p', {class: 'hint'}, '막대의 기준은 이 기간 기록 ' + sum.recordCount + '건이에요' + (sum.unselected.length ? ' (기분 미선택 ' + sum.unselected.length + '건 포함).' : '.')), moodRows));
      const actCards = sum.activities.map(a => {
        const top = a.byMood[0];
        const sentence = h('p', {class: 'sentence'}, a.name + M.josa(a.name, '을', '를') + ' 남긴 기록 ', num(a.count + '건', a.ids, a.name + M.josa(a.name, '을', '를') + ' 남긴 기록'),
          top ? [' 중 ', num(top.ids.length + '건', top.ids, a.name + ' · ‘' + top.mood.label + '’'), '에서 ‘' + top.mood.label + '’' + M.josa(top.mood.label, '을', '를') + ' 골랐어요.'] : '은 모두 기분을 고르지 않았어요.');
        const stack = h('div', {class: 'stack-bar', 'aria-hidden': 'true'}, a.byMood.map(b => h('i', {style: 'flex:' + b.ids.length + ';background:' + b.mood.color})),
          a.unselected.length ? h('i', {style: 'flex:' + a.unselected.length + ';background:#e2dccd'}) : null);
        const chips = h('div', {class: 'mini-chips'}, a.byMood.map(b => h('button', {type: 'button', class: 'mini-chip', onclick: () => openEvidence(label + ' · ' + a.name + ' · ‘' + b.mood.label + '’', b.ids)}, F.face(b.mood, 18), b.mood.label + ' ' + b.ids.length)),
          a.unselected.length ? h('button', {type: 'button', class: 'mini-chip', onclick: () => openEvidence(label + ' · ' + a.name + ' · 기분 미선택', a.unselected)}, F.note(14), '미선택 ' + a.unselected.length) : null);
        return h('div', {class: 'act-row'}, h('h4', {}, a.tag), sentence, stack, chips,
          a.unselected.length && a.unselected.length < a.count ? h('p', {class: 'hint'}, '분모' + a.count + '건에는 기분을 고르지 않은 기록 ' + a.unselected.length + '건이 들어 있어요.') : null);
      });
      body.push(h('section', {class: 'insight-card'}, h('h3', {}, '활동과 함께 고른 기분'),
        actCards.length ? actCards : h('p', {class: 'empty'}, '이 기간에는 활동을 고른 기록이 없어요.'),
        h('p', {class: 'footnote'}, '한 기록에 같은 활동을 여러 번 골라도 한 번만 세요. 함께 기록된 횟수일 뿐, 활동이 기분을 바꿨다는 뜻은 아니에요. 숫자를 누르면 근거가 된 기록이 열려요.')));
      if (state.periodType === 'week') {
        const byDay = new Map();
        for (const e of sum.selected) { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); }
        body.push(h('section', {class: 'insight-card'}, h('h3', {}, '이 주의 표정'), h('div', {class: 'week-strip'}, M.daysBetween(range.start, range.end).map(d => {
          const mk = M.dayMarker(byDay.get(d));
          return h('button', {type: 'button', class: 'week-day', onclick: () => go('calendar', d), 'aria-label': dayText(d) + (mk ? ', 기록 ' + mk.total + '개' : ', 기록 없음')},
            h('small', {}, ['일', '월', '화', '수', '목', '금', '토'][M.dateOf(d).getDay()]),
            mk ? (mk.kind === 'mood' ? F.face(mk.mood, 30) : F.note(22)) : h('span', {class: 'week-empty'}),
            h('span', {}, d === range.start || d.endsWith('-01') ? Number(d.slice(5, 7)) + '/' + Number(d.slice(-2)) : String(Number(d.slice(-2)))));
        }))));
      }
    }
    fill(view, h('div', {class: 'shell insights-view'},
      h('header', {class: 'view-head'}, h('div', {}, h('h1', {}, '돌아보기'), h('p', {}, '이 기간에 남긴 기록을 세어 보여 줘요. 원인이나 효과는 말하지 않아요.')), seg),
      nav, kpis, body));
  }

  /* ---------- 설정 ---------- */
  function renderSettings() {
    const list = entriesList();
    const samples = list.filter(e => e.sample).length;
    const legacy = list.filter(e => e.origin === 'mallo.entry.v1').length;
    const storageLine = h('p', {class: 'hint'}, '저장 공간을 확인하는 중…');
    S.counts().then(async c => {
      let extra = '';
      try { const est = await navigator.storage.estimate(); extra = ' · 사용 ' + (est.usage / 1048576).toFixed(1) + 'MB'; } catch (e) { /* 지원하지 않는 브라우저 */ }
      storageLine.textContent = '기록 ' + c.entries + '건 · 사진 ' + c.photos + '장' + extra;
    }).catch(() => { storageLine.textContent = '저장 공간 정보를 읽지 못했어요.'; });
    const newTag = h('input', {type: 'text', maxlength: '20', placeholder: '예: 필사, 요가, 텃밭', 'aria-label': '새 활동 이름'});
    const addTag = () => {
      const name = newTag.value.trim();
      const all = new Set([...M.QUICK_TAGS.map(M.tagName), ...state.customTags.map(M.tagName)]);
      if (!name) { toast('활동 이름을 적어 주세요.'); return; }
      if (all.has(M.tagName(name))) { toast('이미 있는 활동이에요.'); return; }
      const next = [...state.customTags, name];
      S.setMeta('customTags', next).then(() => { state.customTags = next; toast('‘' + name + '’ 활동을 추가했어요.'); renderSettings(); }).catch(err => toast(describeError(err)));
    };
    const conn = h('p', {class: 'hint'}, 'AI 연결 상태를 확인하려면 아래 버튼을 눌러 주세요.');
    const report = state.migration;
    fill(view, h('div', {class: 'shell settings-view'},
      h('header', {class: 'view-head'}, h('div', {}, h('h1', {}, '설정'), h('p', {}, '기록이 어디에 남는지, 무엇을 고를 수 있는지 정해요.'))),
      h('section', {class: 'set-card'}, h('h3', {}, '나만의 활동'), h('p', {class: 'hint'}, '덧붙이기의 ‘더 보기’에 나타나요. 내가 자주 하는 일을 더해 두세요.'),
        h('div', {class: 'chips'}, state.customTags.length ? state.customTags.map(t => h('span', {class: 'chip static'}, t,
          h('button', {type: 'button', class: 'chip-x', 'aria-label': t + ' 지우기', onclick: () => {
            const next = state.customTags.filter(x => x !== t);
            S.setMeta('customTags', next).then(() => { state.customTags = next; renderSettings(); });
          }}, icon('close', 12)))) : h('span', {class: 'hint'}, '아직 추가한 활동이 없어요.')),
        h('form', {class: 'inline-form', onsubmit: ev => { ev.preventDefault(); addTag(); }}, newTag, h('button', {type: 'submit', class: 'ghost-btn'}, icon('plus', 15), '추가'))),
      h('section', {class: 'set-card'}, h('h3', {}, '기록이 저장되는 곳'),
        h('p', {}, hasChrome ? '이 Chrome 확장의 저장소(IndexedDB)에 기록과 사진이 함께 저장돼요. 팝업·사이드패널·전체 화면이 같은 저장소를 써요.' : '이 브라우저의 사이트 저장소(IndexedDB)에 저장돼요. 같은 주소, 같은 브라우저에서 다시 볼 수 있어요.'),
        storageLine,
        h('p', {class: 'hint'}, '다른 브라우저나 다른 기기(휴대폰 등)의 기록은 각자 따로 보관돼요. 이 화면은 그 기록을 자동으로 가져오지 않아요.'),
        legacy || (report && report.found) ? h('p', {class: 'hint'}, '이전 말로일기 기록 ' + legacy + '건을 이 저장소에서 읽고 있어요. 원래 기록은 지우지 않고 그대로 두었어요' + (report && report.invalid ? ' (읽을 수 없는 항목 ' + report.invalid + '개는 건너뜀).' : '.')) : null),
      h('section', {class: 'set-card'}, h('h3', {}, '질문·위로·선인의 문장'),
        h('p', {}, '일기를 다 쓰면 고른 마음과 글 속 낱말을 보고, 이 폰 안에 들어 있는 모음에서 질문·위로·선인의 문장을 골라 보여 줘요.'),
        h('p', {class: 'hint'}, 'AI가 글을 분석하는 것이 아니에요. 일기 내용은 이 폰 밖으로 나가지 않아요. 문장은 원문 페이지에서 확인한 것만 넣었고, 우리말은 말로일기가 옮겼어요.')),
      h('section', {class: 'set-card'}, h('h3', {}, '알림'), h('p', {}, h('span', {class: 'off-pill'}, '꺼짐'), ' 이 버전에는 알림 기능이 없어요. 아무 알림도 보내지 않아요.')),
      h('section', {class: 'set-card'}, h('h3', {}, '시연용 기록'),
        h('p', {class: 'hint'}, '발표용 가상 기록 6건을 2026년 11월 30일 ~ 12월 5일에 넣어요. 달 경계를 걸친 주간에 ‘산책’ 3건 중 ‘차분해요’ 2건이 생겨요. 모든 시연 기록에는 ‘시연용 기록’ 표시가 붙고, 아래 버튼으로 시연 기록만 지울 수 있어요.'),
        h('p', {}, '지금 시연 기록 ', h('b', {}, samples + '건')),
        h('div', {class: 'row-actions'},
          h('button', {type: 'button', class: 'ghost-btn', onclick: () => enqueue(async () => { const n = await S.seed(sampleRecords()); await reloadEntries(); return n; })
            .then(n => { toast(n ? '시연 기록 ' + n + '건을 넣었어요.' : '시연 기록이 이미 들어 있어요.'); state.periodType = 'week'; state.anchor = '2026-11-30'; go('insights'); }).catch(err => toast(describeError(err)))}, '시연 기록 넣기'),
          h('button', {type: 'button', class: 'ghost-btn', disabled: !samples || undefined, onclick: () => showSheet('시연 기록만 지울까요?', [h('p', {}, '‘시연용 기록’ 표시가 있는 ' + samples + '건만 지워요. 직접 남긴 기록은 그대로예요.')], [['그대로 두기', null],
            ['시연 기록 지우기', () => enqueue(async () => { const n = await S.deleteSamples(); await reloadEntries(); return n; }).then(n => { toast('시연 기록 ' + n + '건을 지웠어요.'); renderSettings(); }).catch(err => toast(describeError(err))), 'danger']])}, '시연 기록 지우기')))));
  }
  function sampleRecords() {
    const at = (date, hm) => { const [hh, mm] = hm.split(':').map(Number); const d = M.dateOf(date); d.setHours(hh, mm, 0, 0); return d.getTime(); };
    const rec = (id, date, hm, mood, tags, original, scene) => ({id: 'sample-' + id, date, createdAt: at(date, hm), updatedAt: at(date, hm), revision: 1, mood, moodLabel: mood ? M.MOOD_BY_KEY[mood].label : '', moodPickedAt: mood ? at(date, hm) : 0,
      tags, original, scene, origin: 'sample', sample: true});
    return [
      rec('1130', '2026-11-30', '19:10', 'calm', ['🚶 산책', '🌿 휴식'], '퇴근길에 한 정거장 먼저 내려 동네를 한 바퀴 걸었다.', 'jeju'),
      rec('1201', '2026-12-01', '18:40', 'calm', ['🚶 산책', '산책'], '집까지 천천히 걸었다.', 'alps'),
      rec('1202', '2026-12-02', '21:05', 'tired', ['🚶 산책', '💻 일'], '야근 뒤라 걷는 내내 다리가 무거웠다.', 'japan'),
      rec('1203a', '2026-12-03', '12:30', 'joy', ['🤝 사람 만나기', '☕ 카페'], '오랜만에 친구와 점심. 웃느라 시간 가는 줄 몰랐다.', 'jeju'),
      rec('1203b', '2026-12-03', '22:10', '', ['📚 독서'], '자기 전에 책 열 쪽.', 'japan'),
      rec('1205', '2026-12-05', '16:20', '', [], '아무 말 없이 창밖만 봤다.', 'alps')
    ];
  }

  /* ---------- 다른 창의 변경 반영 ---------- */
  async function reloadEntries() {
    const list = await S.all();
    state.entries = new Map(list.map(e => [e.id, e]));
  }
  let refreshTimer = 0;
  function refreshViews() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (state.view === 'calendar') fillCalendar();
      else if (state.view === 'insights') renderInsights();
      else if (state.view === 'settings') renderSettings();
      else if (state.view === 'today' && isPopup) refreshTodayD();
      else if (state.view === 'today') {
        if (today.mode === 'done') { if (activeEntry()) buildDone(); else resetToday(); }
        else { syncFaces(); syncScene(); syncTags(); renderComposerPhotos(); renderSlip(); renderFooter(); }
      }
    }, 40);
  }
  S.onChange(async msg => {
    if (msg.type === 'meta') { state.customTags = (await S.getMeta('customTags').catch(() => null)) || []; if (state.view === 'today') renderTags(); return; }
    if (!msg.remote) { refreshViews(); return; }
    // 다른 창의 변경은 이 창의 저장 큐 안에서 다시 읽는다 → 이 창의 저장과 순서가 섞이지 않는다.
    await enqueue(() => reloadEntries()).catch(() => {});
    for (const id of msg.ids || []) if (!state.entries.has(id)) dropPhotoUrl(id);
    if (today.activeId && msg.ids && msg.ids.includes(today.activeId)) {
      const e = activeEntry();
      if (!e && today.form && today.form.created) { toast('이 기록이 다른 창에서 지워졌어요.'); resetToday(); return; }
      if (e) {
        today.shownMood = e.mood;
        const f = today.form;
        if (f && f.created && !textDirty(f) && !today.conflict) {
          f.base = {original: e.original, polished: e.polished}; f.values = {...f.base}; f.baseRevision = e.revision;
          if (T.original && T.original.value !== e.original) T.original.value = e.original;
          if (T.polished && T.polished.value !== e.polished) T.polished.value = e.polished;
        }
      }
    }
    refreshViews();
  });

  /* ---------- 시작 ---------- */
  function restoreCurrent() {
    const p = lsGet(LS.current);
    if (!p || !p.id) return;
    const e = state.entries.get(p.id);
    if (!e || e.date !== M.dayKey() || Date.now() - p.at > ACTIVE_WINDOW) { lsDel(LS.current); return; }
    today.activeId = e.id; today.shownMood = e.mood; today.undo = Array.isArray(p.undo) ? p.undo : []; today.mode = 'quick';
  }
  function restoreDraft() {
    const d = lsGet(LS.draft);
    if (!d || !d.id || Date.now() - d.at > 7 * 86400000) { lsDel(LS.draft); return false; }
    const e = state.entries.get(d.id);
    if (e && e.original === d.original && e.polished === d.polished) { lsDel(LS.draft); return false; }
    today.activeId = e ? e.id : (d.created ? M.newId() : d.id);
    today.shownMood = e ? e.mood : '';
    today.form = makeForm(e || null);
    today.form.id = today.activeId;
    if (!e) today.form.date = M.isDayKey(d.date) ? d.date : M.dayKey();
    // 임시 글을 쓰기 시작했을 때의 원문을 기준으로 삼아, 그 사이 다른 창에서 바뀐 글을 조용히 덮어쓰지 않는다.
    if (e && typeof d.baseOriginal === 'string') { today.form.base = {original: d.baseOriginal, polished: d.basePolished || ''}; today.form.baseRevision = Number(d.baseRevision) || 0; }
    today.form.values = {original: d.original || '', polished: d.polished || ''};
    today.form.inputs = Array.isArray(d.inputs) ? d.inputs : [];
    today.mode = 'compose';
    return true;
  }
  async function loadCredits() {
    try {
      const r = await fetch('scenery/credits.json', {credentials: 'omit'});
      if (r.ok) state.credits = await r.json();
    } catch (e) { /* 출처 파일이 없어도 기본 문구로 보여 준다 */ }
    if (state.view === 'today') { syncScene(); if (isPopup) paintStripD(); }
  }
  async function start() {
    buildShell();
    if (hasChrome && chrome.windows) chrome.windows.getCurrent().then(w => { state.windowId = w.id; }).catch(() => {});
    fill(view, h('div', {class: 'shell loading'}, h('p', {}, '일기장을 여는 중…')));
    try {
      await S.open();
      state.migration = await S.migrateLegacy().catch(() => null);
      await reloadEntries();
      state.customTags = (await S.getMeta('customTags')) || [];
    } catch (err) {
      fill(view, h('div', {class: 'shell'}, h('section', {class: 'set-card'}, h('h1', {}, '일기장을 열 수 없어요'),
        h('p', {}, describeError(err)), h('p', {class: 'hint'}, '브라우저 설정에서 이 확장(또는 사이트)의 데이터 저장이 허용됐는지 확인해 주세요.'))));
      return;
    }
    restoreCurrent();
    const restored = restoreDraft();
    if (restored && isPopup) D.editing = true; // 저장하지 못했던 글이 있으면 시안 D 팝업은 편집칸을 열어 그 글을 보여 준다
    const r = parseHash();
    if (r.name && !isPopup) applyRoute(r.name, r.arg);
    else { state.view = surface === 'tab' && !restored ? 'calendar' : 'today'; render(); }
    if (restored) { toast('저장하지 못했던 글을 다시 불러와 저장할게요.'); saveText(); }
    if (surface !== 'web') loadCredits(); // 폰 v2는 풍경 사진이 없어 출처 파일도 읽지 않는다
    idle(() => S.sweepOrphans().catch(() => 0));
  }
  window.addEventListener('pagehide', () => { if (today.form && textDirty(today.form)) { writeDraft(); flushText(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && today.form && textDirty(today.form)) { writeDraft(); flushText(); } });
  window.MalloApp = {state, today, design: isPopup ? 'd' : 'v2', version: 'phone-2.0.0'}; // 검증 스크립트에서 상태를 읽기 위한 창구(쓰기 없음)
  start();
})();
