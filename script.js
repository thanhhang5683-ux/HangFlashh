const STORAGE_KEY = 'hangflash_state_v1';

const DEFAULT_STATE = {
  profile: {
    name: 'Thanh Hằng',
    avatar: '🌿',
    xp: 0,
    streak: 1,
    lastStudyDate: new Date().toISOString().slice(0, 10)
  },
  settings: {
    priority: 'parallel', // parallel | ko_first | en_first
    filters: { program: 'all', track: 'all', level: 'all' },
    layout: { radius: 'round', density: 'normal', fontSize: 1 },
    appIcon: '🌿',
    quizPool: 'unlearned' // unlearned | learned
  },
  activeDeckId: 'deck-snu-1a',
  activeLessonId: 'les-1a-1',
  tab: 'home',
  session: null, // { mode, cards, index, flipped, xpGain, results }
  quizIndex: 0,
  quizFeedback: null,
  settingsTab: 'content' // content | layout | data
};

function seedState() {
  const base = structuredClone(DEFAULT_STATE);
  base.decks = [
    {
      id: 'deck-snu-1a',
      title: '서울대 1A · Dual',
      program: 'korean',
      track: 'snu',
      level: 'basic',
      isCustom: false,
      lessons: [
        {
          id: 'les-1a-1',
          title: 'Bài 1: Chào hỏi & giới thiệu',
          cards: [
            {
              id: 'c1', type: 'vocab', ko: '안녕하세요', en: 'Hello',
              romanization: 'annyeonghaseyo', meaning: 'Xin chào',
              exampleKo: '안녕하세요, 저는 한나예요.', exampleVi: 'Xin chào, mình là Hanna.',
              status: 'unlearned'
            },
            {
              id: 'c2', type: 'vocab', ko: '감사합니다', en: 'Thank you',
              romanization: 'gamsahamnida', meaning: 'Cảm ơn',
              exampleKo: '도와주셔서 감사합니다.', exampleVi: 'Cảm ơn bạn đã giúp.',
              status: 'learned'
            },
            {
              id: 'c3', type: 'grammar', ko: '은/는', en: 'Topic marker',
              romanization: 'eun/neun', meaning: 'Trợ từ chủ đề',
              exampleKo: '저는 학생이에요.', exampleVi: 'Tôi là học sinh.',
              status: 'unlearned'
            }
          ]
        }
      ]
    },
    {
      id: 'deck-topik-1',
      title: 'TOPIK I Từ vựng cốt lõi',
      program: 'korean',
      track: 'topik',
      level: 'intermediate',
      isCustom: false,
      lessons: [
        {
          id: 'les-topik-1',
          title: 'Đời sống & công việc',
          cards: [
            {
              id: 'c4', type: 'vocab', ko: '준비하다', en: 'To prepare',
              romanization: 'junbihada', meaning: 'Chuẩn bị',
              exampleKo: '발표를 준비하고 있어요.', exampleVi: 'Đang chuẩn bị thuyết trình.',
              status: 'unlearned'
            }
          ]
        }
      ]
    },
    {
      id: 'deck-grammar-adv',
      title: 'Ngữ pháp nâng cao -(으)ㄹ 뿐만 아니라',
      program: 'korean',
      track: 'grammar',
      level: 'advanced',
      isCustom: false,
      lessons: [
        {
          id: 'les-gram-1',
          title: 'Mở rộng ý',
          cards: [
            {
              id: 'c5', type: 'grammar', ko: '-(으)ㄹ 뿐만 아니라', en: 'Not only A but also B',
              romanization: '-(eu)l ppunman anira', meaning: 'Không chỉ A mà còn B',
              exampleKo: '한국어뿐만 아니라 영어도 해요.', exampleVi: 'Không chỉ tiếng Hàn mà còn biết tiếng Anh.',
              status: 'unlearned'
            }
          ]
        }
      ]
    }
  ];
  return base;
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.decks)) return seedState();
    return { ...seedState(), ...parsed, session: null };
  } catch {
    return seedState();
  }
}

