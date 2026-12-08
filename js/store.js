/* 말로일기 v2 · 저장소 (IndexedDB)
   entries : 기본 키 entryId, date 인덱스로 날짜 조회  (이전 말로일기는 localStorage의 mallo.entry.v1.<id>였다)
   photos  : 기본 키 photoId, entryId 인덱스. 사진 Blob과 기록의 photoIds는 한 트랜잭션에서 함께 바뀐다 → 고아 사진이 생기지 않는다.
   meta    : 이관 기록, 개인 활동 목록 같은 설정
   동시 수정: 모든 기록에 revision이 있다. 다른 창이 먼저 바꾼 같은 칸을 덮어쓰려 하면 conflict 오류를 낸다. */
(function (root) {
  'use strict';
  const M = root.MalloModel;
  const DB_NAME = 'mallo-diary';
  const DB_VERSION = 1;
  const LEGACY_PREFIX = 'mallo.entry.v1.';
  const MAX_PHOTOS = 10;
  const listeners = new Set();
  const channel = 'BroadcastChannel' in root ? new BroadcastChannel('mallo-diary') : null;
  /* 검증용: debug.failNext = 'quota' 로 다음 저장 한 번을 '저장 공간 부족'으로 실패시킨다. */
  const debug = {failNext: ''};

  class StoreError extends Error {
    constructor(code, message, extra) { super(message); this.name = 'StoreError'; this.code = code; Object.assign(this, extra || {}); }
  }
  function friendly(err) {
    if (err instanceof StoreError) return err;
    if (err && err.name === 'QuotaExceededError') return new StoreError('quota', '저장 공간이 부족해 저장하지 못했어요.');
    return new StoreError('failed', '저장을 마치지 못했어요. 다시 시도해 주세요.', {cause: err});
  }
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const str = v => (typeof v === 'string' ? v : '');
  const req = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(friendly(r.error)); });

  let dbPromise = null;
  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new StoreError('unavailable', '이 브라우저에서는 기록 저장소를 열 수 없어요.')); return; }
      let request;
      try { request = root.indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(new StoreError('unavailable', '이 브라우저에서는 기록 저장소를 열 수 없어요.')); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('entries')) {
          const s = db.createObjectStore('entries', {keyPath: 'id'});
          s.createIndex('date', 'date');
          s.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', {keyPath: 'id'}).createIndex('entryId', 'entryId');
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', {keyPath: 'key'});
      };
      request.onsuccess = () => { const db = request.result; db.onversionchange = () => db.close(); resolve(db); };
      request.onerror = () => reject(new StoreError('unavailable', '기록 저장소를 열지 못했어요. 사이트 데이터 저장이 허용됐는지 확인해 주세요.', {cause: request.error}));
    });
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  /* 쓰기 트랜잭션 하나. work 안에서 실패하면 전부 되돌린다(abort). 완료(oncomplete) 뒤에만 성공으로 본다. */
  async function write(names, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction(names, 'readwrite', {durability: 'strict'}); } catch (e) { reject(friendly(e)); return; }
      let result, failure;
      const fail = err => { if (!failure) failure = err; try { tx.abort(); } catch (e) { /* 이미 끝난 트랜잭션 */ } };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure ? friendly(failure) : friendly(tx.error));
      const stores = {};
      for (const n of [].concat(names)) stores[n] = tx.objectStore(n);
      if (debug.failNext) {
        const code = debug.failNext; debug.failNext = '';
        fail(code === 'quota' ? new StoreError('quota', '저장 공간이 부족해 저장하지 못했어요.') : new StoreError('failed', '저장을 마치지 못했어요. 다시 시도해 주세요.'));
        return;
      }
      try { work({stores, fail, set: v => { result = v; }}); } catch (e) { fail(e); }
    });
  }

  function normalize(e) {
    const now = Date.now();
    return {
      id: String(e.id), date: e.date,
      createdAt: Number(e.createdAt) || now, updatedAt: Number(e.updatedAt) || now, revision: Number(e.revision) || 1,
      mood: str(e.mood), moodLabel: str(e.moodLabel), moodPickedAt: Number(e.moodPickedAt) || 0,
      scene: M.SCENES[e.scene] ? e.scene : 'alps',
      original: str(e.original), inputs: Array.isArray(e.inputs) ? e.inputs : [],
      polished: str(e.polished), review: str(e.review),
      question: str(e.question), questionSource: str(e.questionSource), answer: str(e.answer),
      comfort: str(e.comfort), quoteId: str(e.quoteId), // 폰 v2: 일기 뒤에 건넨 위로 한마디와 선인의 문장 번호
      pastReflections: Array.isArray(e.pastReflections) ? e.pastReflections : [],
      tags: Array.isArray(e.tags) ? [...new Set(e.tags.map(String))] : [],
      photoIds: Array.isArray(e.photoIds) ? e.photoIds : [],
      sample: e.sample === true,
      origin: str(e.origin) || 'mallo-v2',
      ...(e.legacy ? {legacy: e.legacy} : {})
    };
  }

  function notify(ids, type) {
    const message = {type: type || 'changed', ids, at: Date.now()};
    for (const fn of listeners) { try { fn(message); } catch (e) { /* 화면 갱신 오류는 저장과 무관 */ } }
    if (channel) { try { channel.postMessage(message); } catch (e) { /* 다른 창 알림 실패는 무시 */ } }
  }
  if (channel) channel.onmessage = event => { for (const fn of listeners) { try { fn({...event.data, remote: true}); } catch (e) { /* 무시 */ } } };

  async function all() { const db = await open(); return req(db.transaction('entries').objectStore('entries').getAll()); }
  async function get(id) { const db = await open(); return req(db.transaction('entries').objectStore('entries').get(id)); }

  /* 같은 ID로 다시 불러도 두 번 만들지 않는다(재시도 안전). */
  function create(entry) {
    return write(['entries'], ({stores, set}) => {
      const found = stores.entries.get(entry.id);
      found.onsuccess = () => {
        if (found.result) { set(found.result); return; }
        const record = normalize({...entry, revision: 1, updatedAt: Date.now()});
        stores.entries.put(record);
        set(record);
      };
    }).then(r => { notify([entry.id]); return r; });
  }

  /* patch: 바꿀 칸, base: 내가 마지막으로 본 그 칸의 값.
     revision이 달라졌어도 내가 바꾸려는 칸을 다른 창이 건드리지 않았으면 합쳐서 저장한다. */
  function update(id, baseRevision, patch, base, options) {
    const force = options && options.force;
    return write(['entries'], ({stores, fail, set}) => {
      const found = stores.entries.get(id);
      found.onsuccess = () => {
        const current = found.result;
        if (!current) { fail(new StoreError('missing', '이 기록은 다른 창에서 지워졌어요.')); return; }
        if (!force && current.revision !== baseRevision) {
          const fields = Object.keys(base || {}).filter(k => !same(current[k], base[k]) && !same(current[k], patch[k]));
          if (fields.length) { fail(new StoreError('conflict', '다른 창에서 이 기록이 바뀌었어요.', {latest: current, fields})); return; }
        }
        const next = normalize({...current, ...patch, revision: current.revision + 1, updatedAt: Date.now()});
        stores.entries.put(next);
        set(next);
      };
    }).then(r => { notify([id]); return r; });
  }

  function remove(id) {
    return write(['entries', 'photos'], ({stores, set}) => {
      stores.entries.delete(id);
      let removed = 0;
      const cursor = stores.photos.index('entryId').openKeyCursor(IDBKeyRange.only(id));
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (c) { stores.photos.delete(c.primaryKey); removed++; c.continue(); } else set(removed);
      };
    }).then(n => { notify([id], 'removed'); return n; });
  }

  function addPhotos(id, items) {
    return write(['entries', 'photos'], ({stores, fail, set}) => {
      const found = stores.entries.get(id);
      found.onsuccess = () => {
        const current = found.result;
        if (!current) { fail(new StoreError('missing', '이 기록은 다른 창에서 지워졌어요.')); return; }
        const ids = [...(current.photoIds || [])];
        const fresh = items.filter(p => !ids.includes(p.id));
        if (ids.length + fresh.length > MAX_PHOTOS) { fail(new StoreError('limit', '한 기록에 사진은 ' + MAX_PHOTOS + '장까지 담을 수 있어요.')); return; }
        for (const p of fresh) {
          stores.photos.put({id: p.id, entryId: id, blob: p.blob, width: p.width, height: p.height, type: p.blob.type, size: p.blob.size, createdAt: Date.now()});
          ids.push(p.id);
        }
        const next = normalize({...current, photoIds: ids, revision: current.revision + 1, updatedAt: Date.now()});
        stores.entries.put(next);
        set(next);
      };
    }).then(r => { notify([id]); return r; });
  }

  function removePhoto(id, photoId) {
    return write(['entries', 'photos'], ({stores, fail, set}) => {
      const found = stores.entries.get(id);
      found.onsuccess = () => {
        const current = found.result;
        if (!current) { fail(new StoreError('missing', '이 기록은 다른 창에서 지워졌어요.')); return; }
        stores.photos.delete(photoId);
        const next = normalize({...current, photoIds: (current.photoIds || []).filter(p => p !== photoId), revision: current.revision + 1, updatedAt: Date.now()});
        stores.entries.put(next);
        set(next);
      };
    }).then(r => { notify([id]); return r; });
  }

  async function photos(ids) {
    if (!ids || !ids.length) return [];
    const db = await open();
    const store = db.transaction('photos').objectStore('photos');
    return Promise.all(ids.map(pid => req(store.get(pid))));
  }

  async function counts() {
    const db = await open();
    const tx = db.transaction(['entries', 'photos']);
    const [entries, pics] = await Promise.all([req(tx.objectStore('entries').count()), req(tx.objectStore('photos').count())]);
    return {entries, photos: pics};
  }

  async function getMeta(key) { const db = await open(); const v = await req(db.transaction('meta').objectStore('meta').get(key)); return v ? v.value : undefined; }
  function setMeta(key, value) {
    return write(['meta'], ({stores, set}) => { stores.meta.put({key, value}); set(value); }).then(v => { notify([], 'meta'); return v; });
  }

  /* 주인 없는 사진(기록이 없거나 photoIds에 없는 사진)을 지운다. 정상 흐름에서는 생기지 않지만 안전망으로 둔다. */
  function sweepOrphans() {
    return write(['entries', 'photos'], ({stores, set}) => {
      const everything = stores.entries.getAll();
      everything.onsuccess = () => {
        const owned = new Map(everything.result.map(e => [e.id, new Set(e.photoIds || [])]));
        let removed = 0;
        const cursor = stores.photos.index('entryId').openKeyCursor();
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c) { set(removed); return; }
          if (!(owned.get(c.key) && owned.get(c.key).has(c.primaryKey))) { stores.photos.delete(c.primaryKey); removed++; }
          c.continue();
        };
      };
    });
  }

  /* 같은 확장(같은 출처)에 남아 있는 말로일기 v1 기록을 옮긴다.
     - 원본 localStorage 항목은 지우지 않는다.
     - 같은 ID가 이미 있으면 건너뛴다 → 여러 번 실행해도 중복이 생기지 않는다. */
  function fromLegacy(key, v) {
    const created = Number(v.created) || Number(v.updated) || Date.now();
    const known = M.MOOD_BY_KEY[v.mood];
    return normalize({
      id: String(v.id), date: v.date, createdAt: created, updatedAt: Number(v.updated) || created, revision: 1,
      mood: str(v.mood), moodLabel: v.mood ? (known ? known.label : String(v.mood)) : '', moodPickedAt: v.mood ? (Number(v.updated) || created) : 0,
      scene: v.scene, original: v.original, polished: str(v.polished), review: str(v.review),
      question: str(v.question), questionSource: v.question ? 'mallo-v1' : '', answer: str(v.answer),
      sample: v.sample === true, origin: 'mallo.entry.v1',
      legacy: {key, version: v.version ?? null, migratedAt: Date.now(), raw: v}
    });
  }
  async function migrateLegacy(storage) {
    let keys;
    try { storage = storage || root.localStorage; keys = Object.keys(storage).filter(k => k.startsWith(LEGACY_PREFIX)); }
    catch (e) { return {found: 0, added: 0, skipped: 0, invalid: 0, blocked: true}; }
    if (!keys.length) return {found: 0, added: 0, skipped: 0, invalid: 0};
    const parsed = [];
    let invalid = 0;
    for (const key of keys) {
      try {
        const v = JSON.parse(storage.getItem(key));
        if (v && v.id && typeof v.original === 'string' && M.isDayKey(v.date)) parsed.push({key, v}); else invalid++;
      } catch (e) { invalid++; }
    }
    const report = await write(['entries', 'meta'], ({stores, set}) => {
      let pending = parsed.length, added = 0, skipped = 0;
      const finish = () => {
        const r = {found: keys.length, added, skipped, invalid, at: Date.now()};
        stores.meta.put({key: 'migration.mallo.entry.v1', value: r});
        set(r);
      };
      if (!pending) { finish(); return; }
      for (const {key, v} of parsed) {
        const found = stores.entries.get(String(v.id));
        found.onsuccess = () => {
          if (found.result) skipped++; else { stores.entries.put(fromLegacy(key, v)); added++; }
          if (--pending === 0) finish();
        };
      }
    });
    if (report.added) notify(parsed.map(p => String(p.v.id)));
    return report;
  }

  /* 시연용 기록: 고정 ID라 여러 번 눌러도 한 벌만 생긴다. sample:true로 실제 기록과 구분한다. */
  function seed(records) {
    return write(['entries'], ({stores, set}) => {
      let pending = records.length, added = 0;
      if (!pending) { set(0); return; }
      for (const r of records) {
        const found = stores.entries.get(r.id);
        found.onsuccess = () => {
          if (!found.result) { stores.entries.put(normalize({...r, sample: true})); added++; }
          if (--pending === 0) set(added);
        };
      }
    }).then(n => { notify(records.map(r => r.id)); return n; });
  }
  function deleteSamples() {
    return write(['entries', 'photos'], ({stores, set}) => {
      const everything = stores.entries.getAll();
      everything.onsuccess = () => {
        const ids = everything.result.filter(e => e.sample).map(e => e.id);
        for (const id of ids) stores.entries.delete(id);
        const cursor = stores.photos.index('entryId').openKeyCursor();
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c) { set(ids); return; }
          if (ids.includes(c.key)) stores.photos.delete(c.primaryKey);
          c.continue();
        };
      };
    }).then(ids => { notify(ids, 'removed'); return ids.length; });
  }

  root.MalloStore = {
    open, all, get, create, update, remove, addPhotos, removePhoto, photos, counts, getMeta, setMeta,
    sweepOrphans, migrateLegacy, seed, deleteSamples, normalize, StoreError, MAX_PHOTOS, LEGACY_PREFIX, debug,
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
})(globalThis);
