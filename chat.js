/* AIC 사무실 — 비서실 채팅방
   · 로컬 미리보기 모드(localStorage) ↔ Firebase Realtime Database REST 실시간 모드
   · @멘션 자동완성 · 멘션 필터 · 발신자 선택 */
(function () {
  'use strict';

  var PEOPLE = ['피뇨', '도현', '현주', '도키'];
  var KEY = {
    sender: 'aic.chat.sender.v1',
    messages: 'aic.chat.messages.v1',
    config: 'aic.chat.config.v1',
    seeded: 'aic.chat.seeded.v1',
    client: 'aic.chat.client.v1'
  };
  var DEFAULT_ROOT = 'aic-secretariat';

  var chat = {
    sender: '현주',
    filter: '전체',
    messages: [],
    config: { databaseURL: '', root: DEFAULT_ROOT },
    mode: 'local',
    status: 'local',
    stream: null,
    pollTimer: null,
    started: false,
    popIndex: -1,
    popItems: []
  };

  /* ── 저장 유틸 ─────────────────────────── */
  function readJSON(key, def) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw === null ? def : JSON.parse(raw);
    } catch (e) { return def; }
  }
  function writeJSON(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function $(sel) { return document.querySelector(sel); }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function pad(n) { return ('0' + n).slice(-2); }
  function newId() {
    return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function byTs(a, b) { return (a.ts || 0) - (b.ts || 0); }
  function timeLabel(ts) {
    var d = new Date(ts || Date.now());
    var now = new Date();
    var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    return sameDay ? hm : pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + hm;
  }

  /* ── 설정 ──────────────────────────────── */
  function normalizeConfig(urlRaw, rootRaw) {
    var url = String(urlRaw || '').trim();
    if (url.charAt(0) === '{') {
      try {
        var parsed = JSON.parse(url);
        url = parsed.databaseURL || parsed.databaseUrl || '';
      } catch (e) { url = ''; }
    }
    url = String(url).trim().replace(/\/+$/, '');
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    var root = String(rootRaw || DEFAULT_ROOT).trim().replace(/^\/+|\/+$/g, '') || DEFAULT_ROOT;
    return { databaseURL: url, root: root };
  }

  function loadConfig() {
    var saved = readJSON(KEY.config, null) || {};
    chat.config = normalizeConfig(saved.databaseURL || '', saved.root || DEFAULT_ROOT);
  }

  function messagesUrl() {
    return chat.config.databaseURL.replace(/\/+$/, '') + '/' + chat.config.root + '/messages';
  }

  function clientId() {
    var id = readJSON(KEY.client, null);
    if (!id) { id = 'c' + Math.random().toString(36).slice(2, 10); writeJSON(KEY.client, id); }
    return id;
  }

  /* ── 상태 배지 ─────────────────────────── */
  var STATUS_TEXT = {
    local: '로컬 미리보기 모드',
    connecting: '연결 중…',
    live: '실시간 연결됨',
    error: '연결 오류 · ⚙ 확인'
  };

  function setStatus(status) {
    chat.status = status;
    var lost = status !== 'live';
    ['chatStatus', 'chatStatusModal'].forEach(function (id) {
      var badge = document.getElementById(id);
      if (!badge) return;
      badge.className = 'chat-badge chat-badge--' + status;
      var txt = badge.querySelector('span:last-child');
      if (txt) txt.textContent = STATUS_TEXT[status] || STATUS_TEXT.local;
    });
    var foot = $('#chatFoot');
    if (foot) {
      foot.textContent = status === 'live'
        ? '실시간 연결됨 · 현주 님과 도현 님이 같은 방을 함께 봅니다.'
        : '로컬 미리보기 모드에서는 이 기기에만 저장돼요 · ⚙에서 Firebase URL을 넣으면 두 기기가 실시간으로 이어집니다.';
      foot.className = 'chat-foot' + (status === 'live' ? ' chat-foot--live' : '');
    }
    if (lost && status === 'error') {
      var line = $('#chatTestResult');
      if (line) line.textContent = '';
    }
  }

  /* ── 로컬 저장소 ───────────────────────── */
  function readLocal() {
    var list = readJSON(KEY.messages, []) || [];
    if (!Array.isArray(list)) return [];
    return list.filter(function (m) { return m && m.text; }).map(function (m) {
      return { id: m.id || newId(), from: m.from || '피뇨', text: String(m.text), ts: Number(m.ts) || Date.now() };
    }).sort(byTs);
  }
  function writeLocal(list) {
    writeJSON(KEY.messages, list.slice(-300));
  }

  function seedLocal() {
    if (readJSON(KEY.seeded, false)) return readLocal();
    var now = Date.now();
    var seed = [
      { from: '피뇨', text: '대표님, 비서실 채팅방 문 열었습니다. @현주 @도현 두 분 다 이 방에서 바로 이야기하실 수 있어요.', ts: now - 34 * 60000 },
      { from: '도키', text: '@현주 님 오늘 오후 일정 정리해 뒀어요. 크몽 전문가 인증 결과 확인 건이 제일 급해요!', ts: now - 27 * 60000 },
      { from: '현주', text: '@피뇨 태스킷 크몽 등록은 인증만 되면 바로 올릴 수 있는 거지?', ts: now - 19 * 60000 },
      { from: '피뇨', text: '네 @현주 님. 승인 뜨는 대로 상품 등록 초안부터 보여드릴게요. @도키 는 저녁 일정 확인 부탁해요.', ts: now - 13 * 60000 }
    ].map(function (m) {
      return { id: newId(), from: m.from, text: m.text, ts: m.ts, seed: true };
    });
    writeLocal(seed);
    writeJSON(KEY.seeded, true);
    return seed;
  }

  /* ── 메시지 렌더 ───────────────────────── */
  function mentionNodes(text) {
    var frag = document.createDocumentFragment();
    var re = /(@피뇨|@도현|@현주|@도키)/g;
    var last = 0;
    var m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      var name = m[1].slice(1);
      var b = el('span', 'mention mention--' + name, m[1]);
      b.setAttribute('data-name', name);
      frag.appendChild(b);
      last = m.index + m[1].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    return frag;
  }

  function hasMention(text, name) {
    return String(text).indexOf('@' + name) !== -1;
  }

  function visibleMessages() {
    if (chat.filter === '전체') return chat.messages;
    return chat.messages.filter(function (m) { return hasMention(m.text, chat.filter); });
  }

  function renderMessages() {
    var log = $('#chatLog');
    if (!log) return;
    var nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    log.textContent = '';

    var list = visibleMessages();
    if (!list.length) {
      var empty = el('li', 'chat-empty');
      empty.textContent = chat.filter === '전체'
        ? '아직 메시지가 없어요. 첫 메시지를 남겨 보세요.'
        : '@' + chat.filter + ' 님이 불린 메시지가 아직 없어요.';
      log.appendChild(empty);
      return;
    }

    var prev = null;
    list.forEach(function (m) {
      var mine = m.from === chat.sender;
      var grouped = prev && prev.from === m.from && Math.abs((m.ts || 0) - (prev.ts || 0)) < 5 * 60000;
      var li = el('li', 'msg' + (mine ? ' msg--mine' : '') + (grouped ? ' msg--grouped' : ''));
      li.setAttribute('data-from', m.from);
      li.setAttribute('data-id', m.id);

      var avatar = el('div', 'msg__avatar', m.from.slice(0, 1));
      avatar.setAttribute('aria-hidden', 'true');
      li.appendChild(avatar);

      var body = el('div', 'msg__body');
      var meta = el('div', 'msg__meta');
      meta.appendChild(el('span', 'msg__name', m.from));
      meta.appendChild(el('span', 'msg__time', timeLabel(m.ts)));
      body.appendChild(meta);

      var bubble = el('div', 'msg__bubble');
      bubble.appendChild(mentionNodes(m.text));
      body.appendChild(bubble);
      if (m.failed) body.appendChild(el('div', 'msg__fail', '⚠ 전송 실패 · 연결을 확인해 주세요'));

      li.appendChild(body);
      log.appendChild(li);
      prev = m;
    });

    if (nearBottom || chat.justSent) {
      log.scrollTop = log.scrollHeight;
      chat.justSent = false;
    }
  }

  function renderFilters() {
    var box = $('#chatFilters');
    if (!box) return;
    box.textContent = '';
    ['전체'].concat(PEOPLE).forEach(function (name) {
      var label = name === '전체' ? '전체' : '@' + name;
      var b = el('button', 'chat-filter' + (chat.filter === name ? ' is-active' : ''), label);
      b.type = 'button';
      b.setAttribute('data-filter', name);
      b.setAttribute('aria-pressed', chat.filter === name ? 'true' : 'false');
      if (name !== '전체') {
        var count = chat.messages.filter(function (m) { return hasMention(m.text, name); }).length;
        if (count) {
          var c = el('span', 'chat-filter__count', String(count));
          b.appendChild(c);
        }
      }
      b.addEventListener('click', function () {
        chat.filter = name;
        renderFilters();
        renderMessages();
      });
      box.appendChild(b);
    });
  }

  function renderMentionBar() {
    var bar = $('#chatMentionBar');
    if (!bar) return;
    bar.textContent = '';
    var label = el('span', 'chat-mentionbar__label', '빠른 멘션');
    bar.appendChild(label);
    PEOPLE.forEach(function (name) {
      var b = el('button', 'quick-mention quick-mention--' + name, '@' + name);
      b.type = 'button';
      b.setAttribute('data-mention', name);
      b.addEventListener('click', function () {
        var input = $('#chatInput');
        insertAtCaret(input, '@' + name + ' ');
      });
      bar.appendChild(b);
    });
  }

  function insertAtCaret(input, text) {
    if (!input) return;
    var start = input.selectionStart === undefined ? input.value.length : input.selectionStart;
    var end = input.selectionEnd === undefined ? input.value.length : input.selectionEnd;
    var before = input.value.slice(0, start);
    if (before && !/\s$/.test(before)) text = ' ' + text;
    input.value = before + text + input.value.slice(end);
    var caret = (before + text).length;
    input.focus();
    try { input.setSelectionRange(caret, caret); } catch (e) {}
    hidePop();
    autoGrow(input);
  }

  function renderPeople() {
    var box = $('#chatPeople');
    if (!box) return;
    box.textContent = '';
    box.appendChild(el('span', 'chat-people__label', '참여자'));
    PEOPLE.forEach(function (name) {
      var item = el('span', 'chat-people__item');
      item.setAttribute('data-name', name);
      var dot = el('span', 'chat-people__dot', name.slice(0, 1));
      item.appendChild(dot);
      item.appendChild(document.createTextNode(name));
      if (name === '피뇨' || name === '도키') item.appendChild(el('span', 'chat-people__role', '피클'));
      box.appendChild(item);
    });
  }

  function renderSender() {
    var seg = $('#chatSenderSeg');
    if (!seg) return;
    var btns = seg.querySelectorAll('[data-sender]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-sender') === chat.sender;
      btns[i].classList.toggle('is-active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  /* ── @ 자동완성 ────────────────────────── */
  function mentionQuery(input) {
    var pos = input.selectionStart === undefined ? input.value.length : input.selectionStart;
    var before = input.value.slice(0, pos);
    var m = before.match(/@([가-힣A-Za-z0-9_]*)$/);
    if (!m) return null;
    var at = pos - m[0].length;
    if (at > 0 && !/\s/.test(before.charAt(at - 1))) return null;
    return { start: at, end: pos, q: m[1] };
  }

  function hidePop() {
    var pop = $('#mentionPop');
    if (!pop) return;
    pop.hidden = true;
    pop.textContent = '';
    chat.popIndex = -1;
    chat.popItems = [];
  }

  function showPop(q) {
    var pop = $('#mentionPop');
    if (!pop) return;
    var items = PEOPLE.filter(function (name) { return name.indexOf(q) === 0; });
    if (!items.length) { hidePop(); return; }
    pop.textContent = '';
    chat.popItems = items;
    chat.popIndex = 0;
    items.forEach(function (name, i) {
      var b = el('button', 'mention-pop__item' + (i === 0 ? ' is-active' : ''));
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('data-mention', name);
      b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      var av = el('span', 'mention-pop__avatar', name.slice(0, 1));
      av.setAttribute('data-name', name);
      b.appendChild(av);
      b.appendChild(el('span', 'mention-pop__name', '@' + name));
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { insertMention(name); });
      pop.appendChild(b);
    });
    pop.hidden = false;
  }

  function highlightPop(index) {
    var pop = $('#mentionPop');
    if (!pop) return;
    var items = pop.querySelectorAll('.mention-pop__item');
    if (!items.length) return;
    var n = (index + items.length) % items.length;
    chat.popIndex = n;
    for (var i = 0; i < items.length; i++) {
      var on = i === n;
      items[i].classList.toggle('is-active', on);
      items[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function insertMention(name) {
    var input = $('#chatInput');
    var q = mentionQuery(input);
    if (!input || !q) {
      if (input) insertAtCaret(input, '@' + name + ' ');
      return;
    }
    var insert = '@' + name + ' ';
    input.value = input.value.slice(0, q.start) + insert + input.value.slice(q.end);
    var caret = q.start + insert.length;
    input.focus();
    try { input.setSelectionRange(caret, caret); } catch (e) {}
    hidePop();
    autoGrow(input);
  }

  function autoGrow(input) {
    if (!input) return;
    input.style.height = '';
    if (!input.value) return;
    input.style.height = Math.min(input.scrollHeight, 132) + 'px';
  }

  /* ── 전송 ──────────────────────────────── */
  function sendMessage() {
    var input = $('#chatInput');
    if (!input) return;
    var text = input.value.replace(/\s+$/, '');
    if (!text) return;
    var msg = { id: newId(), from: chat.sender, text: text, ts: Date.now(), client: clientId() };
    input.value = '';
    autoGrow(input);
    hidePop();
    chat.justSent = true;

    chat.messages.push(msg);
    renderFilters();
    renderMessages();

    if (chat.mode === 'local') {
      writeLocal(chat.messages.filter(function (m) { return !m.failed; }));
      return;
    }
    if (chat.status === 'error') {
      msg.failed = true;
      renderMessages();
      return;
    }
    pushRemote(msg).catch(function () {
      msg.failed = true;
      setStatus('error');
      renderMessages();
    });
  }

  function pushRemote(msg) {
    return fetch(messagesUrl() + '/' + encodeURIComponent(msg.id) + '.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: msg.id, from: msg.from, text: msg.text, ts: msg.ts, client: msg.client })
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  /* ── Firebase Realtime Database (REST) ─── */
  function fbGet(url, timeout) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeout || 9000);
    var opts = { cache: 'no-store' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) {
        var err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function normalizeList(obj) {
    var out = [];
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).forEach(function (k) {
      var m = obj[k];
      if (!m || typeof m !== 'object' || typeof m.text !== 'string' || !m.text) return;
      out.push({
        id: m.id || k,
        from: String(m.from || '피뇨'),
        text: String(m.text),
        ts: Number(m.ts) || 0,
        client: m.client || ''
      });
    });
    return out.sort(byTs);
  }

  function applyRemote(list) {
    var pending = chat.messages.filter(function (m) { return m.pending; });
    var merged = list.slice();
    chat.messages = merged.sort(byTs);
    renderFilters();
    renderMessages();
  }

  function stopSync() {
    if (chat.stream) { try { chat.stream.close(); } catch (e) {} chat.stream = null; }
    if (chat.pollTimer) { clearInterval(chat.pollTimer); chat.pollTimer = null; }
  }

  function startPolling() {
    if (chat.pollTimer) return;
    chat.pollTimer = setInterval(function () {
      fbGet(messagesUrl() + '.json', 9000).then(function (obj) {
        setStatus('live');
        applyRemote(normalizeList(obj));
      }).catch(function () { setStatus('error'); });
    }, 7000);
  }

  function startStream() {
    if (typeof window.EventSource === 'undefined') { startPolling(); return; }
    var es;
    try { es = new window.EventSource(messagesUrl() + '.json'); } catch (e) { startPolling(); return; }
    chat.stream = es;
    es.addEventListener('open', function () { setStatus('live'); });
    var onEvent = function (ev) {
      var payload;
      try { payload = JSON.parse(ev.data); } catch (e) { return; }
      if (!payload) return;
      if (payload.path === '/' || typeof payload.path === 'undefined') {
        applyRemote(normalizeList(payload.data));
        return;
      }
      var id = String(payload.path).replace(/^\//, '');
      var next = chat.messages.filter(function (m) { return m.id !== id; });
      if (payload.data) {
        var one = normalizeList((function () { var o = {}; o[id] = payload.data; return o; })());
        if (one.length) next = next.concat(one);
      }
      chat.messages = next.sort(byTs);
      renderFilters();
      renderMessages();
    };
    es.addEventListener('put', onEvent);
    es.addEventListener('patch', onEvent);
    es.onmessage = onEvent;
    es.addEventListener('error', function () {
      try { es.close(); } catch (e) {}
      chat.stream = null;
      setStatus('error');
      startPolling();
    });
  }

  function startSync() {
    stopSync();
    chat.mode = chat.config.databaseURL ? 'firebase' : 'local';
    if (chat.mode === 'local') {
      chat.messages = readLocal();
      setStatus('local');
      renderFilters();
      renderMessages();
      return;
    }
    setStatus('connecting');
    chat.messages = [];
    renderFilters();
    renderMessages();
    fbGet(messagesUrl() + '.json').then(function (obj) {
      applyRemote(normalizeList(obj));
      setStatus('live');
      startStream();
    }).catch(function (err) {
      setStatus('error');
      var line = $('#chatTestResult');
      if (line) {
        line.textContent = err && err.status === 401 || err && err.status === 403
          ? '⛔ 권한 오류 — Realtime Database 규칙에서 .read / .write 허용을 확인해 주세요.'
          : '⚠ 연결하지 못했어요. URL과 데이터 경로를 확인해 주세요.';
      }
      startStream();
    });
  }

  /* ── 설정 모달 ─────────────────────────── */
  function openSettings() {
    var modal = $('#chatSettings');
    if (!modal) return;
    var saved = readJSON(KEY.config, null) || {};
    $('#chatDbUrl').value = saved.databaseURL || '';
    $('#chatRootPath').value = saved.root || DEFAULT_ROOT;
    $('#chatTestResult').textContent = '';
    setStatus(chat.status);
    modal.hidden = false;
    var input = $('#chatDbUrl');
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 30);
  }
  function closeSettings() {
    var modal = $('#chatSettings');
    if (modal) modal.hidden = true;
  }

  function currentFormConfig() {
    return normalizeConfig($('#chatDbUrl').value, $('#chatRootPath').value);
  }

  function testConfig() {
    var cfg = currentFormConfig();
    var line = $('#chatTestResult');
    if (!cfg.databaseURL) {
      line.textContent = '주소가 비어 있어요. 로컬 미리보기 모드로 동작합니다.';
      return;
    }
    line.textContent = '연결 확인 중…';
    fbGet(cfg.databaseURL + '/' + cfg.root + '.json?shallow=true', 8000).then(function () {
      line.textContent = '✅ 연결 성공! 저장하면 두 기기가 실시간으로 이어집니다.';
      line.className = 'modal__result is-ok';
    }).catch(function (err) {
      line.className = 'modal__result is-bad';
      if (err && (err.status === 401 || err.status === 403)) {
        line.textContent = '⛔ 권한 오류(HTTP ' + err.status + ') — 규칙 탭에서 .read / .write 허용을 확인해 주세요.';
      } else if (err && err.name === 'AbortError') {
        line.textContent = '⌛ 응답이 없어요. URL이 정확한지 확인해 주세요.';
      } else {
        line.textContent = '⚠ 연결 실패' + (err && err.message ? ' (' + err.message + ')' : '') + ' — URL을 확인해 주세요.';
      }
    });
  }

  function saveConfig() {
    var cfg = currentFormConfig();
    writeJSON(KEY.config, cfg);
    chat.config = cfg;
    chat.filter = '전체';
    var line = $('#chatTestResult');
    line.className = 'modal__result is-ok';
    line.textContent = cfg.databaseURL ? '저장했어요. 연결을 시작합니다…' : '로컬 미리보기 모드로 저장했어요.';
    startSync();
    setTimeout(closeSettings, 500);
  }

  /* ── 열기/초기화 ───────────────────────── */
  function openChat() {
    if (window.AICOffice && window.AICOffice.activateTab) window.AICOffice.activateTab('chat');
    else {
      var tab = document.querySelector('.tab[data-tab="chat"]');
      if (tab) tab.click();
    }
    var log = $('#chatLog');
    if (log) { setTimeout(function () { log.scrollTop = log.scrollHeight; }, 60); }
  }

  function bind() {
    var form = $('#chatForm');
    var input = $('#chatInput');
    if (!form || !input) return;

    form.addEventListener('submit', function (e) { e.preventDefault(); sendMessage(); });

    input.addEventListener('input', function () {
      autoGrow(input);
      var q = mentionQuery(input);
      if (q) showPop(q.q); else hidePop();
    });
    input.addEventListener('blur', function () { setTimeout(hidePop, 120); });
    input.addEventListener('keydown', function (e) {
      var pop = $('#mentionPop');
      var open = pop && !pop.hidden;
      if (open) {
        if (e.key === 'ArrowDown') { e.preventDefault(); highlightPop(chat.popIndex + 1); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); highlightPop(chat.popIndex - 1); return; }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          insertMention(chat.popItems[chat.popIndex] || chat.popItems[0]);
          return;
        }
        if (e.key === 'Escape') { e.preventDefault(); hidePop(); return; }
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        if (!coarse) { e.preventDefault(); sendMessage(); }
      }
    });

    var seg = $('#chatSenderSeg');
    if (seg) {
      seg.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-sender]');
        if (!btn) return;
        chat.sender = btn.getAttribute('data-sender');
        writeJSON(KEY.sender, chat.sender);
        renderSender();
        renderMessages();
      });
    }

    var gear = $('#chatSettingsBtn');
    if (gear) gear.addEventListener('click', openSettings);
    var close = $('#chatSettingsClose');
    if (close) close.addEventListener('click', closeSettings);
    var modal = $('#chatSettings');
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target.getAttribute('data-close')) closeSettings();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !modal.hidden) closeSettings();
      });
    }
    var save = $('#chatSaveConfig');
    if (save) save.addEventListener('click', saveConfig);
    var test = $('#chatTestConfig');
    if (test) test.addEventListener('click', testConfig);
    var localBtn = $('#chatLocalMode');
    if (localBtn) localBtn.addEventListener('click', function () {
      $('#chatDbUrl').value = '';
      writeJSON(KEY.config, { databaseURL: '', root: DEFAULT_ROOT });
      chat.config = { databaseURL: '', root: DEFAULT_ROOT };
      chat.filter = '전체';
      startSync();
      var line = $('#chatTestResult');
      line.className = 'modal__result';
      line.textContent = '로컬 미리보기 모드로 전환했어요.';
    });

    var mapBtn = $('#mapChatBtn');
    if (mapBtn) mapBtn.addEventListener('click', openChat);

    window.addEventListener('storage', function (e) {
      if (e.key === KEY.messages && chat.mode === 'local') {
        chat.messages = readLocal();
        renderFilters();
        renderMessages();
      }
      if (e.key === KEY.sender) {
        chat.sender = readJSON(KEY.sender, chat.sender) || chat.sender;
        renderSender();
        renderMessages();
      }
    });
  }

  function init() {
    if (chat.started) return;
    chat.started = true;
    chat.sender = readJSON(KEY.sender, '현주') || '현주';
    loadConfig();
    bind();
    renderPeople();
    renderSender();
    renderMentionBar();
    autoGrow($('#chatInput'));

    if (chat.config.databaseURL) {
      startSync();
    } else {
      var seeded = seedLocal();
      chat.messages = seeded.length ? seeded : readLocal();
      setStatus('local');
      renderFilters();
      renderMessages();
    }

    // data/chat-config.json 기본값 (localStorage 설정이 비어 있을 때만 사용)
    var savedUrl = (readJSON(KEY.config, {}) || {}).databaseURL || '';
    fetch('data/chat-config.json', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('no config');
      return res.json();
    }).then(function (cfg) {
      if (savedUrl) return;
      var fileCfg = normalizeConfig(cfg.databaseURL || cfg.databaseUrl || '', cfg.root || DEFAULT_ROOT);
      if (fileCfg.databaseURL) {
        chat.config = fileCfg;
        startSync();
      }
    }).catch(function () {});

    if (/[?&]tab=chat/.test(window.location.search)) setTimeout(openChat, 0);
  }

  window.AICChat = { open: openChat, init: init, state: chat };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