function saveState() {
  const { session, quizFeedback, ...persistable } = state;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
}

function speak(text, lang) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  window.speechSynthesis.speak(u);
}

function allCards(filter = {}) {
  const out = [];
  for (const d of state.decks) {
    if (filter.deckId && d.id !== filter.deckId) continue;
    for (const l of d.lessons) {
      if (filter.lessonId && l.id !== filter.lessonId) continue;
      for (const c of l.cards) {
        out.push({ deck: d, lesson: l, card: c });
      }
    }
  }
  return out;
}

function getActiveDeck() {
  return state.decks.find(d => d.id === state.activeDeckId) || state.decks[0];
}

function renderCardFaces(card, { flipped = false, priority = state.settings.priority } = {}) {
  const showKoFront = priority === 'parallel' || priority === 'ko_first';
  const showEnFront = priority === 'parallel' || priority === 'en_first';

  const frontParts = [];
  if (showKoFront) {
    frontParts.push(`
      <div class="lang-box">
        <div class="row-between">
          <span class="muted">Tiếng Hàn</span>
          <button type="button" class="btn sm" data-speak="${esc(card.ko)}" data-lang="ko-KR">🔊 Nghe Hàn</button>
        </div>
        <div class="lang-text">${esc(card.ko)}</div>
      </div>
    `);
  }
  if (showEnFront) {
    frontParts.push(`
      <div class="lang-box">
        <div class="row-between">
          <span class="muted">Tiếng Anh</span>
          <button type="button" class="btn sm" data-speak="${esc(card.en)}" data-lang="en-US">🔊 Nghe Anh</button>
        </div>
        <div class="lang-text">${esc(card.en)}</div>
      </div>
    `);
  }

  const backHtml = flipped ? `
    <div class="reveal-box">
      <div><strong>Nghĩa:</strong> ${esc(card.meaning)}</div>
      ${card.romanization ? `<div class="muted">Phiên âm: ${esc(card.romanization)}</div>` : ''}
      ${card.exampleKo ? `<div style="margin-top:6px"><strong>Ví dụ:</strong> ${esc(card.exampleKo)} <button type="button" class="btn sm" data-speak="${esc(card.exampleKo)}" data-lang="ko-KR">🔊</button></div>` : ''}
      ${card.exampleVi ? `<div class="muted">${esc(card.exampleVi)}</div>` : ''}
      <div class="row" style="margin-top:8px">
        <span class="muted">Đối chiếu:</span>
        <span class="pill">${esc(card.ko)}</span>
        <span class="pill">${esc(card.en)}</span>
      </div>
    </div>
  ` : '';

  return `<div class="row" style="flex-direction:column;align-items:stretch">${frontParts.join('')}</div>${backHtml}`;
}

function renderPriorityBar() {
  const p = state.settings.priority;
  const items = [
    ['parallel', 'Song song'],
    ['ko_first', 'Ưu tiên Hàn'],
    ['en_first', 'Ưu tiên Anh']
  ];
  return `
    <div class="priority-strip" role="group" aria-label="Chế độ ưu tiên">
      ${items.map(([k, label]) => `
        <button type="button" class="chip ${p === k ? 'is-active' : ''}" data-priority="${k}">${label}</button>
      `).join('')}
    </div>
  `;
}

