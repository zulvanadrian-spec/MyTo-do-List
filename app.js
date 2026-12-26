const STORAGE_KEY = "todo_pribadi_v1";

// Tanggal lokal (WIB / local time) tanpa toISOString()
function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatReadableDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const DEFAULT_SUBJECTS = [
  { id: "sub-pemweb", name: "Pemweb", category: "belajar", color: "#f97316" },
  { id: "sub-basdat", name: "Basdat", category: "belajar", color: "#38bdf8" },
  { id: "sub-olahraga", name: "Olahraga", category: "olahraga", color: "#4ade80" },
];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        theme: "dark",
        todos: {},
        subjects: [...DEFAULT_SUBJECTS],
        targets: { belajar: 2, olahraga: 1, tidur: 7 },
        logs: {},
        activeTimer: null,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme || "dark",
      todos: parsed.todos || {},
      subjects: Array.isArray(parsed.subjects) && parsed.subjects.length > 0
        ? parsed.subjects
        : [...DEFAULT_SUBJECTS],
      targets: parsed.targets || { belajar: 2, olahraga: 1, tidur: 7 },
      logs: parsed.logs || {},
      activeTimer: parsed.activeTimer || null,
    };
  } catch {
    return {
      theme: "dark",
      todos: {},
      subjects: [...DEFAULT_SUBJECTS],
      targets: { belajar: 2, olahraga: 1, tidur: 7 },
      logs: {},
      activeTimer: null,
    };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let selectedDate = getLocalDateStr();
let editingSubjectId = null;
let timerInterval = null;

// DOM Elements
const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const undoToast = document.getElementById("undo-toast");
const undoMessage = document.getElementById("undo-message");
const undoBtn = document.getElementById("undo-btn");
const todayLabel = document.getElementById("today-label");
const GREETINGS = {
  pagi: [
    "Pagi men, gas terus mumpung masih pagi",
    "Pagi Van, mulai dari satu tugas dulu",
    "Bangun juga lo, yuk fokus",
    "Kopi udah? Gas",
    "Pagi bro, hari baru nih",
    "Semangat pagi, pelan asal jalan",
    "Pagi Van, jangan scroll dulu",
  ],
  siang: [
    "Siang bro, udah makan belum?",
    "Siang Van, lanjut satu sesi lagi",
    "Panas ya? Tetep fokus",
    "Setengah hari lewat, cek tugas lo",
    "Jangan ngantuk dulu men",
  ],
  sore: [
    "Sore men, beresin sisa tugas",
    "Sore Van, waktunya gerak dikit",
    "Dikit lagi kelar, gas",
    "Sore bro, olahraga udah?",
    "Rapiin yang nanggung dulu",
  ],
  malam: [
    "Malam Van, hari ini udah ngapain aja?",
    "Malam bro, satu sesi santai lagi",
    "Udah malem, jangan begadang",
    "Kerja bagus hari ini, men",
    "Cek rencana besok, terus tidur",
  ],
};

function getBerandaGreeting(now = new Date()) {
  const h = now.getHours();
  let slot = "malam";
  if (h >= 4 && h <= 10) slot = "pagi";
  else if (h >= 11 && h <= 14) slot = "siang";
  else if (h >= 15 && h <= 17) slot = "sore";

  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - startOfYear) / 86400000);
  const list = GREETINGS[slot];
  return list[dayOfYear % list.length];
}

const headerTitle = document.getElementById("header-title");
const TAB_TITLES = {
  beranda: () => getBerandaGreeting(),
  tugas: () => "Rencana Saya",
  statistik: () => "Progres Saya",
  pengaturan: () => "Pengaturan",
};

function updateHeaderTitle(tab = "beranda") {
  if (headerTitle && TAB_TITLES[tab]) {
    headerTitle.textContent = TAB_TITLES[tab]();
  }
}
const heroTimerCard = document.getElementById("hero-timer-card");
const heroTimerEl = document.getElementById("hero-timer");
const streakBadge = document.getElementById("streak-badge");
const streakCountEl = document.getElementById("streak-count");
const confettiCanvas = document.getElementById("confetti-canvas");
const addSubjectBtn = document.getElementById("add-subject-btn");
const subjectSheetBackdrop = document.getElementById("subject-sheet-backdrop");
const sheetTitle = document.getElementById("sheet-title");
const subjectForm = document.getElementById("subject-form");
const subjectNameInput = document.getElementById("subject-name");
const subjectCategoryInput = document.getElementById("subject-category");
const subjectColorInput = document.getElementById("subject-color");
const cancelSubjectBtn = document.getElementById("cancel-subject-btn");
const subjectList = document.getElementById("subject-list");
const navBtns = document.querySelectorAll(".nav-btn");
const tabPanels = document.querySelectorAll(".tab-panel");
const statsHeroDate = document.getElementById("stats-hero-date");
const statsHeroNumber = document.getElementById("stats-hero-number");
const statsHeroCompare = document.getElementById("stats-hero-compare");
const statsHeroQuote = document.getElementById("stats-hero-quote");
const statsHeroSubjects = document.getElementById("stats-hero-subjects");
const shareStatsBtn = document.getElementById("share-stats-btn");
const heatmapTitle = document.getElementById("heatmap-title");
const heatmapYearSelect = document.getElementById("heatmap-year");
const heatmapScroll = document.getElementById("heatmap-scroll");
const heatmapMonths = document.getElementById("heatmap-months");
const heatmapGrid = document.getElementById("heatmap-grid");
const heatmapDetail = document.getElementById("heatmap-detail");
const subjectStatsFilters = document.querySelectorAll("#subject-stats-filters .chip-btn");
const statsDayNav = document.getElementById("stats-day-nav");
const statsDayPrev = document.getElementById("stats-day-prev");
const statsDayNext = document.getElementById("stats-day-next");
const statsDayToday = document.getElementById("stats-day-today");
const statsDayLabel = document.getElementById("stats-day-label");
const statsCatSummary = document.getElementById("stats-cat-summary");
const subjectStatsList = document.getElementById("subject-stats-list");
const focusOverlay = document.getElementById("focus-overlay");
const focusCategoryBadge = document.getElementById("focus-category-badge");
const focusSubjectName = document.getElementById("focus-subject-name");
const focusSessionTimer = document.getElementById("focus-session-timer");
const focusTotalToday = document.getElementById("focus-total-today");
const focusStopBtn = document.getElementById("focus-stop-btn");
const addTodoBtn = document.getElementById("add-todo-btn");
const todoSheetBackdrop = document.getElementById("todo-sheet-backdrop");
const todoSheetTitle = document.getElementById("todo-sheet-title");
const todoForm = document.getElementById("todo-form");
const todoInput = document.getElementById("todo-input");
const todoDateInput = document.getElementById("todo-date");
const cancelTodoBtn = document.getElementById("cancel-todo-btn");
const whenChips = document.querySelectorAll(".chip-btn[data-when]");
const todoList = document.getElementById("todo-list");
const todoSummary = document.getElementById("todo-summary");
const todoStats = document.getElementById("todo-stats");
const todoProgressFill = document.getElementById("todo-progress-fill");

let undoTimeout = null;
let undoCallback = null;

function showUndo(message, onUndo) {
  undoMessage.textContent = message;
  undoCallback = onUndo;
  undoToast.classList.remove("hidden");
  clearTimeout(undoTimeout);
  undoTimeout = setTimeout(() => {
    undoToast.classList.add("hidden");
    undoCallback = null;
  }, 5000);
}

