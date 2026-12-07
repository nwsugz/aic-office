/* AIC 사무실 — app logic (file:// safe with built-in fallback data) */
(function () {
  'use strict';

  /* ── data/status.json 과 같은 내용의 폴백 (file:// 대비) ── */
  var FALLBACK_DATA = {
    "office": {
      "title": "AIC 사무실",
      "company": "Acting is Important Company",
      "unit": "피뇨 본부",
      "status": "가동 중",
      "teams": 3,
      "banner": "대표님, 3개 팀이 대기 중이에요",
      "bannerSub": "방이나 캐릭터를 눌러 보세요. 파트별 최근 보고와 다음 할 일을 바로 볼 수 있어요.",
      "chips": [
        "3개 팀 가동",
        "피뇨 외 3팀"
      ]
    },
    "rooms": [
      {
        "id": "hq",
        "name": "비서실",
        "emoji": "🎯",
        "x": 52.5,
        "y": 7.5,
        "role": "대표님 전용 AI 본부장. 일정·업무·의사결정을 총괄하는 AIC의 머리.",
        "current": "3개 팀 업무 배분과 진행 상황 취합, 대표님 보고 자료 준비",
        "next": "AIC 사무실 3팀 체제 개편 내용을 팀별 실행 항목으로 정리해 보고",
        "tags": [
          "피뇨",
          "본부",
          "가동 중"
        ]
      },
      {
        "id": "meeting",
        "name": "회의실",
        "emoji": "🏛️",
        "x": 18,
        "y": 38,
        "role": "팀 간 협업과 대표님 보고가 이루어지는 공간.",
        "current": "AIC 사무실 개편 회의 — 경영·개발·셀러 3개 팀 체제 확정",
        "next": "개발 팀 태스킷 v2.1.0 릴리스 결과와 크몽 등록 준비 상황 점검",
        "tags": [
          "회의",
          "보고",
          "4인 테이블"
        ]
      },
      {
        "id": "mgmt",
        "name": "경영 팀",
        "emoji": "💰",
        "x": 39,
        "y": 58,
        "role": "새 사업 물색과 사업자금 관리. 번 돈을 재투자할 곳을 찾아 불리는 팀.",
        "current": "AIC 수익·지출 구조와 시드머니 관리 방식 정리 중",
        "next": "신규 수익화 아이템 후보 3건을 스카우팅해 ROI 비교표로 보고",
        "tags": [
          "여우",
          "신사업 스카우팅",
          "자금 관리"
        ]
      },
      {
        "id": "dev",
        "name": "개발 팀",
        "emoji": "🛠️",
        "x": 55,
        "y": 38,
        "role": "B2B 솔루션과 게임 개발을 함께 맡는 팀. 태스킷·크몽 상품과 스팀 인디게임.",
        "current": "태스킷 v2.1.0 릴리스 — 공휴일 정확화·데이터 안전·반차/연차, 테스트 119건 통과",
        "next": "크몽 상품 등록 준비, SKCT 연습툴 기획, 스팀 게임 초기 컨셉 3종",
        "tags": [
          "토끼·곰",
          "태스킷 v2.1.0",
          "스팀 게임"
        ]
      },
      {
        "id": "seller",
        "name": "셀러 팀",
        "emoji": "🛍️",
        "x": 70.5,
        "y": 58,
        "role": "만든 것에 가격표를 붙여 파는 팀. 크몽 태스킷·OGQ 캐릭터 스티커 판매와 수익 집계.",
        "current": "수익 대시보드 구축 — 판매 0원 · 리뷰 적립 10,100원 · 받을 예정 7,402원 (2026-12-07)",
        "next": "노션 수익 대시보드에서 확정 수익·파이프라인 확인, 크몽 인증 승인되면 태스킷 등록",
        "tags": [
          "고양이",
          "수익 0원",
          "리뷰 10,100원"
        ]
      },
      {
        "id": "lounge",
        "name": "라운지",
        "emoji": "☕",
        "x": 81,
        "y": 78,
        "role": "잠깐 쉬어가는 공간. 대표님 아이디어가 정리되는 자리.",
        "current": "커피 한 잔과 함께 다음 분기 아이디어 정리 중",
        "next": "대표님 새 안건이 들어오면 여기서 초안을 잡기",
        "tags": [
          "소파",
          "휴식",
          "아이디어"
        ]
      }
    ],
    "meeting": {
      "title": "AIC 사무실 개편 회의",
      "date": "2026-11-27",
      "place": "회의실",
      "attendees": "대표님 · 피뇨 본부 · 경영 팀 · 개발 팀 · 셀러 팀",
      "agenda": [
        {
          "no": 1,
          "title": "명칭 개편",
          "detail": "AIC 비서실 → AIC 사무실, 지휘실 → 비서실, 대회의실 → 회의실"
        },
        {
          "no": 2,
          "title": "3개 팀 체제 확정",
          "detail": "경영 팀 · 개발 팀 · 셀러 팀 — 피뇨 본부 아래 3개 팀으로 재편"
        },
        {
          "no": 3,
          "title": "개발 팀 출범",
          "detail": "솔루션팀 + 스팀팀 통합 — 태스킷·크몽과 스팀 게임 개발을 한 팀이 맡음"
        },
        {
          "no": 4,
          "title": "태스킷 v2.1.0 릴리스 보고",
          "detail": "테스트 119건 통과, Taskit.exe 릴리스 첨부 — 공휴일 정확화·데이터 안전·반차/연차"
        },
        {
          "no": 5,
          "title": "경영 팀 역할",
          "detail": "신사업 물색, 사업자금·수익 관리, 번 돈의 재투자처 탐색"
        },
        {
          "no": 6,
          "title": "셀러 팀 역할",
          "detail": "쿠팡파트너스·SNS·블로그 수익화 콘텐츠 기획과 운영"
        }
      ],
      "decisions": [
        "앱 이름을 AIC 사무실로, 지휘실을 비서실로, 대회의실을 회의실로 바꾼다",
        "4개 팀을 3개 팀(경영·개발·셀러)으로 재편한다",
        "솔루션팀과 스팀팀을 개발 팀으로 통합 — 태스킷 v2.1.0과 스팀 게임을 한 팀이 맡는다",
        "링크셀러팀은 셀러 팀으로, 신사업·투자팀은 경영 팀으로 이름을 바꾼다",
        "라운지는 그대로 유지한다"
      ]
    },
    "departments": [
      {
        "id": "hq",
        "name": "비서실",
        "emoji": "🎯",
        "leader": "피뇨",
        "status": "가동 중",
        "metrics": [
          "관리 팀 3개",
          "보고 대기 6건"
        ],
        "focus": "3개 팀 진행 상황 취합과 대표님 보고 준비"
      },
      {
        "id": "mgmt",
        "name": "경영 팀",
        "emoji": "💰",
        "leader": "여우",
        "status": "가동 중",
        "metrics": [
          "진행 2건",
          "후보 0/3"
        ],
        "focus": "수익·지출·시드머니 관리와 재투자 후보 스카우팅"
      },
      {
        "id": "dev",
        "name": "개발 팀",
        "emoji": "🛠️",
        "leader": "토끼 · 곰",
        "status": "가동 중",
        "metrics": [
          "태스킷 v2.1.0 릴리스",
          "테스트 119건 통과"
        ],
        "focus": "크몽 상품 등록·SKCT 연습툴 기획과 스팀 게임 컨셉 3종"
      },
      {
        "id": "seller",
        "name": "셀러 팀",
        "emoji": "🛍️",
        "leader": "고양이",
        "status": "가동 중",
        "metrics": [
          "판매 수익 0원",
          "리뷰 적립 10,100원",
          "받을 예정 7,402원"
        ],
        "focus": "태스킷·스티커 판매 등록과 리뷰·체험단·설문 수익화"
      }
    ],
    "pending": [
      {
        "dept": "개발 팀",
        "text": "크몽 전문가 인증 심사 결과 — 승인되면 상품 등록 바로 진행"
      },
      {
        "dept": "개발 팀",
        "text": "태스킷 v2.1.0 Windows exe 실기 확인 (SmartScreen 경고 포함)"
      },
      {
        "dept": "개발 팀",
        "text": "SKCT 연습툴 주말 기획안 검토"
      },
      {
        "dept": "개발 팀",
        "text": "스팀 인디게임 초기 컨셉 3종 검토"
      },
      {
        "dept": "셀러 팀",
        "text": "수익 대시보드 확인 — 판매 0원 · 리뷰 적립 10,100원 · 받을 예정 7,402원"
      },
      {
        "dept": "경영 팀",
        "text": "신규 수익화 아이템 후보 3건과 ROI 비교안 검토"
      }
    ],
    "tasks": [
      {
        "id": "t0",
        "dept": "비서실",
        "title": "AIC 사무실 3팀 체제 개편 내용을 팀별 실행 항목으로 정리",
        "note": "경영·개발·셀러 3팀의 역할과 이번 주 우선순위를 대표님께 보고"
      },
      {
        "id": "t1",
        "dept": "개발 팀",
        "title": "태스킷 v2.1.0 릴리스 (테스트 119건 통과)",
        "note": "공휴일·대체공휴일 정확화, 데이터 안전, 반차·연차 — Taskit.exe 릴리스 첨부"
      },
      {
        "id": "t2",
        "dept": "개발 팀",
        "title": "태스킷 v2.1.0 Windows exe 실기 확인",
        "note": "리눅스 환경에서 빌드·테스트만 확인 — exe 실행과 SmartScreen 경고는 직접 확인 필요"
      },
      {
        "id": "t3",
        "dept": "개발 팀",
        "title": "크몽 전문가 인증 후 상품 등록",
        "note": "업무용 계정 nwsugz@gmail.com — 인증 승인 대기 중"
      },
      {
        "id": "t4",
        "dept": "개발 팀",
        "title": "SKCT 연습툴 주말 기획",
        "note": "주말에 기획안 초안 작성"
      },
      {
        "id": "t5",
        "dept": "개발 팀",
        "title": "스팀 인디게임 시장 조사",
        "note": "장르·가격·경쟁작 흐름 정리"
      },
      {
        "id": "t6",
        "dept": "개발 팀",
        "title": "초기 컨셉 3종 도출",
        "note": "시장 조사 결과를 바탕으로 컨셉 3안 작성"
      },
      {
        "id": "t7",
        "dept": "셀러 팀",
        "title": "쿠팡파트너스·SNS 수익화 품목 후보 선정",
        "note": "인스타·틱톡·블로그에 맞는 품목 후보 리스트업"
      },
      {
        "id": "t8",
        "dept": "경영 팀",
        "title": "AIC 수익·지출·시드머니 자금 관리 시트 설계",
        "note": "수익·지출 항목과 시드머니 잔액을 한 장으로 보는 관리 시트 초안"
      },
      {
        "id": "t9",
        "dept": "경영 팀",
        "title": "신규 수익화 아이템 후보 3건 스카우팅 및 ROI 비교",
        "note": "후보 3건의 초기 투자비·회수 기간·리스크를 같은 기준으로 비교"
      }
    ],
    "principles": [
      {
        "title": "Acting is Important Company",
        "text": "대표님의 1인 다각화 사업 조직"
      },
      {
        "title": "업무용 계정",
        "text": "nwsugz@gmail.com 하나로 통일"
      },
      {
        "title": "조직 체제",
        "text": "피뇨 본부 → 3개 팀(경영·개발·셀러)"
      },
      {
        "title": "수익 구조",
        "text": "번 돈은 경영 팀이 관리하고, 재투자처를 찾아 불린다"
      },
      {
        "title": "의사결정",
        "text": "돈과 대외 접촉은 대표님 확인 후 진행"
      }
    ]
  };

  /* ── 저장소 ─────────────────────────────── */
  var KEY = {
    tasks: 'aic.tasks.v1',
    meetings: 'aic.meetings.v1',
    memos: 'aic.memos.v1',
    motion: 'aic.motion.v1',
    room: 'aic.room.v1'
  };

  function load(key, def) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw === null ? def : JSON.parse(raw);
    } catch (e) {
      return def;
    }
  }
  function save(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var state = {
    data: FALLBACK_DATA,
    roomId: 'hq',
    motion: load(KEY.motion, true) !== false,
    done: load(KEY.tasks, {}) || {},
    meetings: load(KEY.meetings, []) || [],
    memos: load(KEY.memos, []) || [],
    filter: '전체'
  };
  var savedRoom = load(KEY.room, null);
  if (savedRoom) state.roomId = savedRoom;

  /* ── 유틸 ───────────────────────────────── */
  function $(sel) { return document.querySelector(sel); }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function stamp(ts) {
    var d = new Date(ts);
    var mm = ('0' + (d.getMonth() + 1)).slice(-2);
    var dd = ('0' + d.getDate()).slice(-2);
    var hh = ('0' + d.getHours()).slice(-2);
    var mi = ('0' + d.getMinutes()).slice(-2);
    return mm + '.' + dd + ' ' + hh + ':' + mi;
  }

  function roomById(id) {
    var rooms = state.data.rooms || [];
    for (var i = 0; i < rooms.length; i++) {
      if (rooms[i].id === id) return rooms[i];
    }
    return rooms[0];
  }

  /* ── 헤더/배너 ──────────────────────────── */
  function renderOffice() {
    var o = state.data.office || {};
    if (o.banner) $('#bannerTitle').textContent = o.banner;
    if (o.bannerSub) $('#bannerSub').textContent = o.bannerSub;
    if (o.status) $('#officeStatusText').textContent = o.status;
    var chips = $('#mapChips');
    var c1 = $('#chipTeams');
    if (c1) c1.textContent = '🟢 ' + ((o.chips && o.chips[0]) || '3개 팀 가동');
    var c2 = $('#chipPeople');
    if (c2) c2.textContent = '👥 ' + ((o.chips && o.chips[1]) || '피뇨 외 3팀');
    if (chips) chips.setAttribute('data-teams', String(o.teams || 3));
  }

  /* ── 탭 ─────────────────────────────────── */
  function activateTab(name) {
    var tabs = document.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      var on = tabs[j].getAttribute('data-tab') === name;
      tabs[j].classList.toggle('is-active', on);
      tabs[j].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var panels = document.querySelectorAll('.panel');
    for (var k = 0; k < panels.length; k++) {
      var show = panels[k].getAttribute('data-panel') === name;
      panels[k].classList.toggle('is-active', show);
      if (show) panels[k].removeAttribute('hidden');
      else panels[k].setAttribute('hidden', '');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function bindTabs() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        activateTab(this.getAttribute('data-tab'));
      });
    }
  }

  /* ── 오피스 맵 배치 + 상세 ──────────────── */
  function renderBadges() {
    var wrap = $('#badges');
    wrap.textContent = '';
    (state.data.rooms || []).forEach(function (room, idx) {
      var b = el('button', 'badge');
      b.type = 'button';
      b.setAttribute('data-room', room.id);
      b.setAttribute('aria-pressed', room.id === state.roomId ? 'true' : 'false');
      b.style.left = room.x + '%';
      b.style.top = room.y + '%';
      b.style.setProperty('--delay', (idx * 0.42).toFixed(2) + 's');
      var ico = el('span', 'badge__ico', room.emoji || '📍');
      var label = el('span', 'badge__label', room.name);
      b.appendChild(ico);
      b.appendChild(label);
      if (room.id === state.roomId) b.classList.add('is-active');
      b.addEventListener('click', function () {
        state.roomId = room.id;
        save(KEY.room, room.id);
        syncBadges();
        renderDetail();
      });
      wrap.appendChild(b);
    });
  }

  function syncBadges() {
    var badges = document.querySelectorAll('.badge');
    for (var i = 0; i < badges.length; i++) {
      var on = badges[i].getAttribute('data-room') === state.roomId;
      badges[i].classList.toggle('is-active', on);
      badges[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function renderDetail() {
    var room = roomById(state.roomId);
    var box = $('#roomDetail');
    if (!room) return;
    box.textContent = '';

    var head = el('div', 'detail__head');
    var emo = el('div', 'detail__emoji', room.emoji || '📍');
    var meta = el('div');
    meta.appendChild(el('div', 'detail__name', room.name));
    var tags = el('div', 'detail__tags');
    (room.tags || []).forEach(function (t) {
      tags.appendChild(el('span', 'detail__tag', t));
    });
    meta.appendChild(tags);
    head.appendChild(emo);
    head.appendChild(meta);
    box.appendChild(head);

    if (room.id === 'hq') {
      var cta = el('button', 'detail__cta', '💬 비서실 채팅방 열기');
      cta.type = 'button';
      cta.addEventListener('click', function () {
        if (window.AICChat && window.AICChat.open) window.AICChat.open();
        else activateTab('chat');
      });
      box.appendChild(cta);
    }

    var blocks = [
      { label: '역할', text: room.role, cls: '' },
      { label: '지금 하는 일', text: room.current, cls: '' },
      { label: '다음 할 일', text: room.next, cls: 'detail__text--next' }
    ];
    blocks.forEach(function (bl) {
      if (!bl.text) return;
      var wrap = el('div', 'detail__block');
      wrap.appendChild(el('div', 'detail__label', '· ' + bl.label));
      wrap.appendChild(el('div', 'detail__text ' + bl.cls, bl.text));
      box.appendChild(wrap);
    });
  }

  function bindMotion() {
    var chip = $('#motionChip');
    var app = $('#app');
    function paint() {
      app.classList.toggle('motion-off', !state.motion);
      chip.classList.toggle('is-on', state.motion);
      chip.setAttribute('aria-pressed', state.motion ? 'true' : 'false');
      chip.textContent = state.motion ? '✨ 움직임 ON' : '✨ 움직임 OFF';
    }
    chip.addEventListener('click', function () {
      state.motion = !state.motion;
      save(KEY.motion, state.motion);
      paint();
    });
    paint();
  }

  /* ── 회의실 ─────────────────────────────── */
  function renderMeeting() {
    var m = state.data.meeting;
    if (!m) return;
    $('#meetingTitle').textContent = m.title || '회의';
    var bits = [];
    if (m.date) bits.push(m.date);
    if (m.place) bits.push(m.place);
    $('#meetingMeta').textContent = (bits.length ? bits.join(' · ') + ' · ' : '') + (m.attendees || '');

    var ol = $('#agendaList');
    ol.textContent = '';
    (m.agenda || []).forEach(function (a, i) {
      var li = el('li', 'agenda__item');
      li.appendChild(el('span', 'agenda__no', a.no || (i + 1)));
      var body = el('div');
      body.appendChild(el('div', 'agenda__title', a.title));
      if (a.detail) body.appendChild(el('div', 'agenda__detail', a.detail));
      li.appendChild(body);
      ol.appendChild(li);
    });

    var ul = $('#decisionList');
    ul.textContent = '';
    (m.decisions || []).forEach(function (d) {
      ul.appendChild(el('li', '', d));
    });

    renderAddedMeetings();
  }

  function renderAddedMeetings() {
    var list = $('#meetingAdded');
    list.textContent = '';
    if (!state.meetings.length) return;
    state.meetings.slice().reverse().forEach(function (item) {
      var li = el('li', 'added-item');
      var body = el('div', 'added-item__body');
      body.appendChild(el('div', 'added-item__title', '📌 ' + item.title));
      if (item.note) body.appendChild(el('div', 'added-item__note', item.note));
      body.appendChild(el('div', 'added-item__time', stamp(item.ts)));
      li.appendChild(body);
      var del = el('button', 'btn btn--ghost', '삭제');
      del.type = 'button';
      del.addEventListener('click', function () {
        state.meetings = state.meetings.filter(function (x) { return x.id !== item.id; });
        save(KEY.meetings, state.meetings);
        renderAddedMeetings();
      });
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function bindMeetingForm() {
    var form = $('#meetingForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var titleEl = $('#meetingInput');
      var noteEl = $('#meetingNote');
      var title = titleEl.value.trim();
      if (!title) return;
      state.meetings.push({
        id: 'm' + Date.now(),
        title: title,
        note: noteEl.value.trim(),
        ts: Date.now()
      });
      save(KEY.meetings, state.meetings);
      titleEl.value = '';
      noteEl.value = '';
      renderAddedMeetings();
    });
  }

  /* ── 작업실 ─────────────────────────────── */
  var FILTERS = ['전체', '비서실', '경영 팀', '개발 팀', '셀러 팀'];

  function renderFilters() {
    var box = $('#taskFilters');
    box.textContent = '';
    FILTERS.forEach(function (name) {
      var b = el('button', 'filter' + (name === state.filter ? ' is-active' : ''), name);
      b.type = 'button';
      b.setAttribute('aria-pressed', name === state.filter ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.filter = name;
        renderFilters();
        renderTasks();
      });
      box.appendChild(b);
    });
  }

  function renderTasks() {
    var all = state.data.tasks || [];
    var doneCount = all.filter(function (t) { return state.done[t.id]; }).length;
    $('#taskProgress').style.width = all.length ? Math.round(doneCount / all.length * 100) + '%' : '0%';
    var open = all.length - doneCount;
    $('#workSummary').textContent = '전체 ' + all.length + '건 중 ' + doneCount + '건 완료, ' + open + '건 남았어요. 체크하면 이 기기에 저장됩니다.';

    var list = $('#taskList');
    list.textContent = '';
    var shown = all.filter(function (t) {
      return state.filter === '전체' || t.dept === state.filter;
    });
    if (!shown.length) {
      list.appendChild(el('li', 'empty', '이 부서에 등록된 태스크가 없어요.'));
      return;
    }
    shown.forEach(function (t) {
      var li = el('li', 'task' + (state.done[t.id] ? ' is-done' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'task__check';
      cb.checked = !!state.done[t.id];
      cb.setAttribute('aria-label', t.title + ' 완료');
      cb.addEventListener('change', function () {
        if (cb.checked) state.done[t.id] = true;
        else delete state.done[t.id];
        save(KEY.tasks, state.done);
        li.classList.toggle('is-done', cb.checked);
        renderTasks();
      });
      li.appendChild(cb);

      var body = el('div', 'task__body');
      var top = el('div', 'task__top');
      var tag = el('span', 'task__dept', t.dept);
      tag.setAttribute('data-dept', t.dept);
      top.appendChild(tag);
      body.appendChild(top);
      body.appendChild(el('div', 'task__title', t.title));
      if (t.note) body.appendChild(el('div', 'task__note', t.note));
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  /* ── 부서현황 ───────────────────────────── */
  function renderDepartments() {
    var grid = $('#deptGrid');
    grid.textContent = '';
    (state.data.departments || []).forEach(function (d) {
      var card = el('article', 'dept');
      var head = el('div', 'dept__head');
      head.appendChild(el('div', 'dept__emoji', d.emoji || '🏢'));
      var nameBox = el('div');
      nameBox.appendChild(el('div', 'dept__name', d.name));
      if (d.leader) nameBox.appendChild(el('div', 'dept__leader', '리드 ' + d.leader));
      head.appendChild(nameBox);
      var st = el('span', 'dept__state');
      var dot = el('span', 'dot dot--green');
      st.appendChild(dot);
      st.appendChild(document.createTextNode(' ' + (d.status || '가동 중')));
      head.appendChild(st);
      card.appendChild(head);

      var metrics = el('div', 'dept__metrics');
      (d.metrics || []).forEach(function (mm) {
        metrics.appendChild(el('span', 'dept__metric', mm));
      });
      card.appendChild(metrics);

      var focus = el('div', 'dept__focus');
      var b = el('b', '', '집중');
      focus.appendChild(b);
      focus.appendChild(document.createTextNode(d.focus || ''));
      card.appendChild(focus);
      grid.appendChild(card);
    });

    var ul = $('#pendingList');
    ul.textContent = '';
    (state.data.pending || []).forEach(function (p) {
      var li = el('li');
      li.appendChild(el('span', 'pending__dot'));
      var body = el('div', 'pending__body');
      body.appendChild(el('div', 'pending__text', p.text));
      body.appendChild(el('span', 'pending__dept', p.dept));
      li.appendChild(body);
      ul.appendChild(li);
    });
  }

  /* ── 메모 ───────────────────────────────── */
  function renderMemos() {
    var list = $('#memoList');
    list.textContent = '';
    if (!state.memos.length) {
      list.appendChild(el('li', 'empty', '아직 저장된 메모가 없어요.'));
      return;
    }
    state.memos.slice().reverse().forEach(function (m) {
      var li = el('li', 'memo-item');
      var body = el('div', 'memo-item__body');
      body.appendChild(el('div', 'memo-item__text', m.text));
      body.appendChild(el('div', 'memo-item__time', stamp(m.ts)));
      li.appendChild(body);
      var del = el('button', 'btn btn--ghost', '삭제');
      del.type = 'button';
      del.addEventListener('click', function () {
        state.memos = state.memos.filter(function (x) { return x.id !== m.id; });
        save(KEY.memos, state.memos);
        renderMemos();
      });
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function bindMemoForm() {
    var form = $('#memoForm');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#memoInput');
      var text = input.value.trim();
      if (!text) return;
      state.memos.push({ id: 'n' + Date.now(), text: text, ts: Date.now() });
      save(KEY.memos, state.memos);
      input.value = '';
      renderMemos();
    });
  }

  function renderPrinciples() {
    var ul = $('#principleList');
    ul.textContent = '';
    (state.data.principles || []).forEach(function (p, i) {
      var li = el('li');
      li.appendChild(el('span', 'principles__mark', i + 1));
      var body = el('div');
      body.appendChild(el('div', 'principles__title', p.title));
      body.appendChild(el('div', 'principles__text', p.text));
      li.appendChild(body);
      ul.appendChild(li);
    });
  }

  /* ── 시작 ───────────────────────────────── */
  function init(data) {
    state.data = data || FALLBACK_DATA;
    if (!state.data.rooms || !state.data.rooms.length) state.data.rooms = FALLBACK_DATA.rooms;
    renderOffice();
    renderBadges();
    renderDetail();
    bindMotion();
    renderMeeting();
    bindMeetingForm();
    renderFilters();
    renderTasks();
    renderDepartments();
    renderMemos();
    bindMemoForm();
    renderPrinciples();
    if (window.AICChat && window.AICChat.init) window.AICChat.init();
  }

  window.AICOffice = { activateTab: activateTab };

  function boot() {
    bindTabs();
    var done = false;
    function go(data) { if (done) return; done = true; init(data); }
    try {
      var req = new XMLHttpRequest();
      req.open('GET', 'data/status.json', true);
      req.onload = function () {
        if (req.status >= 200 && req.status < 300) {
          try { go(JSON.parse(req.responseText)); } catch (e) { go(FALLBACK_DATA); }
        } else {
          go(FALLBACK_DATA);
        }
      };
      req.onerror = function () { go(FALLBACK_DATA); };
      req.send();
      setTimeout(function () { go(FALLBACK_DATA); }, 1200);
    } catch (e) {
      go(FALLBACK_DATA);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