function render() {
  const appEl = document.getElementById('app');
  appEl.dataset.density = state.settings.layout.density;
  appEl.dataset.radius = state.settings.layout.radius;
  document.documentElement.style.setProperty('--font-scale', state.settings.layout.fontSize || 1);

  const iconEl = document.getElementById('brandIcon');
  const iconVal = state.settings.appIcon || '🌿';
  iconEl.innerHTML = iconVal.startsWith('http') || iconVal.startsWith('./')
    ? `<img src="${esc(iconVal)}" alt="HangFlash icon" />`
    : esc(iconVal);

  document.getElementById('streakPill').textContent = `🍓 ${state.profile.streak}`;
  document.getElementById('xpPill').textContent = `⚡ ${state.profile.xp} XP`;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.tab === state.tab);
  });

  const root = document.getElementById('viewRoot');
  if (state.session) {
    root.innerHTML = renderSession();
    return;
  }

  if (state.tab === 'home') root.innerHTML = renderHome();
  else if (state.tab === 'roadmap') root.innerHTML = renderRoadmap();
  else if (state.tab === 'decks') root.innerHTML = renderDecks();
  else root.innerHTML = renderProfile();
}

function renderHome() {
  const deck = getActiveDeck();
  const cards = allCards({ deckId: deck?.id });
  const unlearnedAll = allCards().filter(x => x.card.status !== 'learned');
  const customDecks = state.decks.filter(d => d.isCustom || d.id.startsWith('deck-'));

  return `
    <div class="row-between">
      <div>
        <div class="muted">Xin chào, ${esc(state.profile.name)}</div>
        <h2 style="margin:2px 0 0;font-size:20px">Hôm nay học gì?</h2>
      </div>
      <button type="button" class="btn sm soft" data-action="review-unlearned-all">📌 Chưa thuộc (${unlearnedAll.length})</button>
    </div>

    ${renderPriorityBar()}

    <section class="hero-deck">
      <div class="row-between">
        <div>
          <div class="muted">Học phần nổi bật cốt lõi</div>
          <h3 style="margin:2px 0 0">${esc(deck?.title || 'Chưa có bộ')}</h3>
        </div>
        <div class="row">
          <button type="button" class="btn sm" data-action="rename-deck" data-deck-id="${deck?.id}">Đổi tên</button>
          <button type="button" class="btn sm" data-action="add-lesson" data-deck-id="${deck?.id}">+ Bài mới</button>
        </div>
      </div>
      <div class="muted">${deck?.lessons.length || 0} bài · ${cards.length} thẻ</div>
      <div class="trio-actions">
        <button type="button" class="btn primary" data-session="learn" data-deck-id="${deck?.id}">Học ngay</button>
        <button type="button" class="btn soft" data-session="review_unlearned" data-deck-id="${deck?.id}">Ôn tập</button>
        <button type="button" class="btn" data-session="quiz" data-deck-id="${deck?.id}">Kiểm tra</button>
      </div>
    </section>

    <div class="section-title">Học phần của bạn</div>
    <div class="list-item">
      <div class="row-between" style="margin-bottom:8px">
        <span class="muted">Các bộ thẻ đang lưu</span>
        <button type="button" class="btn sm" data-action="add-deck">+ Tạo bộ</button>
      </div>
      <div class="row" style="flex-direction:column;align-items:stretch">
        ${customDecks.map(d => {
          const cnt = allCards({ deckId: d.id }).length;
          return `
            <div class="row-between" style="padding:8px;border-radius:10px;background:var(--surface)">
              <div>
                <strong>${esc(d.title)}</strong>
                <div class="muted">${d.lessons.length} bài · ${cnt} thẻ</div>
              </div>
              <button type="button" class="btn sm ${d.id === deck?.id ? 'primary' : ''}" data-select-deck="${d.id}">Chọn</button>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="section-title">Câu hỏi ôn nhanh</div>
    ${renderHomeQuiz()}
  `;
}

function renderHomeQuiz() {
  const poolMode = state.settings.quizPool;
  const pool = allCards().filter(x => poolMode === 'learned' ? x.card.status === 'learned' : x.card.status !== 'learned');
  const source = pool.length ? pool : allCards();
  if (!source.length) return `<div class="quiz-box muted">Chưa có thẻ để tạo câu hỏi.</div>`;

  const item = source[state.quizIndex % source.length];
  const card = item.card;
  const options = buildQuizOptions(card, allCards().map(x => x.card));
  const promptText = state.settings.priority === 'en_first' ? card.en : card.ko;

  return `
    <div class="quiz-box">
      <div class="row-between">
        <span class="muted">Nguồn: ${poolMode === 'learned' ? '✅ Đã thuộc' : '📌 Chưa thuộc'}</span>
        <button type="button" class="btn sm" data-action="toggle-quiz-pool">Đổi nguồn</button>
      </div>
      <div style="margin-top:8px;font-size:18px;font-weight:700">${esc(promptText)}</div>
      <div class="quiz-options">
        ${options.map(opt => {
          let cls = 'quiz-opt';
          if (state.quizFeedback) {
            if (opt === card.meaning) cls += ' is-right';
            else if (opt === state.quizFeedback.picked) cls += ' is-wrong';
          }
          return `<button type="button" class="${cls}" data-quiz-answer="${esc(opt)}" data-card-id="${card.id}">${esc(opt)}</button>`;
        }).join('')}
      </div>
      ${state.quizFeedback ? `
        <div class="row-between" style="margin-top:10px">
          <span class="${state.quizFeedback.ok ? 'badge-ok' : 'badge-warn'}">${state.quizFeedback.ok ? 'Chính xác (+10 XP)' : 'Chưa đúng — giữ ôn lại'}</span>
          <button type="button" class="btn sm primary" data-action="next-quiz">Câu tiếp</button>
        </div>
      ` : ''}
    </div>
  `;
}

function buildQuizOptions(target, pool) {
  const others = [...new Set(pool.filter(c => c.id !== target.id && c.meaning).map(c => c.meaning))];
  const picks = others.sort(() => Math.random() - 0.5).slice(0, 3);
  return [...new Set([target.meaning, ...picks])].sort(() => Math.random() - 0.5);
}

function renderRoadmap() {
  const f = state.settings.filters;
  const filteredDecks = state.decks.filter(d => {
    if (f.program !== 'all' && d.program !== f.program) return false;
    if (f.track !== 'all' && d.track !== f.track) return false;
    if (f.level !== 'all' && d.level !== f.level) return false;
    return true;
  });

  return `
    ${renderPriorityBar()}

    <div class="filter-tier-1">
      ${[['all', 'Tất cả chương trình'], ['korean', 'Chương trình tiếng Hàn']].map(([k, lbl]) => `
        <button type="button" class="chip ${f.program === k ? 'is-active' : ''}" data-filter-program="${k}">${lbl}</button>
      `).join('')}
    </div>

    <div class="filter-tier-2">
      ${[['all', 'Tất cả nhóm'], ['snu', '서울대 (1A–6B)'], ['topik', 'TOPIK'], ['grammar', 'Ngữ pháp']].map(([k, lbl]) => `
        <button type="button" class="chip ${f.track === k ? 'is-active' : ''}" data-filter-track="${k}">${lbl}</button>
      `).join('')}
    </div>

    <div class="filter-tier-3" aria-label="Cấp độ">
      ${[['all', 'Tất cả'], ['basic', 'Sơ cấp'], ['intermediate', 'Trung cấp'], ['advanced', 'Cao cấp']].map(([k, lbl]) => `
        <button type="button" class="level-chip ${f.level === k ? 'is-active' : ''}" data-filter-level="${k}">${lbl}</button>
      `).join('')}
    </div>

    ${filteredDecks.map(d => `
      <div class="card">
        <div class="row-between">
          <strong>${esc(d.title)}</strong>
          <button type="button" class="btn sm soft" data-open-lesson-sheet="${d.id}">Chọn bài</button>
        </div>
        <div class="row" style="margin-top:8px;flex-direction:column;align-items:stretch">
          ${d.lessons.map(l => `
            <div class="row-between" style="padding:8px;border-radius:10px;background:var(--surface)">
              <div>
                <div><strong>${esc(l.title)}</strong></div>
                <div class="muted">${l.cards.length} khung</div>
              </div>
              <div class="row">
                <button type="button" class="btn sm" data-add-card="${d.id}|${l.id}|vocab">+Từ</button>
                <button type="button" class="btn sm" data-add-card="${d.id}|${l.id}|grammar">+NP</button>
                <button type="button" class="btn sm primary" data-session="learn" data-deck-id="${d.id}" data-lesson-id="${l.id}">Học</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('') || `<div class="card muted">Không có học phần khớp bộ lọc.</div>`}
  `;
}

function renderDecks() {
  const all = allCards();
  const unlearned = all.filter(x => x.card.status !== 'learned').length;
  const learned = all.filter(x => x.card.status === 'learned').length;

  return `
    <div class="card">
      <div class="row-between">
        <div>
          <h3 style="margin:0">Ôn tập & Quản lý thẻ</h3>
          <div class="muted">Tổng ${all.length} thẻ · 📌 ${unlearned} chưa thuộc · ✅ ${learned} đã thuộc</div>
        </div>
        <button type="button" class="btn sm primary" data-session="quiz">⚡ Ôn nhanh</button>
      </div>
      <div class="row" style="margin-top:10px">
        <button type="button" class="btn soft" data-session="review_unlearned">📌 Học lại chưa thuộc</button>
        <button type="button" class="btn" data-session="review_learned">✅ Ôn lại đã thuộc</button>
      </div>
    </div>

    ${state.decks.map(d => `
      <div class="list-item row-between">
        <div>
          <strong>${esc(d.title)}</strong>
          <div class="muted">${d.lessons.length} bài · ${allCards({ deckId: d.id }).length} thẻ</div>
        </div>
        <button type="button" class="btn sm primary" data-session="learn" data-deck-id="${d.id}">Học bộ</button>
      </div>
    `).join('')}
  `;
}

function renderProfile() {
  const st = state.settingsTab;
  return `
    <div class="card row-between">
      <div class="row">
        <div class="brand-icon">${esc(state.profile.avatar || '🌿')}</div>
        <div>
          <strong>${esc(state.profile.name)}</strong>
          <div class="muted">XP: ${state.profile.xp} · Chuỗi: ${state.profile.streak} ngày</div>
        </div>
      </div>
      <button type="button" class="btn sm" data-action="edit-profile">Sửa hồ sơ</button>
    </div>

    <div class="section-title">Cài đặt → Sửa</div>
    <div class="row">
      ${[['content', 'Nội dung'], ['layout', 'Khung & ưu tiên'], ['data', 'Icon & dữ liệu']].map(([k, lbl]) => `
        <button type="button" class="chip ${st === k ? 'is-active' : ''}" data-settings-tab="${k}">${lbl}</button>
      `).join('')}
    </div>

    ${st === 'content' ? `
      <div class="card">
        <div class="row-between">
          <strong>Quản lý học phần & thẻ</strong>
          <button type="button" class="btn sm primary" data-action="add-deck">+ Thêm bộ</button>
        </div>
        <div class="muted" style="margin-top:6px">Mở Lộ trình để dùng +Từ / +NP cho từng bài, hoặc chọn bộ ở Trang chủ để đổi tên.</div>
      </div>
    ` : ''}

    ${st === 'layout' ? `
      <div class="card">
        ${renderPriorityBar()}
        <div class="row" style="margin-top:10px">
          <select id="densitySelect">
            <option value="compact" ${state.settings.layout.density === 'compact' ? 'selected' : ''}>Mật độ gọn</option>
            <option value="normal" ${state.settings.layout.density === 'normal' ? 'selected' : ''}>Mật độ chuẩn</option>
            <option value="spacious" ${state.settings.layout.density === 'spacious' ? 'selected' : ''}>Mật độ thoáng</option>
          </select>
          <select id="radiusSelect">
            <option value="sharp" ${state.settings.layout.radius === 'sharp' ? 'selected' : ''}>Bo góc nhẹ</option>
            <option value="round" ${state.settings.layout.radius === 'round' ? 'selected' : ''}>Bo góc vừa</option>
            <option value="pill" ${state.settings.layout.radius === 'pill' ? 'selected' : ''}>Bo góc tròn</option>
          </select>
        </div>
      </div>
    ` : ''}

    ${st === 'data' ? `
      <div class="card">
        <label class="muted">Icon xem trước trong app (emoji hoặc URL/./icon-512.png)</label>
        <div class="row" style="margin-top:6px">
          <input id="appIconInput" value="${esc(state.settings.appIcon)}" />
          <button type="button" class="btn sm primary" data-action="save-icon">Lưu</button>
        </div>
        <div class="muted" style="margin-top:6px">Icon ngoài màn hình chính PWA cần đồng bộ manifest.json & icon-512.png rồi gỡ/ghim lại.</div>
        <div class="row" style="margin-top:12px">
          <button type="button" class="btn soft" data-action="export-json">Xuất JSON</button>
          <label class="btn" style="margin:0">
            Nhập JSON
            <input type="file" id="importJsonInput" accept="application/json" style="display:none" />
          </label>
          <button type="button" class="btn" data-action="reset-state">Đặt lại mặc định</button>
        </div>
      </div>
    ` : ''}
  `;
}

function renderSession() {
  const s = state.session;
  if (s.index >= s.cards.length) {
    const remainingUnlearned = s.results.filter(r => r.status !== 'learned').length;
    return `
      <div class="session-card">
        <h3 style="margin:0">Tổng kết phiên</h3>
        <div class="muted" style="margin-top:6px">Đã học ${s.cards.length} thẻ · +${s.xpGain} XP · Còn ${remainingUnlearned} thẻ chưa thuộc</div>
        <div class="row" style="margin-top:14px">
          ${remainingUnlearned > 0 ? `<button type="button" class="btn primary" data-action="retry-session-unlearned">Học lại từ chưa thuộc</button>` : ''}
          <button type="button" class="btn soft" data-action="exit-session">Về Trang chủ</button>
        </div>
      </div>
    `;
  }

  const item = s.cards[s.index];
  const card = item.card;
  return `
    <div class="row-between">
      <button type="button" class="btn sm" data-action="exit-session">← Thoát</button>
      <span class="pill">${s.index + 1} / ${s.cards.length}</span>
    </div>
    <div class="session-card">
      ${renderCardFaces(card, { flipped: s.flipped })}
      <div class="row" style="margin-top:12px">
        <button type="button" class="btn" data-action="flip-card">${s.flipped ? 'Ẩn mặt sau' : 'Lật thẻ'}</button>
        <button type="button" class="btn soft" data-mark-card="${card.id}" data-status="learned">✅ Đã thuộc</button>
        <button type="button" class="btn" data-mark-card="${card.id}" data-status="unlearned">📌 Chưa thuộc</button>
      </div>
      <div class="row-between" style="margin-top:10px">
        <span class="${card.status === 'learned' ? 'badge-ok' : 'badge-warn'}">${card.status === 'learned' ? '✅ Đã thuộc' : '📌 Chưa thuộc'}</span>
        <button type="button" class="btn sm primary" data-action="next-card">Tiếp →</button>
      </div>
    </div>
  `;
}

function startSession(mode, opts = {}) {
  let pool = allCards({ deckId: opts.deckId, lessonId: opts.lessonId });
  if (mode === 'review_unlearned') pool = pool.filter(x => x.card.status !== 'learned');
  if (mode === 'review_learned') pool = pool.filter(x => x.card.status === 'learned');
  if (mode === 'quiz') {
    const prio = pool.filter(x => x.card.status !== 'learned');
    pool = (prio.length ? prio : pool).sort(() => Math.random() - 0.5);
  }
  if (!pool.length) {
    alert('Không có thẻ phù hợp cho chế độ này.');
    return;
  }
  state.session = {
    mode,
    cards: pool,
    index: 0,
    flipped: false,
    xpGain: 0,
    results: pool.map(x => ({ id: x.card.id, status: x.card.status }))
  };
  render();
}

function openModal(html) {
  const modal = document.getElementById('modalRoot');
  modal.innerHTML = `<div class="modal-card">${html}</div>`;
  modal.classList.remove('hidden');
}

function closeModal() {
  const modal = document.getElementById('modalRoot');
  modal.classList.add('hidden');
  modal.innerHTML = '';
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-action]');
  if (!t) return;

  if (t.dataset.tab) { state.tab = t.dataset.tab; state.session = null; render(); return; }
  if (t.dataset.priority) { state.settings.priority = t.dataset.priority; saveState(); render(); return; }
  if (t.dataset.filterProgram) { state.settings.filters.program = t.dataset.filterProgram; saveState(); render(); return; }
  if (t.dataset.filterTrack) { state.settings.filters.track = t.dataset.filterTrack; saveState(); render(); return; }
  if (t.dataset.filterLevel) { state.settings.filters.level = t.dataset.filterLevel; saveState(); render(); return; }
  if (t.dataset.settingsTab) { state.settingsTab = t.dataset.settingsTab; render(); return; }
  if (t.dataset.selectDeck) { state.activeDeckId = t.dataset.selectDeck; saveState(); render(); return; }

  if (t.dataset.speak) { speak(t.dataset.speak, t.dataset.lang); return; }

  if (t.dataset.session) {
    startSession(t.dataset.session, { deckId: t.dataset.deckId, lessonId: t.dataset.lessonId });
    return;
  }

  const act = t.dataset.action;
  if (act === 'review-unlearned-all') startSession('review_unlearned');
  if (act === 'flip-card' && state.session) { state.session.flipped = !state.session.flipped; render(); }
  if (act === 'next-card' && state.session) { state.session.index++; state.session.flipped = false; render(); }
  if (act === 'exit-session') { state.session = null; render(); }
  if (act === 'retry-session-unlearned' && state.session) {
    const ids = new Set(state.session.results.filter(r => r.status !== 'learned').map(r => r.id));
    const retryCards = allCards().filter(x => ids.has(x.card.id));
    state.session = { mode: 'review_unlearned', cards: retryCards, index: 0, flipped: false, xpGain: 0, results: retryCards.map(x => ({ id: x.card.id, status: x.card.status })) };
    render();
  }

  if (t.dataset.markCard) {
    const cardId = t.dataset.markCard;
    const status = t.dataset.status;
    for (const { card } of allCards()) {
      if (card.id === cardId) {
        card.status = status;
        if (status === 'learned') {
          state.profile.xp += 5;
          if (state.session) state.session.xpGain += 5;
        }
      }
    }
    if (state.session) {
      const r = state.session.results.find(x => x.id === cardId);
      if (r) r.status = status;
    }
    saveState();
    render();
  }

  if (t.dataset.quizAnswer && !state.quizFeedback) {
    const cardId = t.dataset.cardId;
    const picked = t.dataset.quizAnswer;
    const found = allCards().find(x => x.card.id === cardId)?.card;
    const ok = found && picked === found.meaning;
    state.quizFeedback = { picked, ok };
    if (ok) {
      state.profile.xp += 10;
      if (found) found.status = 'learned';
    }
    saveState();
    render();
  }
  if (act === 'next-quiz') { state.quizIndex++; state.quizFeedback = null; render(); }
  if (act === 'toggle-quiz-pool') {
    state.settings.quizPool = state.settings.quizPool === 'learned' ? 'unlearned' : 'learned';
    state.quizFeedback = null;
    saveState();
    render();
  }

  if (t.dataset.openLessonSheet) {
    const deck = state.decks.find(d => d.id === t.dataset.openLessonSheet);
    if (!deck) return;
    openModal(`
      <div class="row-between"><strong>${esc(deck.title)}</strong><button type="button" class="btn sm" data-action="close-modal">Đóng</button></div>
      <button type="button" class="btn soft" data-session="review_learned" data-deck-id="${deck.id}">✅ Ôn lại từ đã thuộc (bộ này)</button>
      ${deck.lessons.map(l => `
        <div class="row-between" style="padding:8px;background:var(--surface);border-radius:10px">
          <span>${esc(l.title)}</span>
          <button type="button" class="btn sm primary" data-session="learn" data-deck-id="${deck.id}" data-lesson-id="${l.id}">Học</button>
        </div>
      `).join('')}
    `);
  }

  if (act === 'close-modal') closeModal();

  if (act === 'rename-deck') {
    const deck = getActiveDeck();
    const name = prompt('Tên học phần mới:', deck?.title || '');
    if (name && deck) { deck.title = name.trim(); saveState(); render(); }
  }

  if (act === 'add-deck') {
    const title = prompt('Tên bộ thẻ mới:');
    if (!title) return;
    const id = 'deck-' + Date.now();
    state.decks.push({
      id, title: title.trim(), program: 'korean', track: 'snu', level: 'basic', isCustom: true,
      lessons: [{ id: 'les-' + Date.now(), title: 'Bài 1', cards: [] }]
    });
    state.activeDeckId = id;
    saveState();
    render();
  }

  if (act === 'add-lesson') {
    const deck = getActiveDeck();
    const title = prompt('Tên bài học mới:');
    if (title && deck) {
      deck.lessons.push({ id: 'les-' + Date.now(), title: title.trim(), cards: [] });
      saveState();
      render();
    }
  }

  if (t.dataset.addCard) {
    const [deckId, lessonId, type] = t.dataset.addCard.split('|');
    const ko = prompt('Tiếng Hàn:');
    if (!ko) return;
    const en = prompt('Tiếng Anh:') || '';
    const meaning = prompt('Nghĩa tiếng Việt:') || '';
    const deck = state.decks.find(d => d.id === deckId);
    const lesson = deck?.lessons.find(l => l.id === lessonId);
    if (lesson) {
      lesson.cards.push({ id: 'c-' + Date.now(), type, ko: ko.trim(), en: en.trim(), meaning: meaning.trim(), status: 'unlearned' });
      saveState();
      render();
    }
  }

  if (act === 'edit-profile') {
    const name = prompt('Tên hiển thị:', state.profile.name);
    if (name) { state.profile.name = name.trim(); saveState(); render(); }
  }

  if (act === 'save-icon') {
    const v = document.getElementById('appIconInput')?.value.trim();
    if (v) { state.settings.appIcon = v; saveState(); render(); }
  }

  if (act === 'export-json') {
    const blob = new Blob([localStorage.getItem(STORAGE_KEY) || '{}'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hangflash-backup.json';
    a.click();
  }

  if (act === 'reset-state') {
    if (confirm('Đặt lại toàn bộ dữ liệu về mặc định?')) {
      localStorage.removeItem(STORAGE_KEY);
      state = seedState();
      render();
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'densitySelect') { state.settings.layout.density = e.target.value; saveState(); render(); }
  if (e.target.id === 'radiusSelect') { state.settings.layout.radius = e.target.value; saveState(); render(); }
  if (e.target.id === 'importJsonInput') {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then(txt => {
      const parsed = JSON.parse(txt);
      if (!Array.isArray(parsed.decks)) throw new Error('Schema không hợp lệ');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      state = loadState();
      render();
      alert('Nhập JSON thành công.');
    }).catch(err => alert('Lỗi nhập JSON: ' + err.message));
  }
});

render();