undoBtn.addEventListener("click", () => {
  if (undoCallback) {
    undoCallback();
    undoCallback = null;
  }
  clearTimeout(undoTimeout);
  undoToast.classList.add("hidden");
});

const systemMedia = window.matchMedia("(prefers-color-scheme: dark)");

function applyTheme(mode) {
  const resolved = mode === "system" ? (systemMedia.matches ? "dark" : "light") : mode;
  document.documentElement.setAttribute("data-theme", resolved);
  const icons = {
    light: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`,
    dark: `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    system: `<svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
  };
  const labels = { light: "Mode Terang", dark: "Mode Gelap", system: "Ikuti Sistem" };
  themeIcon.innerHTML = icons[mode] || icons.dark;
  themeToggle.title = labels[mode] || "Mode Tema";
  state.theme = mode;
  saveState();
}

systemMedia.addEventListener("change", () => {
  if (state.theme === "system") applyTheme("system");
});

let editingTodo = null; // { id, dateKey }
let activeWhen = "today";

function getTomorrowStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getLocalDateStr(d);
}

function setWhenSelection(when, customDate) {
  activeWhen = when;
  whenChips.forEach((c) => c.classList.toggle("active", c.dataset.when === when));
  if (when === "today") {
    todoDateInput.classList.add("hidden");
    todoDateInput.value = getLocalDateStr();
  } else if (when === "tomorrow") {
    todoDateInput.classList.add("hidden");
    todoDateInput.value = getTomorrowStr();
  } else {
    todoDateInput.classList.remove("hidden");
    todoDateInput.value = customDate || getLocalDateStr();
  }
}

function openTodoSheet(todo = null, dateKey = getLocalDateStr()) {
  editingTodo = todo ? { id: todo.id, dateKey } : null;
  todoSheetTitle.textContent = todo ? "Edit Tugas" : "Tambah Tugas";
  todoInput.value = todo ? todo.text : "";

  const todayStr = getLocalDateStr();
  const tomorrowStr = getTomorrowStr();
  if (dateKey === todayStr) setWhenSelection("today");
  else if (dateKey === tomorrowStr) setWhenSelection("tomorrow");
  else setWhenSelection("custom", dateKey);

  todoSheetBackdrop.classList.remove("hidden");
  setTimeout(() => todoInput.focus(), 50);
}

function syncAllTodos() {
  saveState();
  renderTodos();
  renderTugasPage();
}

function renderTodos() {
  const todayKey = getLocalDateStr();
  const items = state.todos[todayKey] || [];
  const doneCount = items.filter((t) => t.done).length;

  if (items.length > 0) {
    todoSummary.classList.remove("hidden");
    todoStats.textContent = `${doneCount} dari ${items.length} selesai`;
    todoProgressFill.style.width = `${(doneCount / items.length) * 100}%`;
  } else {
    todoSummary.classList.add("hidden");
  }

  todoList.innerHTML = "";
  if (items.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = "Belum ada tugas. Tekan + Tambah Tugas.";
    todoList.appendChild(li);
    return;
  }

  // Yang belum selesai di atas, yang selesai pindah ke bawah
  const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));

  sorted.forEach((todo) => {
    const li = document.createElement("li");
    li.className = `todo-item ${todo.done ? "done" : ""}`;

    const left = document.createElement("div");
    left.className = "todo-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = todo.done;
    checkbox.addEventListener("change", () => {
      todo.done = checkbox.checked;
      if (todo.done) spawnSparkleBurst(checkbox);
      syncAllTodos();
    });

    const info = document.createElement("div");
    info.className = "todo-info";

    const span = document.createElement("span");
    span.className = "todo-text";
    span.textContent = todo.text;

    const dateLabel = document.createElement("span");
    dateLabel.className = "todo-date-label";
    dateLabel.textContent = "Hari ini";

    info.append(span, dateLabel);
    left.append(checkbox, info);

    const menuWrap = document.createElement("div");
    menuWrap.className = "subject-menu-wrap";

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "subject-menu-btn";
    menuBtn.setAttribute("aria-label", "Menu tugas");
    menuBtn.textContent = "⋮";

    const dropdown = document.createElement("div");
    dropdown.className = "subject-dropdown hidden";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      dropdown.classList.add("hidden");
      openTodoSheet(todo, todayKey);
    });

    const moveBtn = document.createElement("button");
    moveBtn.type = "button";
    moveBtn.textContent = "Pindah tanggal";
    moveBtn.addEventListener("click", () => {
      dropdown.classList.add("hidden");
      openTodoSheet(todo, todayKey);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", () => {
      dropdown.classList.add("hidden");
      const deletedTodo = todo;
      state.todos[todayKey] = state.todos[todayKey].filter((t) => t.id !== todo.id);
      syncAllTodos();
      showUndo("Tugas dihapus", () => {
        if (!state.todos[todayKey]) state.todos[todayKey] = [];
        state.todos[todayKey].push(deletedTodo);
        syncAllTodos();
      });
    });

    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll(".subject-dropdown").forEach((d) => {
        if (d !== dropdown) d.classList.add("hidden");
      });
      dropdown.classList.toggle("hidden");
    });

    dropdown.append(editBtn, moveBtn, delBtn);
    menuWrap.append(menuBtn, dropdown);

    li.append(left, menuWrap);
    todoList.appendChild(li);
  });
}

function formatHMS(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function getTodayLog() {
  const today = getLocalDateStr();
  if (!state.logs[today]) {
    state.logs[today] = { belajarSec: 0, olahragaSec: 0, bySubject: {}, sessions: [] };
  }
  return state.logs[today];
}

function getActiveElapsedSec() {
  if (!state.activeTimer) return 0;
  return Math.max(0, Math.floor((Date.now() - state.activeTimer.startTime) / 1000));
}

function updateTimerDisplays() {
  const todayLog = getTodayLog();
  const activeSec = getActiveElapsedSec();
  const totalTodaySec = (todayLog.belajarSec || 0) + (todayLog.olahragaSec || 0) + activeSec;
  heroTimerEl.textContent = formatHMS(totalTodaySec);

  if (state.activeTimer) {
    const sub = state.subjects.find((s) => s.id === state.activeTimer.subjectId);
    if (sub) {
      const subTodaySec = (todayLog.bySubject?.[sub.id] || 0) + activeSec;
      focusCategoryBadge.textContent = sub.category.toUpperCase();
      focusSubjectName.textContent = sub.name;
      focusSessionTimer.textContent = formatHMS(activeSec);
      focusTotalToday.textContent = `Total hari ini: ${formatHMS(subTodaySec)}`;
    }
  }
}

function computeStreak() {
  const today = new Date();
  let streak = 0;
  const todayStr = getLocalDateStr(today);
  const todayLog = state.logs[todayStr];
  const todayTotal = (todayLog?.belajarSec || 0) + (todayLog?.olahragaSec || 0);

  // Mulai cek dari hari ini jika sudah >= 60 detik, kalau belum mulai dari kemarin
  let offset = todayTotal >= 60 ? 0 : 1;
  while (true) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = getLocalDateStr(d);
    const log = state.logs[key];
    const total = (log?.belajarSec || 0) + (log?.olahragaSec || 0);
    if (total >= 60) {
      streak++;
      offset++;
    } else {
      break;
    }
  }
  return streak;
}

function renderStreak(animate = false) {
  const streak = computeStreak();
  if (streakCountEl) streakCountEl.textContent = `${streak} hari`;
  if (animate) {
    streakBadge.classList.remove("bump");
    void streakBadge.offsetWidth;
    streakBadge.classList.add("bump");
  }
}

function launchConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = confettiCanvas.getContext("2d");
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
  confettiCanvas.classList.remove("hidden");

  const styles = getComputedStyle(document.documentElement);
  const colors = [
    styles.getPropertyValue("--accent").trim(),
    styles.getPropertyValue("--belajar").trim(),
    styles.getPropertyValue("--olahraga").trim(),
    styles.getPropertyValue("--tidur").trim(),
  ];

  const pieces = Array.from({ length: 60 }, () => ({
    x: Math.random() * confettiCanvas.width,
    y: -20 - Math.random() * 100,
    w: 8,
    h: 6,
    vy: 3 + Math.random() * 4,
    vx: (Math.random() - 0.5) * 3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    });
    frame++;
    if (frame < 90) {
      requestAnimationFrame(draw);
    } else {
      confettiCanvas.classList.add("hidden");
    }
  }
  requestAnimationFrame(draw);
}

function renderSubjects() {
  const todayLog = getTodayLog();
  subjectList.innerHTML = "";

  state.subjects.forEach((sub) => {
    const li = document.createElement("li");
    li.className = "subject-item";

    const left = document.createElement("div");
    left.className = "subject-left";

    const dot = document.createElement("span");
    dot.className = "subject-dot";
    dot.style.backgroundColor = sub.color;

    const info = document.createElement("div");
    info.className = "subject-info";

    const name = document.createElement("div");
    name.className = "subject-name";
    name.textContent = sub.name;

    const subSec = todayLog.bySubject?.[sub.id] || 0;
    const meta = document.createElement("div");
    meta.className = "subject-meta";
    meta.textContent = `${sub.category === "belajar" ? "Belajar" : "Olahraga"} • ${formatHMS(subSec)}`;

    info.append(name, meta);
    left.append(dot, info);

    const actions = document.createElement("div");
    actions.className = "subject-actions";

    const menuWrap = document.createElement("div");
    menuWrap.className = "subject-menu-wrap";

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "subject-menu-btn";
    menuBtn.setAttribute("aria-label", "Menu subjek");
    menuBtn.textContent = "⋮";

    const dropdown = document.createElement("div");
    dropdown.className = "subject-dropdown hidden";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => {
      dropdown.classList.add("hidden");
      editingSubjectId = sub.id;
      sheetTitle.textContent = "Edit Subjek";
      subjectNameInput.value = sub.name;
      subjectCategoryInput.value = sub.category;
      subjectColorInput.value = sub.color;
      subjectSheetBackdrop.classList.remove("hidden");
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", () => {
      dropdown.classList.add("hidden");
      if (state.activeTimer?.subjectId === sub.id) return;
      const deletedSub = sub;
      state.subjects = state.subjects.filter((s) => s.id !== sub.id);
      saveState();
      renderSubjects();
      showUndo(`Subjek "${deletedSub.name}" dihapus`, () => {
        state.subjects.push(deletedSub);
        saveState();
        renderSubjects();
      });
    });

    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll(".subject-dropdown").forEach((d) => {
        if (d !== dropdown) d.classList.add("hidden");
      });
      dropdown.classList.toggle("hidden");
    });

    dropdown.append(editBtn, delBtn);
    menuWrap.append(menuBtn, dropdown);

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn-play";
    playBtn.title = "Mulai timer";
    playBtn.textContent = "▶";
    playBtn.addEventListener("click", () => startTimer(sub.id));

    actions.append(menuWrap, playBtn);
    li.append(left, actions);
    subjectList.appendChild(li);
  });
}

function spawnSparkleBurst(targetEl) {
  if (!targetEl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = targetEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dirs = [[-22, -22], [22, -20], [-24, 16], [24, 18], [0, -28]];
  dirs.forEach(([tx, ty]) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "burst-star");
    svg.style.left = `${cx - 7}px`;
    svg.style.top = `${cy - 7}px`;
    svg.style.setProperty("--tx", `${tx}px`);
    svg.style.setProperty("--ty", `${ty}px`);
    svg.innerHTML = `<path d="M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8z"/>`;
    document.body.appendChild(svg);
    setTimeout(() => svg.remove(), 480);
  });
}

function startTimer(subjectId) {
  if (state.activeTimer) return;
  spawnSparkleBurst(heroTimerCard);
  state.activeTimer = { subjectId, startTime: Date.now() };
  saveState();
  syncFocusMode();
}

function stopTimer() {
  if (!state.activeTimer) return;
  const prevStreak = computeStreak();
  const { subjectId, startTime } = state.activeTimer;
  const endTime = Date.now();
  const elapsedSec = Math.max(0, Math.floor((endTime - startTime) / 1000));
  const sub = state.subjects.find((s) => s.id === subjectId);

  if (sub && elapsedSec > 0) {
    const todayLog = getTodayLog();
    if (sub.category === "belajar") {
      todayLog.belajarSec = (todayLog.belajarSec || 0) + elapsedSec;
    } else {
      todayLog.olahragaSec = (todayLog.olahragaSec || 0) + elapsedSec;
    }
    if (!todayLog.bySubject) todayLog.bySubject = {};
    todayLog.bySubject[sub.id] = (todayLog.bySubject[sub.id] || 0) + elapsedSec;
    if (!todayLog.sessions) todayLog.sessions = [];
    todayLog.sessions.push({ subjectId: sub.id, startTime, endTime });
  }

  state.activeTimer = null;
  saveState();
  syncFocusMode();
  renderSubjects();
  const newStreak = computeStreak();
  renderStreak(newStreak > prevStreak);
  if (newStreak > prevStreak) {
    launchConfetti();
  }
}

function syncFocusMode() {
  if (state.activeTimer) {
    heroTimerCard.classList.add("is-running");
    focusOverlay.classList.remove("hidden");
    updateTimerDisplays();
    if (!timerInterval) {
      timerInterval = setInterval(updateTimerDisplays, 1000);
    }
  } else {
    heroTimerCard.classList.remove("is-running");
    focusOverlay.classList.add("hidden");
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    updateTimerDisplays();
  }
}

heroTimerCard.addEventListener("mousemove", (e) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = heroTimerCard.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  heroTimerCard.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
  heroTimerCard.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
});

heroTimerCard.addEventListener("mouseleave", () => {
  heroTimerCard.style.setProperty("--spot-x", "50%");
  heroTimerCard.style.setProperty("--spot-y", "0%");
});

function formatCameraDate(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `'${y.slice(2)} ${m} ${d}`;
}

// Init
todayLabel.textContent = formatCameraDate(selectedDate);
updateHeaderTitle("beranda");
setInterval(() => {
  const activeTab = document.querySelector(".nav-btn.active")?.dataset.tab || "beranda";
  if (activeTab === "beranda") updateHeaderTitle("beranda");
}, 60000);
todoDateInput.value = selectedDate;
applyTheme(state.theme);
renderStreak();
renderSubjects();
syncFocusMode();
renderTodos();

addSubjectBtn.addEventListener("click", () => {
  editingSubjectId = null;
  sheetTitle.textContent = "Tambah Subjek";
  subjectForm.reset();
  subjectColorInput.value = "#FF7A30";
  subjectSheetBackdrop.classList.remove("hidden");
});

cancelSubjectBtn.addEventListener("click", () => {
  subjectSheetBackdrop.classList.add("hidden");
  editingSubjectId = null;
});

subjectSheetBackdrop.addEventListener("click", (e) => {
  if (e.target === subjectSheetBackdrop) {
    subjectSheetBackdrop.classList.add("hidden");
    editingSubjectId = null;
  }
});

document.addEventListener("click", () => {
  document.querySelectorAll(".subject-dropdown").forEach((d) => d.classList.add("hidden"));
});

// Halaman Tugas
const tugasSubtabs = document.querySelectorAll(".tugas-subtabs .chip-btn");
const tugasPrevBtn = document.getElementById("tugas-prev-btn");
const tugasNextBtn = document.getElementById("tugas-next-btn");
const tugasNowBtn = document.getElementById("tugas-now-btn");
const tugasPeriodLabel = document.getElementById("tugas-period-label");
const tugasViewContent = document.getElementById("tugas-view-content");
const overdueSection = document.getElementById("overdue-section");
const overdueList = document.getElementById("overdue-list");

let tugasView = "hari"; // hari | minggu | bulan | tahun
let tugasRefDate = new Date();
let selectedCalDate = getLocalDateStr();

function createTodoRow(todo, dateKey, showDate = false) {
  const li = document.createElement("li");
  li.className = `todo-item ${todo.done ? "done" : ""}`;

  const left = document.createElement("div");
  left.className = "todo-left";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = todo.done;
  checkbox.addEventListener("change", () => {
    todo.done = checkbox.checked;
    saveState();
    renderTodos();
    renderTugasPage();

// Navigasi Bawah
  });

  const info = document.createElement("div");
  info.className = "todo-info";

  const span = document.createElement("span");
  span.className = "todo-text";
  span.textContent = todo.text;
  info.appendChild(span);

  if (showDate) {
    const dl = document.createElement("span");
    dl.className = "todo-date-label";
    dl.textContent = formatReadableDate(dateKey);
    info.appendChild(dl);
  }

  left.append(checkbox, info);

  const menuWrap = document.createElement("div");
  menuWrap.className = "subject-menu-wrap";

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "subject-menu-btn";
  menuBtn.textContent = "⋮";

  const dropdown = document.createElement("div");
  dropdown.className = "subject-dropdown hidden";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.textContent = "Edit / Pindah";
  editBtn.addEventListener("click", () => {
    dropdown.classList.add("hidden");
    openTodoSheet(todo, dateKey);
  });

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "danger";
  delBtn.textContent = "Hapus";
  delBtn.addEventListener("click", () => {
    dropdown.classList.add("hidden");
    const deletedTodo = todo;
    state.todos[dateKey] = (state.todos[dateKey] || []).filter((t) => t.id !== todo.id);
    saveState();
    renderTodos();
    renderTugasPage();

// Navigasi Bawah
    showUndo("Tugas dihapus", () => {
      if (!state.todos[dateKey]) state.todos[dateKey] = [];
      state.todos[dateKey].push(deletedTodo);
      saveState();
      renderTodos();
      renderTugasPage();

// Navigasi Bawah
    });
  });

  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    document.querySelectorAll(".subject-dropdown").forEach((d) => {
      if (d !== dropdown) d.classList.add("hidden");
    });
    dropdown.classList.toggle("hidden");
  });

  dropdown.append(editBtn, delBtn);
  menuWrap.append(menuBtn, dropdown);
  li.append(left, menuWrap);
  return li;
}

