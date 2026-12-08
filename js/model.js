/* 말로일기 v2 · 데이터 모델 (화면·저장과 무관한 순수 함수)
   - 표정 5개: 말로일기(web/garden.js)의 키와 라벨을 그대로 사용한다.
   - 활동: 바로 보이는 네 개 + 사용자가 설정에서 더한 나만의 활동.
   - 기간 집계: 한 기록 안의 같은 활동은 한 번만 센다. 단위는 '날짜'가 아니라 '기록(entryId)'이다. */
(function (root) {
  'use strict';

  /* adj: 시안 D 문장("오늘은 ○ 하루였어요")에 들어가는 낱말, mark: 그 낱말 밑 형광펜 색 (DESIGN.md 2장 표와 같은 값) */
  const MOODS = [
    {key: 'calm', label: '차분해요', adj: '차분한', color: '#a9c99a', ink: '#2f4a2c', mark: '#cfe3c4'},
    {key: 'joy', label: '기뻐요', adj: '기쁜', color: '#f1c766', ink: '#4d3a12', mark: '#ffe08a'},
    {key: 'okay', label: '그저 그래요', adj: '그저 그런', color: '#d9cfbb', ink: '#3e3a2e', mark: '#e9e0cc'},
    {key: 'low', label: '가라앉아요', adj: '가라앉은', color: '#a3c2d6', ink: '#24394a', mark: '#cfe0ec'},
    {key: 'tired', label: '지쳤어요', adj: '지친', color: '#c6b4d2', ink: '#3b2f47', mark: '#e2d6ec'}
  ];
  const MOOD_BY_KEY = Object.fromEntries(MOODS.map(m => [m.key, m]));

  const SCENES = {
    alps: {key: 'alps', label: '알프스 호수', short: '알프스'},
    japan: {key: 'japan', label: '일본의 숲', short: '일본 숲'},
    jeju: {key: 'jeju', label: '제주 바다', short: '제주 바다'}
  };

  /* 첫 화면에 바로 보이는 활동은 네 개만 둔다. 나머지는 설정에서 더한 '나만의 활동'으로 '더 보기'에서 연다. */
  const QUICK_TAGS = ['🚶 산책', '🌿 휴식', '💻 일', '🤝 사람 만나기'];

  const pad = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  function dateOf(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  }
  const isDayKey = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(dateOf(v).getTime());
  function shiftDay(key, delta) { const d = dateOf(key); d.setDate(d.getDate() + delta); return dayKey(d); }
  function shiftMonth(key, delta) { const d = dateOf(key); return dayKey(new Date(d.getFullYear(), d.getMonth() + delta, 1, 12)); }
  function period(key, type) {
    if (type === 'week') {
      const start = shiftDay(key, -dateOf(key).getDay());
      return {type, start, end: shiftDay(start, 6)};
    }
    const start = key.slice(0, 7) + '-01';
    return {type: 'month', start, end: shiftDay(shiftMonth(start, 1), -1)};
  }
  function daysBetween(start, end) {
    const days = [];
    for (let d = start; d <= end; d = shiftDay(d, 1)) days.push(d);
    return days;
  }

  /* 태그 이름: 앞쪽 이모지를 떼고 비교한다. '🚶 산책'과 '산책'은 같은 활동이다. */
  const tagName = tag => String(tag || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();

  function moodOf(entry) {
    if (!entry || !entry.mood) return null;
    const known = MOOD_BY_KEY[entry.mood];
    // 과거 기록의 라벨은 저장된 그대로 보존한다. 다른 체계의 기분을 지금 표정으로 바꿔 부르지 않는다.
    if (known) return {...known, label: entry.moodLabel || known.label, known: true};
    return {key: entry.mood, label: entry.moodLabel || entry.mood, color: '#e4dfd3', ink: '#3e3a2e', known: false};
  }

  const timeOf = e => e.createdAt || e.updatedAt || 0;
  const byTime = (a, b) => timeOf(a) - timeOf(b) || String(a.id).localeCompare(String(b.id));

  /* 달력 칸: 가장 최근에 '직접 고른' 표정 + 나머지 기록 수. 글만 있는 날은 쪽지. */
  function dayMarker(dayEntries) {
    if (!dayEntries || !dayEntries.length) return null;
    const withMood = dayEntries.filter(e => e.mood).sort((a, b) => (b.moodPickedAt || timeOf(b)) - (a.moodPickedAt || timeOf(a)));
    return {
      kind: withMood.length ? 'mood' : 'note',
      entry: withMood[0] || null,
      mood: withMood[0] ? moodOf(withMood[0]) : null,
      extra: dayEntries.length - 1,
      total: dayEntries.length
    };
  }

  function summarize(entries, range) {
    const selected = entries.filter(e => e.date >= range.start && e.date <= range.end).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
    const days = new Set(selected.map(e => e.date));
    const moods = new Map(MOODS.map(m => [m.key, {mood: m, ids: []}]));
    const unselected = [];
    const activities = new Map();
    for (const e of selected) {
      const mood = moodOf(e);
      if (!mood) unselected.push(e.id);
      else {
        if (!moods.has(mood.key)) moods.set(mood.key, {mood, ids: []});
        moods.get(mood.key).ids.push(e.id);
      }
      const names = new Map();
      for (const tag of e.tags || []) { const n = tagName(tag); if (n && !names.has(n)) names.set(n, tag); }
      for (const [name, tag] of names) {
        if (!activities.has(name)) activities.set(name, {name, tag, ids: [], byMood: new Map(), unselected: []});
        const a = activities.get(name);
        a.ids.push(e.id);
        if (!mood) a.unselected.push(e.id);
        else {
          if (!a.byMood.has(mood.key)) a.byMood.set(mood.key, {mood, ids: []});
          a.byMood.get(mood.key).ids.push(e.id);
        }
      }
    }
    const order = key => { const i = MOODS.findIndex(m => m.key === key); return i < 0 ? 99 : i; };
    const acts = [...activities.values()].map(a => ({
      ...a,
      count: a.ids.length,
      byMood: [...a.byMood.values()].sort((x, y) => y.ids.length - x.ids.length || order(x.mood.key) - order(y.mood.key))
    })).sort((x, y) => y.count - x.count || x.name.localeCompare(y.name, 'ko'));
    return {
      range, selected,
      recordCount: selected.length,
      dayCount: days.size,
      withMoodCount: selected.length - unselected.length,
      unselected,
      moods: [...moods.values()].sort((x, y) => order(x.mood.key) - order(y.mood.key)),
      activities: acts
    };
  }

  /* 받침 유무로 조사를 고른다. 한글이 아니면 '을(를)'처럼 둘 다 쓴다. */
  function josa(word, withBatchim, without) {
    const ch = String(word).trim().slice(-1);
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code > 11171) return withBatchim + '(' + without + ')';
    return code % 28 ? withBatchim : without;
  }

  /* 예: "산책을 남긴 기록 3건 중 2건에서 ‘차분해요’를 골랐어요." — 함께 기록된 횟수만 말하고 원인은 말하지 않는다. */
  function activitySentence(act) {
    const top = act.byMood[0];
    const head = act.name + josa(act.name, '을', '를') + ' 남긴 기록 ' + act.count + '건';
    if (!top) return {text: head + '은 모두 기분을 고르지 않았어요.', top: null};
    return {text: head + ' 중 ' + top.ids.length + '건에서 ‘' + top.mood.label + '’' + josa(top.mood.label, '을', '를') + ' 골랐어요.', top};
  }

  const weekdayNames = ['일', '월', '화', '수', '목', '금', '토'];
  function searchText(e) {
    const d = isDayKey(e.date) ? dateOf(e.date) : null;
    const mood = moodOf(e);
    return [
      e.date,
      d && (d.getMonth() + 1) + '월 ' + d.getDate() + '일',
      d && d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월',
      d && (d.getMonth() + 1) + '/' + d.getDate(),
      d && weekdayNames[d.getDay()] + '요일',
      e.original, e.polished, e.question, e.answer,
      ...(e.pastReflections || []).flatMap(r => [r.question, r.answer]),
      mood && mood.label,
      ...(e.tags || []), ...(e.tags || []).map(tagName),
      SCENES[e.scene] && SCENES[e.scene].label,
      e.sample ? '시연' : ''
    ].filter(Boolean).join(' ').toLowerCase();
  }
  function matches(e, query) {
    const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return true;
    const text = searchText(e);
    return terms.every(t => text.includes(t));
  }

  function newId() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    const b = root.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(b, n => n.toString(16).padStart(2, '0')).join('');
  }

  /* 기록에 내용이 하나라도 있는지 (빈 기록은 저장하지 않는다) */
  const hasContent = e => Boolean(e && (e.mood || (e.original || '').trim() || (e.tags || []).length || (e.photoIds || []).length || (e.polished || '').trim()));

  const api = {MOODS, MOOD_BY_KEY, SCENES, QUICK_TAGS, pad, dayKey, dateOf, isDayKey, shiftDay, shiftMonth, period, daysBetween,
    tagName, moodOf, byTime, timeOf, dayMarker, summarize, josa, activitySentence, searchText, matches, newId, hasContent};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MalloModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
