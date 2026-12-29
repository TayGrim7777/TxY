// AI Field Manual — Interactive App, Custom Cursor, Particle Canvas & Quiz Studio

(() => {
  const STORAGE_KEY = "ai_field_manual_state_v1";
  const SHARED_DB_KEY = "ai_field_manual_db_v1";
  const CAT_LABELS = {
    all: "ทั้งหมด",
    foundations: "พื้นฐาน AI",
    web: "ทำเว็บ",
    video: "ทำคลิป",
    games: "เกม & แอป",
  };

  function loadSharedDb() {
    try {
      const raw = localStorage.getItem(SHARED_DB_KEY);
      if (!raw) return { currentUser: null, users: {}, activityLog: [] };
      const p = JSON.parse(raw);
      return {
        currentUser: p.currentUser || null,
        users: p.users || {},
        activityLog: Array.isArray(p.activityLog) ? p.activityLog : [],
      };
    } catch {
      return { currentUser: null, users: {}, activityLog: [] };
    }
  }

  function saveSharedDb(db) {
    try {
      localStorage.setItem(SHARED_DB_KEY, JSON.stringify(db));
    } catch {
      // ignore quota errors
    }
  }

  let sharedDb = loadSharedDb();

  function syncUserToDb(action, detail, scoreText) {
    if (!sharedDb.currentUser || !sharedDb.currentUser.email) return;
    const key = sharedDb.currentUser.email.toLowerCase();
    const now = new Date().toISOString();
    const existing = sharedDb.users[key] || {
      name: sharedDb.currentUser.name,
      email: sharedDb.currentUser.email,
      joinedAt: now,
      totalSessions: 1,
    };

    sharedDb.users[key] = {
      ...existing,
      name: sharedDb.currentUser.name,
      email: sharedDb.currentUser.email,
      lastActiveAt: now,
      readTracks: [...state.readTracks],
      masteredTerms: [...state.masteredTerms],
      quizStats: structuredClone(state.quizStats),
    };

    if (action) {
      sharedDb.activityLog.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        email: key,
        name: sharedDb.currentUser.name,
        action,
        detail: detail || "",
        score: scoreText || "",
        timestamp: now,
      });
      sharedDb.activityLog = sharedDb.activityLog.slice(0, 120);
    }

    saveSharedDb(sharedDb);
  }

  const defaultState = {
    theme: "light",
    readTracks: [],
    masteredTerms: [],
    quizStats: {
      totalAnswered: 0,
      totalCorrect: 0,
      byCat: {
        foundations: { answered: 0, correct: 0 },
        web: { answered: 0, correct: 0 },
        video: { answered: 0, correct: 0 },
        games: { answered: 0, correct: 0 },
      },
      bestMatchTime: null,
      history: [],
    },
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(defaultState),
        ...parsed,
        quizStats: {
          ...structuredClone(defaultState.quizStats),
          ...(parsed.quizStats || {}),
          byCat: {
            ...structuredClone(defaultState.quizStats.byCat),
            ...(parsed.quizStats?.byCat || {}),
          },
        },
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  let state = loadState();
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota issues
    }
  }

  /* ----------------------------------------------------------
     1. Theme Switcher
     ---------------------------------------------------------- */
  const htmlEl = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");

  function applyTheme(theme) {
    state.theme = theme;
    htmlEl.setAttribute("data-theme", theme);
    themeIcon.textContent = theme === "dark" ? "☀" : "☾";
    saveState();
  }
  applyTheme(state.theme || "light");

  themeBtn.addEventListener("click", () => {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  /* ----------------------------------------------------------
     2. Reading Progress Bar
     ---------------------------------------------------------- */
  const progressBar = document.getElementById("reading-progress");
  window.addEventListener(
    "scroll",
    () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      progressBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
    },
    { passive: true }
  );

  /* ----------------------------------------------------------
     3. Custom Ring Cursor (lagging outer ring + crisp dot)
     ---------------------------------------------------------- */
  const cursorDot = document.getElementById("cursor-dot");
  const cursorRing = document.getElementById("cursor-ring");
  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false };
  const ring = { x: pointer.x, y: pointer.y };

  const isFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (isFinePointer) {
    window.addEventListener("mousemove", (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.active) {
        pointer.active = true;
        document.body.classList.add("cursor-active");
      }
      cursorDot.style.left = `${pointer.x}px`;
      cursorDot.style.top = `${pointer.y}px`;
    });

    window.addEventListener("mouseleave", () => {
      pointer.active = false;
      document.body.classList.remove("cursor-active");
    });

    window.addEventListener("mousedown", () => document.body.classList.add("cursor-down"));
    window.addEventListener("mouseup", () => document.body.classList.remove("cursor-down"));

    document.addEventListener("mouseover", (e) => {
      const hit = e.target.closest("a, button, input, select, [data-interactive]");
      document.body.classList.toggle("cursor-hover", Boolean(hit));
    });

    function animateCursor() {
      ring.x += (pointer.x - ring.x) * 0.16;
      ring.y += (pointer.y - ring.y) * 0.16;
      cursorRing.style.left = `${ring.x}px`;
      cursorRing.style.top = `${ring.y}px`;
      requestAnimationFrame(animateCursor);
    }
    requestAnimationFrame(animateCursor);
  }

  /* ----------------------------------------------------------
     4. Editorial Constellation Particle Canvas Background
     ---------------------------------------------------------- */
  const canvas = document.getElementById("bg-canvas");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let cw = 0;
  let ch = 0;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(72, Math.max(28, Math.floor((cw * ch) / 21000)));
    particles = Array.from({ length: targetCount }, () => ({
      x: Math.random() * cw,
      y: Math.random() * ch,
      vx: (Math.random() - 0.5) * 0.36,
      vy: (Math.random() - 0.5) * 0.36,
      r: 1.2 + Math.random() * 1.4,
      accent: Math.random() < 0.22,
    }));
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  function getCssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function drawCanvas() {
    ctx.clearRect(0, 0, cw, ch);
    const inkRgb = getCssVar("--particle-rgb") || "22, 22, 20";
    const accRgb = getCssVar("--particle-accent-rgb") || "184, 68, 30";
    const linkDist = 135;
    const mouseDist = 175;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!prefersReducedMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > cw) p.vx *= -1;
        if (p.y < 0 || p.y > ch) p.vy *= -1;
      }

      // Draw particle node
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.accent ? `rgba(${accRgb}, 0.52)` : `rgba(${inkRgb}, 0.22)`;
      ctx.fill();

      // Connect nearby particles
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d = Math.hypot(dx, dy);
        if (d < linkDist) {
          const alpha = (1 - d / linkDist) * 0.13;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(${inkRgb}, ${alpha})`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // Connect particle to cursor
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < mouseDist) {
          const alpha = (1 - d / mouseDist) * 0.34;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.strokeStyle = `rgba(${accRgb}, ${alpha})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }
      }
    }

    if (!prefersReducedMotion) {
      requestAnimationFrame(drawCanvas);
    }
  }
  drawCanvas();

  /* ----------------------------------------------------------
     5. Hero Live Counters
     ---------------------------------------------------------- */
  function updateHeroStats() {
    document.getElementById("stat-read-count").textContent = `${state.readTracks.length}/4`;
    document.getElementById("stat-terms-count").textContent = `${state.masteredTerms.length}`;
    const tot = state.quizStats.totalAnswered;
    const cor = state.quizStats.totalCorrect;
    const acc = tot > 0 ? Math.round((cor / tot) * 100) : 0;
    document.getElementById("stat-quiz-acc").textContent = `${acc}%`;
    document.getElementById("stat-quiz-total").textContent = `${tot}`;
  }

  /* ----------------------------------------------------------
     6. Track Reading Room
     ---------------------------------------------------------- */
  const trackTabs = document.querySelectorAll(".tab-btn");
  const trackContent = document.getElementById("track-content");
  let currentTrack = "foundations";

  function renderTrack(trackId) {
    currentTrack = trackId;
    const t = window.AI_DATA.tracks[trackId];
    const isDone = state.readTracks.includes(trackId);

    const groupsHtml = t.groups
      .map(
        (g) => `
        <h4 class="subgroup-title">${g.heading}</h4>
        <div class="resource-grid">
          ${g.items
            .map(
              (item) => `
              <a class="resource-card" href="${item.url}" target="_blank" rel="noopener noreferrer" data-interactive>
                <div>
                  <div class="res-top">
                    <span class="res-name">${item.name}</span>
                    <span class="res-badge">${item.badge}</span>
                  </div>
                  <p class="res-desc">${item.desc}</p>
                </div>
                <span class="res-link-hint">เปิดแหล่งเรียนรู้ ↗</span>
              </a>
            `
            )
            .join("")}
        </div>
      `
      )
      .join("");

    trackContent.innerHTML = `
      <div class="track-header">
        <div>
          <h3>${t.title}</h3>
          <p>${t.summary}</p>
        </div>
        <button class="complete-toggle ${isDone ? "done" : ""}" id="toggle-track-done" type="button" data-interactive>
          ${isDone ? "✓ อ่านจบสายนี้แล้ว" : "○ ทำเครื่องหมายว่าอ่านจบแล้ว"}
        </button>
      </div>
      ${groupsHtml}
      <div class="tip-callout"><strong>เคล็ดลับสายนี้:</strong> ${t.tip}</div>
    `;

    document.getElementById("toggle-track-done").addEventListener("click", () => {
      let actionLabel = "";
      if (state.readTracks.includes(trackId)) {
        state.readTracks = state.readTracks.filter((id) => id !== trackId);
        actionLabel = "ยกเลิกเครื่องหมายอ่านจบ";
      } else {
        state.readTracks.push(trackId);
        actionLabel = "อ่านจบสายงาน";
      }
      saveState();
      syncUserToDb(actionLabel, t.label, `${state.readTracks.length}/4`);
      updateHeroStats();
      renderTrack(trackId);
    });
  }

  trackTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      trackTabs.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderTrack(btn.dataset.track);
    });
  });

  renderTrack(currentTrack);

  /* ----------------------------------------------------------
     7. 4-Phase Roadmap
     ---------------------------------------------------------- */
  document.getElementById("roadmap-grid").innerHTML = window.AI_DATA.roadmap
    .map(
      (p) => `
      <div class="phase-card">
        <span class="phase-num">${p.num}</span>
        <h3 class="phase-title">${p.title}</h3>
        <p class="phase-time">${p.time}</p>
        <p class="phase-desc">${p.desc}</p>
      </div>
    `
    )
    .join("");

  /* ----------------------------------------------------------
     8. Searchable & Filterable Glossary
     ---------------------------------------------------------- */
  const glossarySearch = document.getElementById("glossary-search");
  const glossaryList = document.getElementById("glossary-list");
  const glossaryFilterBtns = document.querySelectorAll("#glossary-filters .chip");
  let activeGlossaryCat = "all";

  function renderGlossary() {
    const q = glossarySearch.value.trim().toLowerCase();
    const filtered = window.AI_DATA.glossary.filter((g) => {
      const catOk = activeGlossaryCat === "all" || g.cat === activeGlossaryCat;
      const qOk =
        !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (filtered.length === 0) {
      glossaryList.innerHTML = `<p style="color:var(--ink-muted)">ไม่พบคำศัพท์ที่ตรงกับคำค้นหา</p>`;
      return;
    }

    glossaryList.innerHTML = filtered
      .map((g) => {
        const mastered = state.masteredTerms.includes(g.term);
        return `
          <div class="term-card ${mastered ? "mastered" : ""}">
            <div class="term-top">
              <span class="term-word">${g.term}</span>
              <span class="term-tag">${CAT_LABELS[g.cat]}</span>
            </div>
            <p class="term-def">${g.def}</p>
            <div class="term-actions">
              <button class="master-btn ${mastered ? "active" : ""}" data-term="${g.term}" type="button" data-interactive>
                ${mastered ? "✓ จำได้แล้ว" : "ทำเครื่องหมายว่าจำได้"}
              </button>
            </div>
          </div>
        `;
      })
      .join("");

    glossaryList.querySelectorAll(".master-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const term = btn.dataset.term;
        let isAdded = false;
        if (state.masteredTerms.includes(term)) {
          state.masteredTerms = state.masteredTerms.filter((t) => t !== term);
        } else {
          state.masteredTerms.push(term);
          isAdded = true;
        }
        saveState();
        if (isAdded) {
          syncUserToDb("จำคำศัพท์ได้แล้ว", term, `${state.masteredTerms.length} คำ`);
        } else {
          syncUserToDb(null);
        }
        updateHeroStats();
        renderGlossary();
      });
    });
  }

  glossarySearch.addEventListener("input", renderGlossary);
  glossaryFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      glossaryFilterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeGlossaryCat = btn.dataset.filter;
      renderGlossary();
    });
  });
  renderGlossary();

  /* ----------------------------------------------------------
     9. Quiz Studio — Mode Switcher
     ---------------------------------------------------------- */
  const modeBtns = document.querySelectorAll(".mode-btn");
  const panels = {
    mcq: document.getElementById("quiz-panel-mcq"),
    match: document.getElementById("quiz-panel-match"),
    stats: document.getElementById("quiz-panel-stats"),
  };

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.mode;
      modeBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      Object.entries(panels).forEach(([k, el]) => {
        el.classList.toggle("active", k === mode);
      });
      if (mode === "stats") renderStatsPanel();
    });
  });

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ----------------------------------------------------------
     10. Multiple Choice Quiz Engine
     ---------------------------------------------------------- */
  let mcqSession = null;

  function renderMcqSetup() {
    panels.mcq.innerHTML = `
      <h3 style="font-family:var(--font-display);margin:0 0 0.5rem;">ทดสอบความรู้แบบปรนัย</h3>
      <p style="color:var(--ink-secondary);margin:0 0 1.4rem;">เลือกหมวดหมู่และจำนวนข้อที่ต้องการทดสอบ พร้อมเฉลยและคำอธิบายทันทีหลังตอบ</p>
      <div class="quiz-setup-row">
        <select id="mcq-cat" class="quiz-select" data-interactive>
          <option value="all">ทุกสายงานรวมกัน</option>
          <option value="foundations">พื้นฐาน AI & Agents</option>
          <option value="web">ทำเว็บ & AI Coding</option>
          <option value="video">ทำคลิป & วิดีโอ</option>
          <option value="games">เกม (Unreal/Roblox/Web) & มือถือ</option>
        </select>
        <select id="mcq-count" class="quiz-select" data-interactive>
          <option value="5">5 ข้อ</option>
          <option value="10" selected>10 ข้อ</option>
          <option value="20">20 ข้อ</option>
          <option value="36">จัดเต็ม 36 ข้อ (เมื่อเลือกทุกสาย)</option>
        </select>
        <button id="mcq-start" class="btn btn-primary btn-sm" type="button" data-interactive>เริ่มทำข้อสอบ →</button>
      </div>
    `;
    document.getElementById("mcq-start").addEventListener("click", () => {
      const cat = document.getElementById("mcq-cat").value;
      const count = parseInt(document.getElementById("mcq-count").value, 10);
      const pool = window.AI_DATA.quizQuestions.filter(
        (q) => cat === "all" || q.cat === cat
      );
      mcqSession = {
        cat,
        questions: shuffle(pool).slice(0, Math.min(count, pool.length)),
        idx: 0,
        score: 0,
        answered: false,
      };
      renderMcqQuestion();
    });
  }

  function renderMcqQuestion() {
    const s = mcqSession;
    const q = s.questions[s.idx];
    const pct = (s.idx / s.questions.length) * 100;
    const letters = ["A", "B", "C", "D"];

    panels.mcq.innerHTML = `
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="q-meta">
        <span>ข้อที่ ${s.idx + 1} / ${s.questions.length} · ${CAT_LABELS[q.cat]}</span>
        <span>คะแนนปัจจุบัน: ${s.score}</span>
      </div>
      <h3 class="q-text">${q.q}</h3>
      <div class="options-list">
        ${q.options
          .map(
            (opt, i) => `
            <button class="option-btn" data-idx="${i}" type="button" data-interactive>
              <span class="option-letter">${letters[i]}</span>
              <span>${opt}</span>
            </button>
          `
          )
          .join("")}
      </div>
      <div id="mcq-feedback"></div>
      <div class="quiz-footer-actions">
        <button id="mcq-quit" class="btn btn-outline btn-sm" type="button" data-interactive>กลับหน้าเลือกหมวด</button>
        <button id="mcq-next" class="btn btn-primary btn-sm" type="button" style="display:none" data-interactive>
          ${s.idx + 1 === s.questions.length ? "ดูสรุปผลคะแนน" : "ข้อถัดไป →"}
        </button>
      </div>
    `;

    document.getElementById("mcq-quit").addEventListener("click", renderMcqSetup);

    panels.mcq.querySelectorAll(".option-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (s.answered) return;
        s.answered = true;
        const picked = parseInt(btn.dataset.idx, 10);
        const isCorrect = picked === q.answer;

        state.quizStats.totalAnswered += 1;
        state.quizStats.byCat[q.cat].answered += 1;
        if (isCorrect) {
          s.score += 1;
          state.quizStats.totalCorrect += 1;
          state.quizStats.byCat[q.cat].correct += 1;
        }
        saveState();
        updateHeroStats();

        panels.mcq.querySelectorAll(".option-btn").forEach((b, i) => {
          b.disabled = true;
          if (i === q.answer) b.classList.add("correct");
          if (i === picked && !isCorrect) b.classList.add("wrong");
        });

        document.getElementById("mcq-feedback").innerHTML = `
          <div class="explanation-box ${isCorrect ? "" : "is-wrong"}">
            <strong>${isCorrect ? "ถูกต้อง!" : "ยังไม่ถูกครับ"}</strong> ${q.explain}
          </div>
        `;
        document.getElementById("mcq-next").style.display = "inline-flex";
      });
    });

    document.getElementById("mcq-next").addEventListener("click", () => {
      if (s.idx + 1 < s.questions.length) {
        s.idx += 1;
        s.answered = false;
        renderMcqQuestion();
      } else {
        finishMcq();
      }
    });
  }

  function finishMcq() {
    const s = mcqSession;
    const pct = Math.round((s.score / s.questions.length) * 100);
    state.quizStats.history.unshift({
      type: "ปรนัย",
      cat: CAT_LABELS[s.cat],
      score: `${s.score}/${s.questions.length}`,
      pct,
      date: new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" }),
    });
    state.quizStats.history = state.quizStats.history.slice(0, 12);
    saveState();
    syncUserToDb("ทำข้อสอบปรนัย", CAT_LABELS[s.cat], `${s.score}/${s.questions.length} (${pct}%)`);

    const msg =
      pct >= 80
        ? "ยอดเยี่ยมมาก! เข้าใจแก่นของสายนี้แน่นสุดๆ"
        : pct >= 50
        ? "พื้นฐานดีแล้ว ลองทบทวนคำศัพท์ที่ยังไม่แม่นอีกรอบครับ"
        : "ไม่เป็นไรครับ ลองกลับไปอ่านเนื้อหาแล้วมาแก้มือใหม่ได้เสมอ!";

    panels.mcq.innerHTML = `
      <div style="text-align:center;padding:1rem 0;">
        <p class="eyebrow">RESULT</p>
        <h3 style="font-family:var(--font-display);font-size:2.4rem;margin:0 0 0.4rem;">${s.score} / ${s.questions.length} (${pct}%)</h3>
        <p style="color:var(--ink-secondary);margin:0 0 1.8rem;">${msg}</p>
        <div style="display:flex;justify-content:center;gap:0.8rem;flex-wrap:wrap;">
          <button id="mcq-retry" class="btn btn-primary btn-sm" type="button" data-interactive>ทำรอบใหม่</button>
          <button id="mcq-to-stats" class="btn btn-outline btn-sm" type="button" data-interactive>ดูสถิติรวมทั้งหมด</button>
        </div>
      </div>
    `;
    document.getElementById("mcq-retry").addEventListener("click", renderMcqSetup);
    document.getElementById("mcq-to-stats").addEventListener("click", () => {
      document.querySelector('.mode-btn[data-mode="stats"]').click();
    });
  }

  renderMcqSetup();

  /* ----------------------------------------------------------
     11. Term Matching Game
     ---------------------------------------------------------- */
  let matchTimer = null;
  let matchState = null;

  function renderMatchSetup() {
    if (matchTimer) clearInterval(matchTimer);
    panels.match.innerHTML = `
      <h3 style="font-family:var(--font-display);margin:0 0 0.5rem;">เกมจับคู่คำศัพท์เฉพาะทาง</h3>
      <p style="color:var(--ink-secondary);margin:0 0 1.4rem;">คลิกคำศัพท์ทางซ้าย แล้วคลิกความหมายภาษาไทยที่ตรงกันทางขวาให้ครบทั้ง 6 คู่ให้เร็วที่สุด</p>
      <div class="quiz-setup-row">
        <select id="match-cat" class="quiz-select" data-interactive>
          <option value="foundations">พื้นฐาน AI & Agents</option>
          <option value="web">ทำเว็บ & AI Coding</option>
          <option value="video">ทำคลิป & วิดีโอ</option>
          <option value="games">เกม & แอปมือถือ</option>
        </select>
        <button id="match-start" class="btn btn-primary btn-sm" type="button" data-interactive>เริ่มจับคู่ →</button>
      </div>
    `;
    document.getElementById("match-start").addEventListener("click", () => {
      startMatch(document.getElementById("match-cat").value);
    });
  }

  function startMatch(cat) {
    const pairs = window.AI_DATA.matchSets[cat];
    matchState = {
      cat,
      terms: shuffle(pairs),
      defs: shuffle(pairs),
      selectedTerm: null,
      matched: new Set(),
      mistakes: 0,
      seconds: 0,
    };

    if (matchTimer) clearInterval(matchTimer);
    matchTimer = setInterval(() => {
      matchState.seconds += 1;
      const el = document.getElementById("match-time");
      if (el) el.textContent = `${matchState.seconds}s`;
    }, 1000);

    drawMatchBoard();
  }

  function drawMatchBoard() {
    const s = matchState;
    panels.match.innerHTML = `
      <div class="match-hud">
        <div class="hud-metrics">
          <span>หมวด: <strong>${CAT_LABELS[s.cat]}</strong></span>
          <span>เวลา: <strong id="match-time">${s.seconds}s</strong></span>
          <span>พลาด: <strong id="match-mistakes">${s.mistakes}</strong></span>
          <span>สำเร็จ: <strong>${s.matched.size}/${s.terms.length}</strong></span>
        </div>
        <button id="match-reset" class="btn btn-outline btn-sm" type="button" data-interactive>เปลี่ยนหมวด</button>
      </div>
      <div class="match-board">
        <div class="match-col">
          <div class="match-col-label">คำศัพท์ (TERM)</div>
          ${s.terms
            .map(
              (p) => `
              <button class="match-tile is-term ${s.matched.has(p.term) ? "matched" : ""} ${s.selectedTerm === p.term ? "selected" : ""}"
                data-term="${p.term}" type="button" data-interactive ${s.matched.has(p.term) ? "disabled" : ""}>
                ${p.term}
              </button>
            `
            )
            .join("")}
        </div>
        <div class="match-col">
          <div class="match-col-label">ความหมายภาษาไทย</div>
          ${s.defs
            .map(
              (p) => `
              <button class="match-tile ${s.matched.has(p.term) ? "matched" : ""}"
                data-def-term="${p.term}" type="button" data-interactive ${s.matched.has(p.term) ? "disabled" : ""}>
                ${p.def}
              </button>
            `
            )
            .join("")}
        </div>
      </div>
    `;

    document.getElementById("match-reset").addEventListener("click", renderMatchSetup);

    panels.match.querySelectorAll("[data-term]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.selectedTerm = btn.dataset.term;
        drawMatchBoard();
      });
    });

    panels.match.querySelectorAll("[data-def-term]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!s.selectedTerm) return;
        const target = btn.dataset.defTerm;
        if (target === s.selectedTerm) {
          s.matched.add(target);
          s.selectedTerm = null;
          if (s.matched.size === s.terms.length) {
            finishMatch();
          } else {
            drawMatchBoard();
          }
        } else {
          s.mistakes += 1;
          btn.classList.add("wrong-shake");
          const mEl = document.getElementById("match-mistakes");
          if (mEl) mEl.textContent = `${s.mistakes}`;
          setTimeout(() => btn.classList.remove("wrong-shake"), 320);
        }
      });
    });
  }

  function finishMatch() {
    clearInterval(matchTimer);
    const s = matchState;
    if (
      state.quizStats.bestMatchTime === null ||
      s.seconds < state.quizStats.bestMatchTime
    ) {
      state.quizStats.bestMatchTime = s.seconds;
    }
    state.quizStats.history.unshift({
      type: "จับคู่คำศัพท์",
      cat: CAT_LABELS[s.cat],
      score: `${s.seconds} วิ (พลาด ${s.mistakes})`,
      pct: Math.max(0, 100 - s.mistakes * 10),
      date: new Date().toLocaleDateString("th-TH", { day: "numeric", month: "short" }),
    });
    state.quizStats.history = state.quizStats.history.slice(0, 12);
    saveState();
    syncUserToDb("เล่นเกมจับคู่คำศัพท์", CAT_LABELS[s.cat], `${s.seconds}s (พลาด ${s.mistakes})`);

    panels.match.innerHTML = `
      <div style="text-align:center;padding:1.2rem 0;">
        <p class="eyebrow">COMPLETED</p>
        <h3 style="font-family:var(--font-display);font-size:2.2rem;margin:0 0 0.4rem;">จับคู่ครบใน ${s.seconds} วินาที!</h3>
        <p style="color:var(--ink-secondary);margin:0 0 1.8rem;">พลาดทั้งหมด ${s.mistakes} ครั้ง · เวลาดีที่สุดของคุณ: ${state.quizStats.bestMatchTime} วินาที</p>
        <div style="display:flex;justify-content:center;gap:0.8rem;flex-wrap:wrap;">
          <button id="match-again" class="btn btn-primary btn-sm" type="button" data-interactive>เล่นอีกครั้ง</button>
          <button id="match-to-stats" class="btn btn-outline btn-sm" type="button" data-interactive>ดูสถิติรวม</button>
        </div>
      </div>
    `;
    document.getElementById("match-again").addEventListener("click", renderMatchSetup);
    document.getElementById("match-to-stats").addEventListener("click", () => {
      document.querySelector('.mode-btn[data-mode="stats"]').click();
    });
  }

  renderMatchSetup();

  /* ----------------------------------------------------------
     12. Stats Dashboard Panel
     ---------------------------------------------------------- */
  function renderStatsPanel() {
    const st = state.quizStats;
    const acc =
      st.totalAnswered > 0
        ? Math.round((st.totalCorrect / st.totalAnswered) * 100)
        : 0;

    const barsHtml = Object.entries(st.byCat)
      .map(([cat, data]) => {
        const pct =
          data.answered > 0 ? Math.round((data.correct / data.answered) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-label">
              <span>${CAT_LABELS[cat]}</span>
              <span style="font-family:var(--font-mono);color:var(--ink-muted)">${data.correct}/${data.answered} (${pct}%)</span>
            </div>
            <div class="progress-track" style="margin:0"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");

    const historyHtml =
      st.history.length === 0
        ? `<p style="color:var(--ink-muted);margin:0;">ยังไม่มีประวัติการทำบททดสอบ ลองเริ่มจากแท็บ "แบบปรนัย" หรือ "เกมจับคู่คำศัพท์" ได้เลยครับ</p>`
        : st.history
            .map(
              (h) => `
              <div class="history-item">
                <span><strong>${h.type}</strong> · ${h.cat}</span>
                <span style="font-family:var(--font-mono);color:var(--ink-secondary)">${h.score} · ${h.date}</span>
              </div>
            `
            )
            .join("");

    panels.stats.innerHTML = `
      <div class="stats-grid">
        <div class="stats-box"><div class="val">${st.totalAnswered}</div><div class="lbl">ข้อปรนัยที่เคยตอบ</div></div>
        <div class="stats-box"><div class="val">${acc}%</div><div class="lbl">ความแม่นยำรวม</div></div>
        <div class="stats-box"><div class="val">${st.bestMatchTime !== null ? st.bestMatchTime + "s" : "—"}</div><div class="lbl">จับคู่คำศัพท์เร็วสุด</div></div>
        <div class="stats-box"><div class="val">${state.masteredTerms.length}</div><div class="lbl">คำศัพท์ที่จำได้แล้ว</div></div>
      </div>

      <h4 class="subgroup-title">ความแม่นยำแยกตามสายงาน</h4>
      <div class="mastery-bars">${barsHtml}</div>

      <h4 class="subgroup-title">ประวัติล่าสุด</h4>
      <div class="history-list">${historyHtml}</div>

      <div style="display:flex;justify-content:flex-end;">
        <button id="reset-all-stats" class="btn btn-outline btn-sm" type="button" data-interactive>ล้างสถิติทั้งหมด</button>
      </div>
    `;

    document.getElementById("reset-all-stats").addEventListener("click", () => {
      if (confirm("ต้องการล้างประวัติคะแนนและความคืบหน้าทั้งหมดในเครื่องหรือไม่?")) {
        state = structuredClone(defaultState);
        saveState();
        updateHeroStats();
        renderTrack(currentTrack);
        renderGlossary();
        renderStatsPanel();
      }
    });
  }

  // ----------------------------------------------------------
  // 13. Learner Profile Modal (Name + Email only, synced to Admin DB)
  // ----------------------------------------------------------
  const authModal = document.getElementById("auth-modal");
  const userBadgeBtn = document.getElementById("user-badge-btn");
  const userBadgeText = document.getElementById("user-badge-text");
  const authClose = document.getElementById("auth-close");
  const authForm = document.getElementById("auth-form");
  const authName = document.getElementById("auth-name");
  const authEmail = document.getElementById("auth-email");
  const authGuest = document.getElementById("auth-guest");
  const authLogout = document.getElementById("auth-logout");

  function refreshUserBadge() {
    if (sharedDb.currentUser && sharedDb.currentUser.email) {
      userBadgeBtn.classList.add("signed-in");
      userBadgeText.textContent = sharedDb.currentUser.name;
      authLogout.style.display = "inline-block";
    } else {
      userBadgeBtn.classList.remove("signed-in");
      userBadgeText.textContent = "ลงชื่อ (ชื่อ + เมล)";
      authLogout.style.display = "none";
    }
  }

  function openAuthModal() {
    if (sharedDb.currentUser) {
      authName.value = sharedDb.currentUser.name || "";
      authEmail.value = sharedDb.currentUser.email || "";
    }
    authModal.classList.add("open");
    authModal.setAttribute("aria-hidden", "false");
  }

  function closeAuthModal() {
    authModal.classList.remove("open");
    authModal.setAttribute("aria-hidden", "true");
  }

  userBadgeBtn.addEventListener("click", openAuthModal);
  authClose.addEventListener("click", closeAuthModal);
  authGuest.addEventListener("click", () => {
    sessionStorage.setItem("ai_manual_skipped_auth", "1");
    closeAuthModal();
  });
  authModal.addEventListener("click", (e) => {
    if (e.target === authModal) closeAuthModal();
  });

  authForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = authName.value.trim();
    const email = authEmail.value.trim().toLowerCase();
    if (!name || !email) return;

    const existing = sharedDb.users[email];
    sharedDb.currentUser = { name, email };

    if (existing) {
      // Restore this user's previously saved progress
      state.readTracks = Array.isArray(existing.readTracks) ? existing.readTracks : [];
      state.masteredTerms = Array.isArray(existing.masteredTerms) ? existing.masteredTerms : [];
      if (existing.quizStats) {
        state.quizStats = {
          ...structuredClone(defaultState.quizStats),
          ...existing.quizStats,
          byCat: {
            ...structuredClone(defaultState.quizStats.byCat),
            ...(existing.quizStats.byCat || {}),
          },
        };
      }
      existing.totalSessions = (existing.totalSessions || 1) + 1;
      saveState();
      syncUserToDb("เข้าสู่ระบบอีกครั้ง", email, "ซิงก์ข้อมูลเดิมแล้ว");
    } else {
      syncUserToDb("ลงชื่อเข้าเรียนครั้งแรก", email, "สมาชิกใหม่");
    }

    refreshUserBadge();
    updateHeroStats();
    renderTrack(currentTrack);
    renderGlossary();
    closeAuthModal();
  });

  authLogout.addEventListener("click", () => {
    sharedDb.currentUser = null;
    saveSharedDb(sharedDb);
    authName.value = "";
    authEmail.value = "";
    refreshUserBadge();
  });

  refreshUserBadge();
  if (!sharedDb.currentUser && !sessionStorage.getItem("ai_manual_skipped_auth")) {
    setTimeout(openAuthModal, 450);
  }

  // Initial sync
  updateHeroStats();
})();