function renderOverdue() {
  const todayStr = getLocalDateStr();
  const overdue = [];
  Object.keys(state.todos).forEach((dateKey) => {
    if (dateKey < todayStr) {
      (state.todos[dateKey] || []).forEach((t) => {
        if (!t.done) overdue.push({ todo: t, dateKey });
      });
    }
  });

  overdueList.innerHTML = "";
  if (overdue.length === 0) {
    overdueSection.classList.add("hidden");
    return;
  }

  overdueSection.classList.remove("hidden");
  overdue.sort((a, b) => a.dateKey.localeCompare(b.dateKey)).forEach(({ todo, dateKey }) => {
    const li = document.createElement("li");
    li.className = "todo-item";

    const info = document.createElement("div");
    info.className = "todo-info";
    const span = document.createElement("span");
    span.className = "todo-text";
    span.textContent = todo.text;
    const dl = document.createElement("span");
    dl.className = "todo-date-label";
    dl.textContent = formatReadableDate(dateKey);
    info.append(span, dl);

    const moveBtn = document.createElement("button");
    moveBtn.type = "button";
    moveBtn.className = "btn-small";
    moveBtn.textContent = "Pindah ke hari ini";
    moveBtn.addEventListener("click", () => {
      state.todos[dateKey] = (state.todos[dateKey] || []).filter((t) => t.id !== todo.id);
      if (!state.todos[todayStr]) state.todos[todayStr] = [];
      state.todos[todayStr].push(todo);
      saveState();
      renderTodos();
      renderTugasPage();

// Navigasi Bawah
    });

    li.append(info, moveBtn);
    overdueList.appendChild(li);
  });
}

