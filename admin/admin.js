// AI Field Manual — Admin Command Center Logic
// Reads shared localStorage database (`ai_field_manual_db_v1`) written by ../index.html

(() => {
  const SHARED_DB_KEY = "ai_field_manual_db_v1";
  const ADMIN_PIN = "7251";
  const UNLOCK_KEY = "txylearning_admin_unlocked";

  /* ----------------------------------------------------------
     0. Admin PIN Lock Screen
     ---------------------------------------------------------- */
  const pinOverlay = document.getElementById("pin-lock-overlay");
  const pinCard = document.getElementById("pin-card");
  const pinDots = document.querySelectorAll("#pin-dots .pin-dot");
  const pinError = document.getElementById("pin-error");
  let enteredPin = "";

  function updatePinDots() {
    pinDots.forEach((dot, i) => {
      dot.classList.toggle("filled", i < enteredPin.length);
    });
  }

  function unlockAdmin() {
    sessionStorage.setItem(UNLOCK_KEY, "1");
    pinOverlay.classList.add("unlocked");
    pinError.textContent = "";
    enteredPin = "";
    updatePinDots();
  }

  function lockAdmin() {
    sessionStorage.removeItem(UNLOCK_KEY);
    enteredPin = "";
    pinError.textContent = "";
    updatePinDots();
    pinOverlay.classList.remove("unlocked");
  }

  function handlePinInput(key) {
    if (pinOverlay.classList.contains("unlocked")) return;
    if (key === "clear") {
      enteredPin = "";
      pinError.textContent = "";
      updatePinDots();
      return;
    }
    if (key === "back") {
      enteredPin = enteredPin.slice(0, -1);
      pinError.textContent = "";
      updatePinDots();
      return;
    }
    if (/^\d$/.test(key) && enteredPin.length < 4) {
      enteredPin += key;
      pinError.textContent = "";
      updatePinDots();
      if (enteredPin.length === 4) {
        if (enteredPin === ADMIN_PIN) {
          setTimeout(unlockAdmin, 120);
        } else {
          pinError.textContent = "รหัสผ่านไม่ถูกต้อง ลองใหม่อีกครั้ง";
          pinCard.classList.remove("shake");
          void pinCard.offsetWidth;
          pinCard.classList.add("shake");
          setTimeout(() => {
            enteredPin = "";
            updatePinDots();
          }, 260);
        }
      }
    }
  }

  document.querySelectorAll(".pin-key").forEach((btn) => {
    btn.addEventListener("click", () => handlePinInput(btn.dataset.key));
  });

  window.addEventListener("keydown", (e) => {
    if (pinOverlay.classList.contains("unlocked")) return;
    if (/^\d$/.test(e.key)) handlePinInput(e.key);
    else if (e.key === "Backspace") handlePinInput("back");
    else if (e.key === "Escape") handlePinInput("clear");
  });

  document.getElementById("btn-lock-admin").addEventListener("click", lockAdmin);

  if (sessionStorage.getItem(UNLOCK_KEY) === "1") {
    pinOverlay.classList.add("unlocked");
  }
  const CAT_LABELS = {
    foundations: "พื้นฐาน AI",
    web: "ทำเว็บ",
    video: "ทำคลิป",
    games: "เกม & แอป",
  };
  const CAT_KEYS = ["foundations", "web", "video", "games"];

  function loadDb() {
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

  function saveDb(db) {
    localStorage.setItem(SHARED_DB_KEY, JSON.stringify(db));
  }

  /* ----------------------------------------------------------
     1. Custom Cursor & Ambient Constellation Canvas
     ---------------------------------------------------------- */
  const cursorDot = document.getElementById("cursor-dot");
  const cursorRing = document.getElementById("cursor-ring");
  const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2, active: false };
  const ring = { x: pointer.x, y: pointer.y };

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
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
    document.addEventListener("mouseover", (e) => {
      document.body.classList.toggle("cursor-hover", Boolean(e.target.closest("a, button, input, select, [data-interactive]")));
    });
    (function loopCursor() {
      ring.x += (pointer.x - ring.x) * 0.16;
      ring.y += (pointer.y - ring.y) * 0.16;
      cursorRing.style.left = `${ring.x}px`;
      cursorRing.style.top = `${ring.y}px`;
      requestAnimationFrame(loopCursor);
    })();
  }

  const canvas = document.getElementById("admin-canvas");
  const ctx = canvas.getContext("2d");
  let nodes = [];
  let cw = 0, ch = 0;

  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(60, Math.max(24, Math.floor((cw * ch) / 26000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * cw,
      y: Math.random() * ch,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: 1.2 + Math.random() * 1.4,
      gold: Math.random() < 0.35,
    }));
  }
  resizeBg();
  window.addEventListener("resize", resizeBg);

  (function drawBg() {
    ctx.clearRect(0, 0, cw, ch);
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > cw) p.vx *= -1;
      if (p.y < 0 || p.y > ch) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold ? "rgba(240,140,74,0.5)" : "rgba(244,242,236,0.22)";
      ctx.fill();

      for (let j = i + 1; j < nodes.length; j++) {
        const q = nodes[j];
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d < 130) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `rgba(244,242,236,${(1 - d / 130) * 0.08})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
      if (pointer.active) {
        const d = Math.hypot(p.x - pointer.x, p.y - pointer.y);
        if (d < 170) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.strokeStyle = `rgba(240,140,74,${(1 - d / 170) * 0.28})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(drawBg);
  })();

  /* ----------------------------------------------------------
     2. Navigation Switcher
     ---------------------------------------------------------- */
  const VIEW_TITLES = {
    overview: "ภาพรวมผู้เรียนทั้งหมด",
    learners: "จัดการรายชื่อผู้เรียน",
    leaderboard: "อันดับคะแนน (Leaderboard)",
    activity: "ประวัติกิจกรรมสด",
  };

  function switchView(view) {
    document.querySelectorAll(".side-link").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === view);
    });
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `view-${view}`);
    });
    document.getElementById("view-title").textContent = VIEW_TITLES[view] || "";
    renderAll();
  }

  document.querySelectorAll(".side-link").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  document.getElementById("jump-learners").addEventListener("click", () => switchView("learners"));

  /* ----------------------------------------------------------
     3. Helpers & Scoring
     ---------------------------------------------------------- */
  function getAccuracy(u) {
    const t = u.quizStats?.totalAnswered || 0;
    const c = u.quizStats?.totalCorrect || 0;
    return t > 0 ? Math.round((c / t) * 100) : 0;
  }

  function getPoints(u) {
    const tracks = (u.readTracks || []).length * 100;
    const terms = (u.masteredTerms || []).length * 10;
    const correct = (u.quizStats?.totalCorrect || 0) * 25;
    return tracks + terms + correct;
  }

  function scoreClass(pct) {
    if (pct >= 80) return "score-high";
    if (pct >= 50) return "score-mid";
    return "score-low";
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("th-TH", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "—";
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ----------------------------------------------------------
     4. Charts (Bar + Donut Canvas)
     ---------------------------------------------------------- */
  function drawBarChart(users) {
    const c = document.getElementById("bar-chart");
    const g = c.getContext("2d");
    const w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);

    const sums = { foundations: { a: 0, c: 0 }, web: { a: 0, c: 0 }, video: { a: 0, c: 0 }, games: { a: 0, c: 0 } };
    users.forEach((u) => {
      CAT_KEYS.forEach((k) => {
        const bc = u.quizStats?.byCat?.[k];
        if (bc) {
          sums[k].a += bc.answered || 0;
          sums[k].c += bc.correct || 0;
        }
      });
    });

    const padL = 44, padR = 24, padT = 28, padB = 42;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;

    // Horizontal grid lines
    g.strokeStyle = "rgba(255,255,255,0.08)";
    g.fillStyle = "#76746c";
    g.font = '11px "JetBrains Mono", monospace';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH / 4) * i;
      g.beginPath();
      g.moveTo(padL, y);
      g.lineTo(w - padR, y);
      g.stroke();
      g.fillText(`${100 - i * 25}%`, 4, y + 4);
    }

    const slotW = chartW / CAT_KEYS.length;
    const barW = Math.min(64, slotW * 0.5);

    CAT_KEYS.forEach((k, i) => {
      const pct = sums[k].a > 0 ? Math.round((sums[k].c / sums[k].a) * 100) : 0;
      const bh = Math.max(4, (pct / 100) * chartH);
      const x = padL + slotW * i + (slotW - barW) / 2;
      const y = padT + chartH - bh;

      const grad = g.createLinearGradient(0, y, 0, padT + chartH);
      grad.addColorStop(0, "#f08c4a");
      grad.addColorStop(1, "rgba(224,93,58,0.28)");

      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, barW, bh, [8, 8, 2, 2]);
      g.fill();

      g.fillStyle = "#f4f2ec";
      g.font = '600 12px "JetBrains Mono", monospace';
      g.textAlign = "center";
      g.fillText(`${pct}%`, x + barW / 2, y - 8);

      g.fillStyle = "#b5b2a8";
      g.font = '12px "IBM Plex Sans Thai", sans-serif';
      g.fillText(CAT_LABELS[k], x + barW / 2, h - 14);
    });
    g.textAlign = "left";
  }

  function drawDonutChart(totalCorrect, totalAnswered) {
    const c = document.getElementById("donut-chart");
    const g = c.getContext("2d");
    const cx = c.width / 2, cy = c.height / 2, r = 78;
    g.clearRect(0, 0, c.width, c.height);

    const wrong = Math.max(0, totalAnswered - totalCorrect);
    const pct = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    // Base ring
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.strokeStyle = "rgba(255,255,255,0.08)";
    g.lineWidth = 22;
    g.stroke();

    if (totalAnswered > 0) {
      const start = -Math.PI / 2;
      const correctEnd = start + (totalCorrect / totalAnswered) * Math.PI * 2;
      g.beginPath();
      g.arc(cx, cy, r, start, correctEnd);
      g.strokeStyle = "#3cd092";
      g.lineWidth = 22;
      g.lineCap = "round";
      g.stroke();

      if (wrong > 0) {
        g.beginPath();
        g.arc(cx, cy, r, correctEnd + 0.04, start + Math.PI * 2 - 0.04);
        g.strokeStyle = "#f26c62";
        g.lineWidth = 22;
        g.lineCap = "butt";
        g.stroke();
      }
    }

    g.fillStyle = "#f4f2ec";
    g.font = '600 32px "Fraunces", serif';
    g.textAlign = "center";
    g.fillText(`${pct}%`, cx, cy + 6);
    g.fillStyle = "#76746c";
    g.font = '11px "JetBrains Mono", monospace';
    g.fillText("ACCURACY", cx, cy + 26);

    document.getElementById("donut-legend").innerHTML = `
      <div class="legend-item"><span class="legend-dot" style="background:#3cd092"></span> ตอบถูก: <strong>${totalCorrect}</strong> ข้อ</div>
      <div class="legend-item"><span class="legend-dot" style="background:#f26c62"></span> ตอบผิด: <strong>${wrong}</strong> ข้อ</div>
      <div class="legend-item"><span class="legend-dot" style="background:#f08c4a"></span> รวมทั้งหมด: <strong>${totalAnswered}</strong> ข้อ</div>
    `;
  }

  /* ----------------------------------------------------------
     5. Render All Panels
     ---------------------------------------------------------- */
  function buildLearnersTable(list, limit) {
    if (list.length === 0) {
      return `<div class="empty-state">ยังไม่มีข้อมูลผู้เรียนในระบบ — ลองลงชื่อจากหน้าเว็บหลัก หรือกดปุ่ม <strong>"✨ เพิ่มข้อมูลตัวอย่าง"</strong> ด้านบนขวาได้เลยครับ</div>`;
    }
    const rows = (limit ? list.slice(0, limit) : list)
      .map((u) => {
        const acc = getAccuracy(u);
        const ans = u.quizStats?.totalAnswered || 0;
        const tracks = (u.readTracks || []).length;
        const terms = (u.masteredTerms || []).length;
        const best = u.quizStats?.bestMatchTime;
        const initial = (u.name || "?").trim().charAt(0).toUpperCase();
        return `
          <tr>
            <td>
              <div class="user-cell">
                <div class="avatar">${escapeHtml(initial)}</div>
                <div>
                  <div style="font-weight:600;">${escapeHtml(u.name)}</div>
                  <div class="user-email-sub">${escapeHtml(u.email)}</div>
                </div>
              </div>
            </td>
            <td><span style="font-family:var(--font-mono);">${tracks}/4</span></td>
            <td><span style="font-family:var(--font-mono);">${terms} คำ</span></td>
            <td><span class="score-pill ${scoreClass(acc)}">${acc}% (${ans} ข้อ)</span></td>
            <td><span style="font-family:var(--font-mono);color:var(--ink-2);">${best !== null && best !== undefined ? best + "s" : "—"}</span></td>
            <td style="font-size:0.82rem;color:var(--muted);">${fmtDate(u.lastActiveAt)}</td>
            <td style="text-align:right;">
              <button class="btn btn-glass btn-sm" data-open-user="${escapeHtml(u.email.toLowerCase())}" type="button" data-interactive>ดูข้อมูล</button>
            </td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ผู้เรียน</th>
              <th>สายที่อ่านจบ</th>
              <th>คำศัพท์</th>
              <th>ความแม่นยำ</th>
              <th>จับคู่เร็วสุด</th>
              <th>ใช้งานล่าสุด</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function wireUserButtons(container, usersMap) {
    container.querySelectorAll("[data-open-user]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const u = usersMap[btn.dataset.openUser];
        if (u) openDrawer(u);
      });
    });
  }

  function renderAll() {
    const db = loadDb();
    const users = Object.values(db.users);

    const totalAnswered = users.reduce((s, u) => s + (u.quizStats?.totalAnswered || 0), 0);
    const totalCorrect = users.reduce((s, u) => s + (u.quizStats?.totalCorrect || 0), 0);
    const totalTerms = users.reduce((s, u) => s + (u.masteredTerms || []).length, 0);
    const totalTracks = users.reduce((s, u) => s + (u.readTracks || []).length, 0);
    const avgAcc = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    document.getElementById("kpi-users").textContent = users.length;
    document.getElementById("kpi-users-foot").textContent = users.length > 0 ? `กำลังใช้งาน: ${db.currentUser?.name || "—"}` : "รอข้อมูลผู้เรียน";
    document.getElementById("kpi-answered").textContent = totalAnswered;
    document.getElementById("kpi-accuracy").textContent = `${avgAcc}%`;
    document.getElementById("kpi-terms").textContent = totalTerms;
    document.getElementById("kpi-tracks-foot").textContent = `อ่านจบรวม ${totalTracks} สายงาน`;

    drawBarChart(users);
    drawDonutChart(totalCorrect, totalAnswered);

    const recentSorted = [...users].sort((a, b) => (b.lastActiveAt || "").localeCompare(a.lastActiveAt || ""));
    const recentWrap = document.getElementById("overview-recent-table");
    recentWrap.innerHTML = buildLearnersTable(recentSorted, 5);
    wireUserButtons(recentWrap, db.users);

    // Full Learners Table with Search & Sort
    const q = (document.getElementById("learner-search").value || "").trim().toLowerCase();
    const sortBy = document.getElementById("learner-sort").value;
    let filtered = users.filter(
      (u) => !q || (u.name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q)
    );
    if (sortBy === "recent") filtered.sort((a, b) => (b.lastActiveAt || "").localeCompare(a.lastActiveAt || ""));
    if (sortBy === "accuracy") filtered.sort((a, b) => getAccuracy(b) - getAccuracy(a));
    if (sortBy === "answered") filtered.sort((a, b) => (b.quizStats?.totalAnswered || 0) - (a.quizStats?.totalAnswered || 0));
    if (sortBy === "terms") filtered.sort((a, b) => (b.masteredTerms || []).length - (a.masteredTerms || []).length);

    const fullWrap = document.getElementById("learners-table-wrap");
    fullWrap.innerHTML = buildLearnersTable(filtered);
    wireUserButtons(fullWrap, db.users);

    // Leaderboard
    const ranked = [...users].sort((a, b) => getPoints(b) - getPoints(a));
    const podium = document.getElementById("podium-grid");
    if (ranked.length === 0) {
      podium.innerHTML = "";
    } else {
      podium.innerHTML = ranked
        .slice(0, 3)
        .map(
          (u, idx) => `
          <div class="podium-card rank-${idx + 1}">
            <div class="rank-badge">#0${idx + 1} ${idx === 0 ? "CHAMPION" : idx === 1 ? "RUNNER-UP" : "THIRD"}</div>
            <h3 class="podium-name">${escapeHtml(u.name)}</h3>
            <div class="user-email-sub">${escapeHtml(u.email)}</div>
            <div class="podium-points">${getPoints(u).toLocaleString()}</div>
            <div style="font-size:0.8rem;color:var(--muted);">คะแนนรวม · แม่นยำ ${getAccuracy(u)}%</div>
          </div>
        `
        )
        .join("");
    }

    document.getElementById("leaderboard-table").innerHTML =
      ranked.length === 0
        ? `<div class="empty-state">ยังไม่มีข้อมูลอันดับคะแนน</div>`
        : `<div class="table-scroll"><table><thead><tr><th>อันดับ</th><th>ผู้เรียน</th><th>สายงาน</th><th>คำศัพท์</th><th>ความแม่นยำ</th><th>คะแนนรวม</th></tr></thead><tbody>${ranked
            .map(
              (u, i) => `<tr>
                <td style="font-family:var(--font-mono);color:var(--amber);">#${i + 1}</td>
                <td><strong>${escapeHtml(u.name)}</strong><div class="user-email-sub">${escapeHtml(u.email)}</div></td>
                <td>${(u.readTracks || []).length}/4</td>
                <td>${(u.masteredTerms || []).length}</td>
                <td><span class="score-pill ${scoreClass(getAccuracy(u))}">${getAccuracy(u)}%</span></td>
                <td style="font-family:var(--font-mono);font-weight:600;">${getPoints(u).toLocaleString()} pts</td>
              </tr>`
            )
            .join("")}</tbody></table></div>`;

    // Activity Log
    const logs = db.activityLog || [];
    document.getElementById("activity-count").textContent = `${logs.length} EVENTS`;
    document.getElementById("activity-list").innerHTML =
      logs.length === 0
        ? `<div class="empty-state">ยังไม่มีกิจกรรมที่ถูกบันทึก</div>`
        : logs
            .map(
              (l) => `
              <div class="activity-item">
                <div>
                  <strong>${escapeHtml(l.name)}</strong>
                  <span style="color:var(--muted);"> (${escapeHtml(l.email)})</span> —
                  <span>${escapeHtml(l.action)}</span>
                  ${l.detail ? `<span style="color:var(--amber);"> · ${escapeHtml(l.detail)}</span>` : ""}
                  ${l.score ? `<span class="badge-mono" style="margin-left:0.45rem;">${escapeHtml(l.score)}</span>` : ""}
                </div>
                <span class="activity-time">${fmtDate(l.timestamp)}</span>
              </div>
            `
            )
            .join("");
  }

  /* ----------------------------------------------------------
     6. Detail Drawer
     ---------------------------------------------------------- */
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  document.getElementById("drawer-close").addEventListener("click", () => {
    drawerBackdrop.classList.remove("open");
  });
  drawerBackdrop.addEventListener("click", (e) => {
    if (e.target === drawerBackdrop) drawerBackdrop.classList.remove("open");
  });

  function openDrawer(u) {
    document.getElementById("drawer-name").textContent = u.name;
    document.getElementById("drawer-email").textContent = u.email;

    const bars = CAT_KEYS.map((k) => {
      const bc = u.quizStats?.byCat?.[k] || { answered: 0, correct: 0 };
      const pct = bc.answered > 0 ? Math.round((bc.correct / bc.answered) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-row-head">
            <span>${CAT_LABELS[k]}</span>
            <span style="font-family:var(--font-mono);color:var(--muted);">${bc.correct}/${bc.answered} (${pct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");

    const tracks = (u.readTracks || []).map((t) => `<span class="badge-mono">${CAT_LABELS[t] || t}</span>`).join(" ");
    const hist = (u.quizStats?.history || [])
      .map(
        (h) => `
        <div class="activity-item" style="padding:0.7rem 0.9rem;">
          <span><strong>${escapeHtml(h.type)}</strong> · ${escapeHtml(h.cat)}</span>
          <span class="activity-time">${escapeHtml(h.score)} · ${escapeHtml(h.date)}</span>
        </div>
      `
      )
      .join("");

    document.getElementById("drawer-body").innerHTML = `
      <div class="drawer-mini-grid">
        <div class="mini-box"><div class="v">${getPoints(u)}</div><div class="k">คะแนนรวม (pts)</div></div>
        <div class="mini-box"><div class="v">${getAccuracy(u)}%</div><div class="k">ความแม่นยำ</div></div>
        <div class="mini-box"><div class="v">${(u.masteredTerms || []).length}</div><div class="k">คำศัพท์ที่จำได้</div></div>
        <div class="mini-box"><div class="v">${(u.readTracks || []).length}/4</div><div class="k">สายงานที่อ่านจบ</div></div>
      </div>

      <h4 style="margin:1.2rem 0 0.7rem;font-size:0.86rem;color:var(--amber);font-family:var(--font-mono);">ACCURACY BY TRACK</h4>
      ${bars}

      <h4 style="margin:1.3rem 0 0.6rem;font-size:0.86rem;color:var(--amber);font-family:var(--font-mono);">COMPLETED TRACKS</h4>
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:1.3rem;">${tracks || '<span style="color:var(--muted);font-size:0.86rem;">ยังไม่ได้ติ๊กอ่านจบสายใด</span>'}</div>

      <h4 style="margin:1.2rem 0 0.6rem;font-size:0.86rem;color:var(--amber);font-family:var(--font-mono);">RECENT QUIZZES</h4>
      <div class="activity-list">${hist || '<span style="color:var(--muted);font-size:0.86rem;">ยังไม่มีประวัติข้อสอบ</span>'}</div>
    `;
    drawerBackdrop.classList.add("open");
  }

  /* ----------------------------------------------------------
     7. Toolbar Actions (Demo Seed, CSV, JSON, Clear)
     ---------------------------------------------------------- */
  document.getElementById("learner-search").addEventListener("input", renderAll);
  document.getElementById("learner-sort").addEventListener("change", renderAll);

  document.getElementById("btn-seed").addEventListener("click", () => {
    const db = loadDb();
    const now = Date.now();
    const demoUsers = [
      {
        name: "ต้นกล้า",
        email: "tonkla.dev@gmail.com",
        readTracks: ["foundations", "web", "games"],
        masteredTerms: ["LLM", "RAG", "MCP", "Glassmorphism", "Bento Grid", "PCG", "NavMesh", "Luau LSP", "Lerp", "ControlNet", "LoRA", "DataStoreService"],
        quizStats: {
          totalAnswered: 28,
          totalCorrect: 25,
          byCat: {
            foundations: { answered: 8, correct: 7 },
            web: { answered: 8, correct: 8 },
            video: { answered: 4, correct: 3 },
            games: { answered: 8, correct: 7 },
          },
          bestMatchTime: 19,
          history: [
            { type: "ปรนัย", cat: "ทำเว็บ", score: "8/8 (100%)", pct: 100, date: "วันนี้" },
            { type: "จับคู่คำศัพท์", cat: "เกม & แอป", score: "19 วิ (พลาด 0)", pct: 100, date: "เมื่อวาน" },
          ],
        },
        offsetMin: 12,
      },
      {
        name: "มายด์",
        email: "mild.motion@gmail.com",
        readTracks: ["foundations", "video"],
        masteredTerms: ["T2V", "I2V", "ControlNet", "LoRA", "Hook (3 วิแรก)", "J-Cut / L-Cut", "Color Grading", "Remotion", "FFmpeg Pipeline"],
        quizStats: {
          totalAnswered: 20,
          totalCorrect: 16,
          byCat: {
            foundations: { answered: 6, correct: 5 },
            web: { answered: 4, correct: 3 },
            video: { answered: 8, correct: 7 },
            games: { answered: 2, correct: 1 },
          },
          bestMatchTime: 24,
          history: [
            { type: "ปรนัย", cat: "ทำคลิป", score: "7/8 (88%)", pct: 88, date: "วันนี้" },
          ],
        },
        offsetMin: 48,
      },
      {
        name: "พีท",
        email: "pete.roblox@gmail.com",
        readTracks: ["games"],
        masteredTerms: ["RemoteEvent / Function", "DataStoreService (Roblox)", "Behavior Trees (BT)", "EQS", "Raycasting", "LOD (Level of Detail)"],
        quizStats: {
          totalAnswered: 16,
          totalCorrect: 11,
          byCat: {
            foundations: { answered: 4, correct: 2 },
            web: { answered: 2, correct: 1 },
            video: { answered: 2, correct: 1 },
            games: { answered: 8, correct: 7 },
          },
          bestMatchTime: 31,
          history: [
            { type: "ปรนัย", cat: "เกม & แอป", score: "7/8 (88%)", pct: 88, date: "2 วันที่แล้ว" },
          ],
        },
        offsetMin: 185,
      },
      {
        name: "ฟ้าใส",
        email: "fahsai.ai@gmail.com",
        readTracks: ["foundations", "web", "video", "games"],
        masteredTerms: ["RAG", "MCP", "CoT", "Vibe Coding", "Generative UI", "Structured Outputs", "Bento Grid", "Custom Cursor", "Particle Canvas", "Blueprints (Unreal)", "Lumen & Nanite (Unreal)", "WebGL / WebGPU", "Offline-First (Mobile)", "Hot Reload", "System Prompt", "Hallucination"],
        quizStats: {
          totalAnswered: 36,
          totalCorrect: 33,
          byCat: {
            foundations: { answered: 8, correct: 8 },
            web: { answered: 9, correct: 9 },
            video: { answered: 8, correct: 7 },
            games: { answered: 11, correct: 9 },
          },
          bestMatchTime: 15,
          history: [
            { type: "ปรนัย", cat: "ทั้งหมด", score: "33/36 (92%)", pct: 92, date: "วันนี้" },
          ],
        },
        offsetMin: 4,
      },
    ];

    demoUsers.forEach((d) => {
      const ts = new Date(now - d.offsetMin * 60000).toISOString();
      db.users[d.email] = {
        name: d.name,
        email: d.email,
        joinedAt: ts,
        lastActiveAt: ts,
        totalSessions: 3,
        readTracks: d.readTracks,
        masteredTerms: d.masteredTerms,
        quizStats: d.quizStats,
      };
      db.activityLog.unshift({
        id: `${now}-${d.email}`,
        email: d.email,
        name: d.name,
        action: "ทำข้อสอบปรนัย (Demo)",
        detail: "ซิงก์ข้อมูลตัวอย่าง",
        score: `${d.quizStats.totalCorrect}/${d.quizStats.totalAnswered}`,
        timestamp: ts,
      });
    });

    db.activityLog = db.activityLog.slice(0, 120);
    saveDb(db);
    renderAll();
  });

  document.getElementById("btn-export-csv").addEventListener("click", () => {
    const users = Object.values(loadDb().users);
    const header = ["Name", "Email", "TracksRead", "MasteredTerms", "TotalAnswered", "TotalCorrect", "AccuracyPct", "BestMatchSec", "Points", "LastActive"];
    const rows = users.map((u) => [
      `"${(u.name || "").replace(/"/g, '""')}"`,
      u.email,
      (u.readTracks || []).length,
      (u.masteredTerms || []).length,
      u.quizStats?.totalAnswered || 0,
      u.quizStats?.totalCorrect || 0,
      getAccuracy(u),
      u.quizStats?.bestMatchTime ?? "",
      getPoints(u),
      u.lastActiveAt || "",
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ai-field-manual-learners.csv";
    a.click();
  });

  document.getElementById("btn-export-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(loadDb(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ai-field-manual-db-backup.json";
    a.click();
  });

  document.getElementById("input-import-json").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && typeof parsed.users === "object") {
          saveDb(parsed);
          renderAll();
          alert("นำเข้าข้อมูลสำเร็จ!");
        }
      } catch {
        alert("ไฟล์ JSON ไม่ถูกต้องครับ");
      }
    };
    reader.readAsText(file);
  });

  document.getElementById("btn-clear-db").addEventListener("click", () => {
    if (confirm("ต้องการล้างฐานข้อมูลผู้เรียนทั้งหมดในหน้าหลังบ้านหรือไม่?")) {
      saveDb({ currentUser: null, users: {}, activityLog: [] });
      renderAll();
    }
  });

  // Live sync across tabs when served on the same origin
  window.addEventListener("storage", (e) => {
    if (e.key === SHARED_DB_KEY) renderAll();
  });

  renderAll();
})();