function renderTugasPage() {
  tugasViewContent.innerHTML = "";
  const y = tugasRefDate.getFullYear();
  const m = tugasRefDate.getMonth();
  const d = tugasRefDate.getDate();

  if (tugasView === "hari") {
    const key = getLocalDateStr(tugasRefDate);
    tugasPeriodLabel.textContent = formatReadableDate(key);
    const items = [...(state.todos[key] || [])].sort((a, b) => Number(a.done) - Number(b.done));
    if (items.length === 0) {
      tugasViewContent.innerHTML = `<p class="empty-state">Belum ada tugas pada tanggal ini.</p>`;
    } else {
      const ul = document.createElement("ul");
      ul.className = "todo-list";
      items.forEach((t) => ul.appendChild(createTodoRow(t, key)));
      tugasViewContent.appendChild(ul);
    }
  } else if (tugasView === "minggu") {
    const dayIdx = (tugasRefDate.getDay() + 6) % 7; // Senin = 0
    const monday = new Date(y, m, d - dayIdx);
    const sunday = new Date(y, m, d - dayIdx + 6);
    tugasPeriodLabel.textContent = `${monday.getDate()}/${monday.getMonth() + 1} - ${sunday.getDate()}/${sunday.getMonth() + 1}/${sunday.getFullYear()}`;

    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = getLocalDateStr(cur);
      const items = [...(state.todos[key] || [])].sort((a, b) => Number(a.done) - Number(b.done));
      const group = document.createElement("div");
      group.className = "week-group";
      const title = document.createElement("div");
      title.className = "week-day-title";
      title.textContent = formatReadableDate(key);
      group.appendChild(title);

      if (items.length === 0) {
        const p = document.createElement("p");
        p.className = "todo-date-label";
        p.textContent = "Tidak ada tugas";
        group.appendChild(p);
      } else {
        const ul = document.createElement("ul");
        ul.className = "todo-list";
        items.forEach((t) => ul.appendChild(createTodoRow(t, key)));
        group.appendChild(ul);
      }
      tugasViewContent.appendChild(group);
    }
  } else if (tugasView === "bulan") {
    const monthName = tugasRefDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    tugasPeriodLabel.textContent = monthName;
    const grid = document.createElement("div");
    grid.className = "cal-grid";
    ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].forEach((w) => {
      const el = document.createElement("div");
      el.className = "cal-weekday";
      el.textContent = w;
      grid.appendChild(el);
    });

    const firstDay = new Date(y, m, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const todayStr = getLocalDateStr();

    for (let i = 0; i < startOffset; i++) {
      grid.appendChild(document.createElement("div"));
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const key = getLocalDateStr(new Date(y, m, day));
      const dayTasks = state.todos[key] || [];
      const count = dayTasks.length;
      const allDone = count > 0 && dayTasks.every((t) => t.done);
      const hasOverdue = count > 0 && !allDone && key < todayStr;
      let stateClass = "";
      if (allDone) stateClass = "has-done";
      else if (hasOverdue) stateClass = "has-overdue";
      else if (count > 0) stateClass = "has-pending";

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `cal-cell ${stateClass} ${key === selectedCalDate ? "selected" : ""} ${key === todayStr ? "today" : ""}`;

      const numSpan = document.createElement("span");
      numSpan.className = "cal-day-num";
      numSpan.textContent = day;
      cell.appendChild(numSpan);

      if (count > 0) {
        const mob = document.createElement("span");
        mob.className = "cal-mobile-badge";
        mob.textContent = allDone ? "✓" : `• ${count}`;
        cell.appendChild(mob);

        const desk = document.createElement("div");
        desk.className = "cal-desktop-tasks";
        dayTasks.slice(0, 2).forEach((t) => {
          const pill = document.createElement("div");
          pill.className = "cal-task-pill";
          pill.textContent = t.text;
          desk.appendChild(pill);
        });
        if (count > 2) {
          const more = document.createElement("div");
          more.className = "cal-task-more";
          more.textContent = `+${count - 2} lagi`;
          desk.appendChild(more);
        }
        cell.appendChild(desk);
      }

      cell.addEventListener("click", () => {
        selectedCalDate = key;
        renderTugasPage();
      });
      grid.appendChild(cell);
    }
    tugasViewContent.appendChild(grid);

    const legend = document.createElement("div");
    legend.className = "cal-legend";
    legend.innerHTML = `
      <span class="cal-legend-item"><span class="cal-legend-dot" style="background:var(--accent)"></span>Belum selesai</span>
      <span class="cal-legend-item"><span class="cal-legend-dot" style="background:var(--olahraga)"></span>Semua selesai</span>
      <span class="cal-legend-item"><span class="cal-legend-dot" style="background:var(--danger)"></span>Terlewat</span>
    `;
    tugasViewContent.appendChild(legend);

    const selItems = [...(state.todos[selectedCalDate] || [])].sort((a, b) => Number(a.done) - Number(b.done));
    const selTitle = document.createElement("div");
    selTitle.className = "week-day-title";
    selTitle.textContent = formatReadableDate(selectedCalDate);
    tugasViewContent.appendChild(selTitle);

    if (selItems.length === 0) {
      tugasViewContent.innerHTML += `<p class="todo-date-label">Tidak ada tugas pada tanggal ini.</p>`;
    } else {
      const ul = document.createElement("ul");
      ul.className = "todo-list";
      selItems.forEach((t) => ul.appendChild(createTodoRow(t, selectedCalDate)));
      tugasViewContent.appendChild(ul);
    }
  } else if (tugasView === "tahun") {
    tugasPeriodLabel.textContent = String(y);
    const grid = document.createElement("div");
    grid.className = "year-grid";
    for (let mo = 0; mo < 12; mo++) {
      const prefix = `${y}-${String(mo + 1).padStart(2, "0")}-`;
      let total = 0;
      let done = 0;
      Object.keys(state.todos).forEach((k) => {
        if (k.startsWith(prefix)) {
          const arr = state.todos[k] || [];
          total += arr.length;
          done += arr.filter((t) => t.done).length;
        }
      });
      const card = document.createElement("button");
      card.type = "button";
      card.className = "month-card";
      const mLabel = new Date(y, mo, 1).toLocaleDateString("id-ID", { month: "short" });
      card.innerHTML = `<strong>${mLabel}</strong><span>${done}/${total}</span>`;
      card.addEventListener("click", () => {
        tugasRefDate = new Date(y, mo, 1);
        tugasView = "bulan";
        tugasSubtabs.forEach((b) => b.classList.toggle("active", b.dataset.view === "bulan"));
        renderTugasPage();

// Navigasi Bawah
      });
      grid.appendChild(card);
    }
    tugasViewContent.appendChild(grid);
  }

  renderOverdue();
}

tugasSubtabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    tugasView = btn.dataset.view;
    tugasSubtabs.forEach((b) => b.classList.toggle("active", b === btn));
    renderTugasPage();

// Navigasi Bawah
  });
});

tugasPrevBtn.addEventListener("click", () => {
  if (tugasView === "hari") tugasRefDate.setDate(tugasRefDate.getDate() - 1);
  else if (tugasView === "minggu") tugasRefDate.setDate(tugasRefDate.getDate() - 7);
  else if (tugasView === "bulan") tugasRefDate.setMonth(tugasRefDate.getMonth() - 1);
  else tugasRefDate.setFullYear(tugasRefDate.getFullYear() - 1);
  renderTugasPage();

// Navigasi Bawah
});

tugasNextBtn.addEventListener("click", () => {
  if (tugasView === "hari") tugasRefDate.setDate(tugasRefDate.getDate() + 1);
  else if (tugasView === "minggu") tugasRefDate.setDate(tugasRefDate.getDate() + 7);
  else if (tugasView === "bulan") tugasRefDate.setMonth(tugasRefDate.getMonth() + 1);
  else tugasRefDate.setFullYear(tugasRefDate.getFullYear() + 1);
  renderTugasPage();

// Navigasi Bawah
});

tugasNowBtn.addEventListener("click", () => {
  tugasRefDate = new Date();
  selectedCalDate = getLocalDateStr();
  renderTugasPage();

// Navigasi Bawah
});

renderTugasPage();

// Navigasi Bawah
navBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    navBtns.forEach((b) => b.classList.toggle("active", b === btn));
    tabPanels.forEach((p) => p.classList.toggle("hidden", p.id !== `tab-${target}`));
    updateHeaderTitle(target);
    if (target === "statistik") {
      renderStatsHero(true);
      renderHeatmap();
      renderSubjectStats();
      requestAnimationFrame(() => {
        heatmapScroll.scrollLeft = heatmapScroll.scrollWidth;
      });
    }
  });
});

// Statistik: Heatmap & Persentase per Subjek
let statsRange = "today";
let selectedStatsDate = getLocalDateStr();

function formatShortDayDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

function updateHeatmapDetail() {
  const log = state.logs[selectedStatsDate];
  const sec = (log?.belajarSec || 0) + (log?.olahragaSec || 0);
  if (sec === 0) {
    heatmapDetail.textContent = `${formatShortDayDate(selectedStatsDate)} — Belum ada aktivitas`;
    return;
  }
  const bySub = log?.bySubject || {};
  const parts = Object.entries(bySub)
    .filter(([, s]) => s > 0)
    .map(([id, s]) => {
      const sub = state.subjects.find((x) => x.id === id);
      return `${sub ? sub.name : "Subjek dihapus"}: ${formatShortDuration(s)}`;
    });
  heatmapDetail.textContent = `${formatShortDayDate(selectedStatsDate)} — ${formatShortDuration(sec)}${parts.length ? ` (${parts.join(", ")})` : ""}`;
}

function getStudyAppreciation(sec, isToday) {
  if (sec <= 0) {
    return isToday
      ? "Belum ada sesi belajar hari ini. Mulailah dengan satu sesi singkat."
      : "Belum ada sesi belajar pada tanggal ini.";
  }
  const min = sec / 60;
  if (min < 30) return "Awal yang baik. Lanjutkan untuk membangun ritme.";
  if (min <= 120) return "Kerja yang konsisten. Pertahankan fokus Anda.";
  return "Pencapaian yang sangat baik. Jangan lupa beristirahat.";
}

function renderStatsHero(animateCount = false) {
  const todayStr = getLocalDateStr();
  const isToday = selectedStatsDate === todayStr;
  const log = state.logs[selectedStatsDate];
  const sec = (log?.belajarSec || 0) + (log?.olahragaSec || 0);

  const [y, m, d] = selectedStatsDate.split("-").map(Number);
  const prevKey = getLocalDateStr(new Date(y, m - 1, d - 1));
  const prevLog = state.logs[prevKey];
  const prevSec = (prevLog?.belajarSec || 0) + (prevLog?.olahragaSec || 0);
  const diff = sec - prevSec;

  statsHeroDate.textContent = isToday
    ? "Waktu Belajar Anda Hari Ini"
    : `Waktu Belajar Anda, ${formatShortDayDate(selectedStatsDate)}`;
  statsHeroQuote.textContent = getStudyAppreciation(sec, isToday);

  if (diff > 0) statsHeroCompare.textContent = `+${formatShortDuration(diff)} dari kemarin`;
  else if (diff < 0) statsHeroCompare.textContent = `${formatShortDuration(Math.abs(diff))} lebih sedikit dari kemarin`;
  else statsHeroCompare.textContent = "Sama seperti kemarin";

  const bySub = log?.bySubject || {};
  const subParts = Object.entries(bySub)
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id, s]) => {
      const sub = state.subjects.find((x) => x.id === id);
      return `<span>${sub ? sub.name : "Subjek dihapus"}: ${formatShortDuration(s)}</span>`;
    });
  statsHeroSubjects.innerHTML = subParts.join("");

  if (!animateCount || sec === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    statsHeroNumber.textContent = formatShortDuration(sec);
    return;
  }

  const start = performance.now();
  const duration = 300;
  function step(now) {
    const p = Math.min(1, (now - start) / duration);
    statsHeroNumber.textContent = formatShortDuration(Math.floor(sec * p));
    if (p < 1) requestAnimationFrame(step);
    else statsHeroNumber.textContent = formatShortDuration(sec);
  }
  requestAnimationFrame(step);
}

function awanPelangi(ctx, x, y, u) {
  const pola = [
    "......XXXX......",
    "....XXXXXXXX....",
    "..XXXXXXXXXXXX..",
    ".XXXXXXXXXXXXXXX",
    "XXXXXXXXXXXXXXXX",
    ".XXXXXXXXXXXXXX."
  ];
  const warna = ["#D64545", "#F28C38", "#F6D65B", "#5BB56A", "#2F5DA8", "#8A63C9"];

  // pelangi (digambar dulu, di belakang awan)
  for (let gy = -11; gy < 0; gy++) {
    for (let gx = -11; gx < 11; gx++) {
      const i = Math.floor(11 - Math.hypot(gx + 0.5, gy + 0.5));
      if (i >= 0 && i < 6) {
        ctx.fillStyle = warna[i];
        ctx.fillRect(x + (8 + gx) * u, y + (5 + gy) * u, u, u);
      }
    }
  }

  // awan: garis tepi dulu, baru isi putih
  [["#23263A", 5], ["#FFFFFF", 0]].forEach(([w, tebal]) => {
    ctx.fillStyle = w;
    pola.forEach((baris, r) => [...baris].forEach((c, k) => {
      if (c === "X") ctx.fillRect(x + k * u - tebal, y + r * u - tebal, u + tebal * 2, u + tebal * 2);
    }));
  });
}

shareStatsBtn.addEventListener("click", async () => {
  try {
    await document.fonts.load('700 80px "Pixelify Sans"');
    await document.fonts.load('400 36px "DM Sans"');
  } catch {}

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");

  const bg = "#F3EBD8";
  const surface = "#FFFDF5";
  const line = "#23263A";
  const accent = "#2F5DA8";
  const red = "#D64545";
  const yellow = "#F6D65B";
  const pink = "#F4B6C2";
  const muted = "#5E6075";

  // Latar krem + checkerboard tipis
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.fillStyle = "rgba(35, 38, 58, 0.04)";
  for (let y = 0; y < 1920; y += 48) {
    for (let x = (y / 48) % 2 === 0 ? 0 : 48; x < 1080; x += 96) {
      ctx.fillRect(x, y, 48, 48);
    }
  }

  // Awan + pelangi pixel
  awanPelangi(ctx, 80, 130, 16);

  // Jendela Win98 utama
  const wx = 80, wy = 240, ww = 920, wh = 1480;
  ctx.fillStyle = line;
  ctx.fillRect(wx + 14, wy + 14, ww, wh);
  ctx.fillStyle = surface;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeStyle = line;
  ctx.lineWidth = 6;
  ctx.strokeRect(wx, wy, ww, wh);

  // Title bar biru
  ctx.fillStyle = accent;
  ctx.fillRect(wx, wy, ww, 84);
  ctx.strokeRect(wx, wy, ww, 84);
  ctx.fillStyle = surface;
  ctx.font = '700 34px "Pixelify Sans", monospace';
  ctx.textAlign = "left";
  ctx.fillText("fokus_report.exe", wx + 28, wy + 54);

  const log = state.logs[selectedStatsDate];
  const sec = (log?.belajarSec || 0) + (log?.olahragaSec || 0);
  const isToday = selectedStatsDate === getLocalDateStr();
  const labelText = isToday
    ? "Waktu Belajar Anda Hari Ini"
    : `Waktu Belajar Anda, ${formatShortDayDate(selectedStatsDate)}`;

  ctx.textAlign = "center";
  ctx.fillStyle = red;
  ctx.font = '700 40px "Pixelify Sans", monospace';
  ctx.fillText(formatCameraDate(selectedStatsDate), 540, 410);

  ctx.fillStyle = muted;
  ctx.font = '400 34px "DM Sans", sans-serif';
  ctx.fillText(labelText, 540, 470);

  ctx.fillStyle = line;
  ctx.font = '700 132px "Pixelify Sans", monospace';
  ctx.fillText(formatShortDuration(sec), 540, 620);

  const entries = Object.entries(log?.bySubject || {})
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1]);

  if (sec > 0 && entries.length > 0) {
    const top = entries.slice(0, 6).map(([id, s]) => {
      const sub = state.subjects.find((x) => x.id === id);
      return { name: sub ? sub.name : "Subjek dihapus", color: sub ? sub.color : muted, sec: s };
    });
    if (entries.length > 6) {
      top.push({ name: "Lainnya", color: muted, sec: entries.slice(6).reduce((a, [, s]) => a + s, 0) });
    }
    const totalSubSec = top.reduce((a, x) => a + x.sec, 0);
    let angle = -Math.PI / 2;
    const cx = 540, cy = 890, radius = 175;
    top.forEach((item) => {
      const slice = (item.sec / totalSubSec) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.strokeStyle = line;
      ctx.lineWidth = 4;
      ctx.stroke();
      angle += slice;
    });

    let yPos = 1150;
    ctx.font = '500 32px "DM Sans", sans-serif';
    top.forEach((item) => {
      const pct = Math.round((item.sec / totalSubSec) * 100);
      ctx.fillStyle = item.color;
      ctx.fillRect(160, yPos - 24, 24, 24);
      ctx.strokeRect(160, yPos - 24, 24, 24);
      ctx.fillStyle = line;
      ctx.textAlign = "left";
      ctx.fillText(item.name, 204, yPos);
      ctx.textAlign = "right";
      ctx.fillText(`${formatShortDuration(item.sec)}  ${pct}%`, 920, yPos);
      yPos += 58;
    });
  } else {
    // Kaset pixel + teks kosong
    ctx.fillStyle = pink;
    ctx.fillRect(390, 820, 300, 180);
    ctx.strokeRect(390, 820, 300, 180);
    ctx.fillStyle = surface;
    ctx.fillRect(430, 855, 220, 75);
    ctx.strokeRect(430, 855, 220, 75);
    ctx.fillStyle = yellow;
    ctx.beginPath();
    ctx.arc(490, 892, 22, 0, Math.PI * 2);
    ctx.arc(590, 892, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = muted;
    ctx.font = '700 36px "Pixelify Sans", monospace';
    ctx.fillText("belum ada sesi, gas dulu", 540, 1080);
  }

  // Stiker streak di bawah
  ctx.fillStyle = yellow;
  ctx.fillRect(340, 1580, 400, 76);
  ctx.strokeRect(340, 1580, 400, 76);
  ctx.fillStyle = line;
  ctx.textAlign = "center";
  ctx.font = '700 36px "Pixelify Sans", monospace';
  ctx.fillText(`STREAK: ${computeStreak()} HARI`, 540, 1630);

  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], `fokus-${selectedStatsDate}.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Progres Fokus" });
        return;
      } catch {}
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fokus-${selectedStatsDate}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
});

function formatShortDuration(sec) {
  return formatHMS(sec);
}

function getHeatmapLevel(sec) {
  if (sec <= 0) return 0;
  const min = sec / 60;
  if (min < 30) return 1;
  if (min <= 60) return 2;
  if (min <= 120) return 3;
  return 4;
}

function populateHeatmapYears() {
  const currentYear = new Date().getFullYear();
  const years = new Set([currentYear]);
  Object.keys(state.logs).forEach((k) => years.add(Number(k.slice(0, 4))));
  const sorted = [...years].sort((a, b) => b - a);
  const prevVal = heatmapYearSelect.value || String(currentYear);
  heatmapYearSelect.innerHTML = "";
  sorted.forEach((y) => {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    heatmapYearSelect.appendChild(opt);
  });
  heatmapYearSelect.value = sorted.includes(Number(prevVal)) ? prevVal : String(currentYear);
}

function renderHeatmap() {
  populateHeatmapYears();
  const year = Number(heatmapYearSelect.value);
  const jan1 = new Date(year, 0, 1);
  const startOffset = (jan1.getDay() + 6) % 7; // Senin = 0
  const startDate = new Date(year, 0, 1 - startOffset);
  const dec31 = new Date(year, 11, 31);

  heatmapGrid.innerHTML = "";
  heatmapMonths.innerHTML = "";
  let lastMonth = -1;
  let cur = new Date(startDate);
  let weekIdx = 0;

  while (cur <= dec31 || cur.getDay() !== 1) {
    if (cur.getDay() === 1) {
      const mLabel = document.createElement("span");
      const m = cur.getMonth();
      if (cur.getFullYear() === year && m !== lastMonth) {
        mLabel.textContent = cur.toLocaleDateString("id-ID", { month: "short" });
        lastMonth = m;
      }
      heatmapMonths.appendChild(mLabel);
      weekIdx++;
    }

    const key = getLocalDateStr(cur);
    const cellYear = cur.getFullYear();
    const log = state.logs[key];
    const sec = cellYear === year ? (log?.belajarSec || 0) + (log?.olahragaSec || 0) : 0;

    const todayStr = getLocalDateStr();
    const isFuture = key > todayStr;
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = `hm-cell lv-${getHeatmapLevel(sec)}${key === selectedStatsDate ? " selected" : ""}`;
    cell.style.opacity = cellYear === year && !isFuture ? "1" : "0.2";
    if (isFuture || cellYear !== year) cell.disabled = true;

    cell.addEventListener("click", () => {
      if (isFuture || cellYear !== year) return;
      selectedStatsDate = key;
      renderHeatmap();
      renderSubjectStats();
    });
    heatmapGrid.appendChild(cell);

    cur.setDate(cur.getDate() + 1);
    if (cur > dec31 && cur.getDay() === 1) break;
  }

  const selLog = state.logs[selectedStatsDate];
  const selSec = (selLog?.belajarSec || 0) + (selLog?.olahragaSec || 0);
  heatmapTitle.textContent = `${formatShortDayDate(selectedStatsDate)}: ${formatShortDuration(selSec)}`;
  updateHeatmapDetail();
  renderStatsHero(false);
}

function getDateKeysForRange(range) {
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  if (range === "today") return [selectedStatsDate];
  if (range === "week") {
    const dayIdx = (now.getDay() + 6) % 7;
    const keys = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIdx + i);
      keys.push(getLocalDateStr(d));
    }
    return keys;
  }
  const prefix = range === "month"
    ? todayStr.slice(0, 7)
    : todayStr.slice(0, 4);
  return Object.keys(state.logs).filter((k) => k.startsWith(prefix));
}

function renderSubjectStats() {
  statsDayNav.classList.toggle("hidden", statsRange !== "today");
  statsDayLabel.textContent = formatShortDayDate(selectedStatsDate);
  statsDayNext.disabled = selectedStatsDate >= getLocalDateStr();

  const keys = getDateKeysForRange(statsRange);
  let belajarSec = 0;
  let olahragaSec = 0;
  const subTotals = {};

  keys.forEach((k) => {
    const log = state.logs[k];
    if (!log) return;
    belajarSec += log.belajarSec || 0;
    olahragaSec += log.olahragaSec || 0;
    Object.entries(log.bySubject || {}).forEach(([id, sec]) => {
      if (sec > 0) subTotals[id] = (subTotals[id] || 0) + sec;
    });
  });

  const totalSec = Object.values(subTotals).reduce((a, b) => a + b, 0);
  statsCatSummary.textContent = `Belajar: ${formatShortDuration(belajarSec)} • Olahraga: ${formatShortDuration(olahragaSec)}`;
  subjectStatsList.innerHTML = "";

  if (totalSec === 0) {
    subjectStatsList.innerHTML = `<p class="empty-state">Belum ada aktivitas</p>`;
    return;
  }

  const rows = Object.entries(subTotals)
    .map(([id, sec]) => {
      const sub = state.subjects.find((s) => s.id === id);
      return {
        name: sub ? sub.name : "Subjek dihapus",
        color: sub ? sub.color : "var(--muted)",
        sec,
        pct: Math.round((sec / totalSec) * 100),
      };
    })
    .sort((a, b) => b.sec - a.sec);

  const pctSum = rows.reduce((a, r) => a + r.pct, 0);
  if (rows.length > 0 && pctSum !== 100) {
    rows[0].pct += 100 - pctSum;
  }

  if (rows.length === 1) {
    const r = rows[0];
    const layout = document.createElement("div");
    layout.className = "pie-layout";
    layout.innerHTML = `
      <svg class="pie-svg" viewBox="-100 -100 200 200">
        <circle class="pie-slice" cx="0" cy="0" r="88" fill="${r.color}" data-idx="0"></circle>
      </svg>
      <div class="pie-legend">
        <div class="pie-legend-item" data-idx="0">
          <div class="pie-legend-left">
            <span class="pie-legend-dot" style="background:${r.color}"></span>
            <span>${r.name}</span>
          </div>
          <span>${formatShortDuration(r.sec)} &nbsp; ${r.pct}%</span>
        </div>
      </div>
    `;
    subjectStatsList.appendChild(layout);
    return;
  }

  const layout = document.createElement("div");
  layout.className = "pie-layout";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "pie-svg");
  svg.setAttribute("viewBox", "-100 -100 200 200");

  const legend = document.createElement("div");
  legend.className = "pie-legend";

  let startAngle = -Math.PI / 2;
  const r = 88;
  rows.forEach((item, idx) => {
    const sliceAngle = (item.sec / totalSec) * Math.PI * 2;
    const endAngle = startAngle + sliceAngle;
    const x1 = Math.cos(startAngle) * r;
    const y1 = Math.sin(startAngle) * r;
    const x2 = Math.cos(endAngle) * r;
    const y2 = Math.sin(endAngle) * r;
    const largeArc = sliceAngle > Math.PI ? 1 : 0;

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M 0 0 L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`);
    path.setAttribute("fill", item.color);
    path.setAttribute("class", "pie-slice");
    path.dataset.idx = String(idx);
    svg.appendChild(path);

    const leg = document.createElement("div");
    leg.className = "pie-legend-item";
    leg.dataset.idx = String(idx);
    leg.innerHTML = `
      <div class="pie-legend-left">
        <span class="pie-legend-dot" style="background:${item.color}"></span>
        <span>${item.name}</span>
      </div>
      <span>${formatShortDuration(item.sec)} &nbsp; ${item.pct}%</span>
    `;
    legend.appendChild(leg);
    startAngle = endAngle;
  });

  function highlight(idx) {
    svg.querySelectorAll(".pie-slice").forEach((el) => el.classList.toggle("active", el.dataset.idx === idx));
    legend.querySelectorAll(".pie-legend-item").forEach((el) => el.classList.toggle("active", el.dataset.idx === idx));
  }

  svg.addEventListener("mouseover", (e) => { if (e.target.dataset?.idx) highlight(e.target.dataset.idx); });
  svg.addEventListener("click", (e) => { if (e.target.dataset?.idx) highlight(e.target.dataset.idx); });
  legend.addEventListener("mouseover", (e) => {
    const item = e.target.closest(".pie-legend-item");
    if (item) highlight(item.dataset.idx);
  });
  legend.addEventListener("click", (e) => {
    const item = e.target.closest(".pie-legend-item");
    if (item) highlight(item.dataset.idx);
  });

  layout.append(svg, legend);
  subjectStatsList.appendChild(layout);
}

heatmapYearSelect.addEventListener("change", renderHeatmap);
statsDayPrev.addEventListener("click", () => {
  const [y, m, d] = selectedStatsDate.split("-").map(Number);
  selectedStatsDate = getLocalDateStr(new Date(y, m - 1, d - 1));
  renderHeatmap();
  renderSubjectStats();
});
statsDayNext.addEventListener("click", () => {
  const todayStr = getLocalDateStr();
  if (selectedStatsDate >= todayStr) return;
  const [y, m, d] = selectedStatsDate.split("-").map(Number);
  selectedStatsDate = getLocalDateStr(new Date(y, m - 1, d + 1));
  renderHeatmap();
  renderSubjectStats();
});
statsDayToday.addEventListener("click", () => {
  selectedStatsDate = getLocalDateStr();
  renderHeatmap();
  renderSubjectStats();
});
subjectStatsFilters.forEach((btn) => {
  btn.addEventListener("click", () => {
    statsRange = btn.dataset.range;
    subjectStatsFilters.forEach((b) => b.classList.toggle("active", b === btn));
    renderSubjectStats();
  });
});

renderHeatmap();
renderSubjectStats();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

subjectForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = subjectNameInput.value.trim();
  if (!name) return;
  const category = subjectCategoryInput.value;
  const color = subjectColorInput.value;

  if (editingSubjectId) {
    const sub = state.subjects.find((s) => s.id === editingSubjectId);
    if (sub) {
      sub.name = name;
      sub.category = category;
      sub.color = color;
    }
  } else {
    state.subjects.push({
      id: `sub-${Date.now()}`,
      name,
      category,
      color,
    });
  }

  editingSubjectId = null;
  subjectSheetBackdrop.classList.add("hidden");
  saveState();
  renderSubjects();
});

focusStopBtn.addEventListener("click", stopTimer);

themeToggle.addEventListener("click", () => {
  const order = ["light", "dark", "system"];
  const next = order[(order.indexOf(state.theme) + 1) % order.length];
  themeIcon.classList.remove("rotate");
  void themeIcon.offsetWidth;
  themeIcon.classList.add("rotate");
  applyTheme(next);
});

addTodoBtn.addEventListener("click", () => openTodoSheet());

cancelTodoBtn.addEventListener("click", () => {
  todoSheetBackdrop.classList.add("hidden");
  editingTodo = null;
});

todoSheetBackdrop.addEventListener("click", (e) => {
  if (e.target === todoSheetBackdrop) {
    todoSheetBackdrop.classList.add("hidden");
    editingTodo = null;
  }
});

whenChips.forEach((chip) => {
  chip.addEventListener("click", () => setWhenSelection(chip.dataset.when));
});

todoForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = todoInput.value.trim();
  let targetDate = getLocalDateStr();
  if (activeWhen === "tomorrow") targetDate = getTomorrowStr();
  else if (activeWhen === "custom" && todoDateInput.value) targetDate = todoDateInput.value;
  if (!text) return;

  if (editingTodo) {
    const oldList = state.todos[editingTodo.dateKey] || [];
    const idx = oldList.findIndex((t) => t.id === editingTodo.id);
    if (idx !== -1) {
      const item = oldList[idx];
      item.text = text;
      if (editingTodo.dateKey !== targetDate) {
        oldList.splice(idx, 1);
        if (!state.todos[targetDate]) state.todos[targetDate] = [];
        state.todos[targetDate].push(item);
      }
    }
  } else {
    if (!state.todos[targetDate]) state.todos[targetDate] = [];
    state.todos[targetDate].push({
      id: Date.now().toString(),
      text,
      done: false,
    });
  }

  editingTodo = null;
  todoSheetBackdrop.classList.add("hidden");
  saveState();
  renderTodos();
  renderTugasPage();

// Navigasi Bawah
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

document.getElementById("export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ ...localStorage })], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "backup-todo.json";
  a.click();
});