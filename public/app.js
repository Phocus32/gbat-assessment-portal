"use strict";

const appEl = document.getElementById("app");
const modalEl = document.getElementById("modal");
const modalContent = document.getElementById("modal-content");
const toastRegion = document.getElementById("toasts");
const aiDrawerEl = document.getElementById("ai-drawer");

const ROLE_LABEL = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student"
};

const NAV_ITEMS = {
  admin: [
    ["overview", "Overview"],
    ["subjects", "Subjects"],
    ["questions", "Question banks"],
    ["classes", "Classes"],
    ["users", "Users"],
    ["leaderboard", "Leaderboard"],
    ["early-warning", "At-risk"],
    ["materials", "Materials"],
    ["quizzes", "Quizzes"],
    ["activity", "Activity"],
    ["complaints", "Complaints"],
    ["discussion", "Discussion"],
    ["settings", "Settings"]
  ],
  teacher: [
    ["overview", "Overview"],
    ["questions", "Question bank"],
    ["quizzes", "Quizzes"],
    ["students", "Students"],
    ["leaderboard", "Leaderboard"],
    ["early-warning", "At-risk"],
    ["materials", "Materials"],
    ["results", "Results"],
    ["submissions", "Submissions"],
    ["announcements", "Announcements"],
    ["complaints", "Complaints"],
    ["discussion", "Discussion"]
  ],
  student: [
    ["dashboard", "Dashboard"],
    ["progress-report", "My progress"],
    ["brain", "Brain Sprint"],
    ["word", "Word Quest"],
    ["leaderboard", "Leaderboard"],
    ["materials", "Materials"],
    ["rewards", "Rewards"],
    ["results", "My results"],
    ["complaints", "Complaints"],
    ["discussion", "Discussion"]
  ]
};

const MATERIAL_TYPES = [
  ["pdf", "PDF"],
  ["slides", "Slides"],
  ["document", "Document"],
  ["image", "Image"],
  ["video", "Video"],
  ["link", "Link"]
];

const MATERIAL_ICONS = {
  pdf: "📄",
  slides: "📊",
  document: "📝",
  image: "🖼️",
  video: "▶️",
  link: "🔗"
};

const UNASSIGNED_CLASS_KEY = "unassigned";
const UNASSIGNED_CLASS_LABEL = "Unassigned / all classes";

const AI_MODES = [
  ["portal", "Portal help"],
  ["study", "Study coach"],
  ["brain-sprint", "Brain Sprint hints"],
  ["tutor", "General tutor"]
];

const state = {
  user: null,
  data: null,
  screen: "login",
  view: "overview",
  loginMessage: "",
  passwordForced: false,
  attempt: null,
  currentIndex: 0,
  deadline: null,
  timer: null,
  submitting: false,
  results: null,
  resultsQuizId: null,
  importCredentials: [],
  complaints: [],
  complaintStats: null,
  complaintFilters: { q: "", status: "all", role: "all" },
  discussionThreads: [],
  discussionReports: [],
  discussionClasses: [],
  discussionStats: null,
  discussionFilters: { q: "", classId: "all" },
  discussionOpenId: null,
  leaderboard: null,
  leaderboardClassId: null,
  leaderboardClasses: [],
  leaderboardPeriod: "week",
  materials: null,
  materialFilters: { q: "", subjectId: "all", classId: "all", type: "all" },
  brainSession: null,
  brainRules: null,
  brainFeedback: null,
  brainSummary: null,
  brainLeaderboard: null,
  brainPeriod: "week",
  brainBusy: false,
  brainFinishing: false,
  brainTimer: null,
  brainEndsAt: null,
  brainTimerMilestone: "",
  wordSession: null,
  wordRules: null,
  wordLeaderboard: null,
  wordPeriod: "week",
  wordBusy: false,
  wordFinishing: false,
  wordSelection: [],
  wordTimer: null,
  wordEndsAt: null,
  wordTimerMilestone: "",
  wordSummary: null,
  questionFilters: { q: "", classId: "all", subjectId: "all" },
  progress: null,
  lastXpGain: 0,
  lastSubmissionId: null,
  badgeFilter: "all",
  userSearch: { q: "", classId: "", results: null },
  classSearch: { q: "", results: null },
  earlyWarning: null,
  earlyWarningClassId: null,
  earlyWarningClasses: [],
  earlyWarningAttendanceClassId: null,
  earlyWarningAttendanceDate: null,
  earlyWarningAttendance: {},
  studentEarlyWarning: null
};

let confettiTimer = null;
let modalReturnFocus = null;
let timerMilestone = "";

// Idle-session state lives outside `state` because it must also run on the
// password screen and survive renders that replace the whole app shell.
const idle = {
  timeoutMs: 60000,
  warningMs: 15000,
  heartbeatMs: 15000,
  lastActivity: Date.now(),
  expiresAt: Date.now() + 60000,
  tick: null,
  heartbeat: null,
  warningShown: false,
  lastAnnounced: null,
  overlay: null,
  started: false
};
const IDLE_STORAGE_KEY = "gbat:idle-activity";

// The AI drawer lives outside #app, so its state stays outside `state` too.
const ai = {
  open: false,
  mode: "portal",
  messages: [],
  busy: false
};

function esc(value) {
  return String(value === null || value === undefined ? "" : value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

const LOGO_MARK = "/logo-mark.svg?v=36";

function brandMark() {
  return `<img class="brand-mark" src="${LOGO_MARK}" alt="" aria-hidden="true">`;
}

function focusSnapshot() {
  const element = document.activeElement;
  if (!element || element === document.body) return null;
  const snapshot = {
    id: element.id || null,
    action: element.dataset ? element.dataset.action || null : null,
    dataset: {},
    form: element.form && element.form.dataset ? element.form.dataset.form || null : null
  };
  if (element.dataset) {
    for (const key of ["action", "view", "id", "classId", "index", "position", "status", "mode", "target", "filter"]) {
      if (element.dataset[key] !== undefined) snapshot.dataset[key] = element.dataset[key];
    }
  }
  return snapshot;
}

function matchesDataset(element, dataset) {
  return Object.entries(dataset).every(([key, value]) => element.dataset[key] === value);
}

function restoreFocus(snapshot) {
  if (!snapshot) return;
  let target = snapshot.id ? document.getElementById(snapshot.id) : null;
  if (!target && snapshot.action) {
    target = [...document.querySelectorAll("[data-action]")]
      .find(element => matchesDataset(element, snapshot.dataset)) || null;
  }
  if (!target && snapshot.form) {
    const form = document.querySelector(`form[data-form="${snapshot.form}"]`);
    target = form ? form.querySelector('input:not([type="hidden"]), select, textarea, button[type="submit"]') : null;
  }
  if (!target) return;
  if (target.disabled) {
    const card = target.closest(".question-card");
    target = card ? card.querySelector(".feedback-wrap") : null;
  }
  if (!target || !target.isConnected) return;
  requestAnimationFrame(() => {
    if (target.isConnected) target.focus({ preventScroll: true });
  });
}

function focusMainContent() {
  const main = document.getElementById("main-content");
  if (!main) return;
  requestAnimationFrame(() => main.focus({ preventScroll: true }));
}

// A full render replaces the focused control. Deferring to the next frame lets
// any focus queued by navigation run first, then puts keyboard focus back on
// the selector the learner just changed.
function focusAfterRender(selector) {
  requestAnimationFrame(() => {
    const target = document.querySelector(selector);
    if (target) target.focus({ preventScroll: true });
    else focusMainContent();
  });
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

let scrollFrame = null;
function updateScrollUi() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  const bar = document.querySelector(".scroll-progress span");
  if (bar) bar.style.transform = `scaleX(${ratio})`;
  const topbar = document.querySelector(".topbar");
  if (topbar) topbar.classList.toggle("is-scrolled", window.scrollY > 8);
}

window.addEventListener("scroll", () => {
  if (scrollFrame !== null) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = null;
    updateScrollUi();
  });
}, { passive: true });

const SAFE_SVG_TAGS = new Set([
  "svg", "g", "polygon", "polyline", "line", "rect", "circle", "ellipse",
  "path", "text", "tspan", "title", "desc"
]);

const SAFE_SVG_ATTRS = new Set([
  "xmlns", "width", "height", "viewbox", "points", "x", "y", "x1", "y1", "x2", "y2",
  "cx", "cy", "r", "rx", "ry", "d", "fill", "stroke", "stroke-width",
  "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "font-size",
  "font-family", "font-weight", "text-anchor", "transform", "opacity",
  "fill-rule", "clip-rule", "aria-hidden", "role"
]);

function safeSvgMarkup(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const doc = new DOMParser().parseFromString(value, "image/svg+xml");
  if (doc.querySelector("parsererror")) return "";
  const root = doc.documentElement;
  if (!root || String(root.tagName).toLowerCase() !== "svg") return "";

  function scrub(node) {
    if (node.nodeType === Node.TEXT_NODE) return;
    if (node.nodeType !== Node.ELEMENT_NODE || !SAFE_SVG_TAGS.has(String(node.tagName).toLowerCase())) {
      node.remove();
      return;
    }
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase();
      if (
        !SAFE_SVG_ATTRS.has(name) ||
        name.startsWith("on") ||
        /javascript:|data:|url\s*\(/i.test(attribute.value)
      ) {
        node.removeAttribute(attribute.name);
      }
    }
    for (const child of Array.from(node.childNodes)) scrub(child);
  }

  scrub(root);
  return new XMLSerializer().serializeToString(root);
}

function diagramHtml(value) {
  const markup = safeSvgMarkup(value);
  return markup ? `<div class="question-diagram">${markup}</div>` : "";
}

function fmtDate(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const now = new Date();
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
  if (sameDay) return `Today, ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const wasYesterday = date.getFullYear() === yesterday.getFullYear()
    && date.getMonth() === yesterday.getMonth()
    && date.getDate() === yesterday.getDate();
  if (wasYesterday) return `Yesterday, ${time}`;

  const includeYear = date.getFullYear() !== now.getFullYear();
  const day = date.toLocaleDateString([], includeYear
    ? { day: "numeric", month: "short", year: "numeric" }
    : { day: "numeric", month: "short" });
  return `${day}, ${time}`;
}

function fmtDateTime(value) {
  if (!value) return "Anytime";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const includeYear = date.getFullYear() !== new Date().getFullYear();
  return `${date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {})
  })}, ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB"];
  let scaled = value / 1024;
  let unit = 0;
  while (scaled >= 1024 && unit < units.length - 1) {
    scaled /= 1024;
    unit += 1;
  }
  return `${scaled >= 10 ? Math.round(scaled) : scaled.toFixed(1)} ${units[unit]}`;
}

function scheduleText(quiz) {
  if (!quiz || (!quiz.startAt && !quiz.endAt)) return "Anytime";
  if (quiz.startAt && quiz.endAt) {
    return `${fmtDateTime(quiz.startAt)} → ${fmtDateTime(quiz.endAt)}`;
  }
  return quiz.startAt ? `From ${fmtDateTime(quiz.startAt)}` : `Until ${fmtDateTime(quiz.endAt)}`;
}

// Matches the server: a quiz can be deleted only after staff close it or its
// scheduled end time has passed.
function canDeleteQuiz(quiz) {
  return Boolean(quiz && (!quiz.isOpen || quiz.windowState === "expired"));
}

function quizDeleteAttrs(quiz) {
  return canDeleteQuiz(quiz) ? "" : "disabled title=\"Close the quiz before deleting it\"";
}

function toDatetimeLocal(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = number => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function datetimeLocalToIso(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Enter a valid date and time.");
  return date.toISOString();
}

function groupSubmissionsByClass(submissions, perClass = Infinity) {
  const classes = (state.data && (state.data.manageableClasses || state.data.classes)) || [];
  const groups = new Map();
  for (const cls of classes) {
    groups.set(Number(cls.id), {
      id: Number(cls.id),
      name: cls.name,
      rows: [],
      total: 0
    });
  }

  for (const item of submissions) {
    const numericId = item.classId === null || item.classId === undefined ? null : Number(item.classId);
    const key = numericId === null ? "unassigned" : numericId;
    let group = groups.get(key);
    if (!group) {
      group = { id: key, name: item.className || "Unassigned", rows: [], total: 0 };
      groups.set(key, group);
    }
    group.total += 1;
    if (group.rows.length < perClass) group.rows.push(item);
  }

  return [...groups.values()]
    .filter(group => group.total > 0)
    .sort((a, b) => {
      if (a.id === "unassigned") return 1;
      if (b.id === "unassigned") return -1;
      return String(a.name).localeCompare(String(b.name));
    });
}

function questionClassId(question) {
  const value = Number(question && question.classId);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function questionClassName(question) {
  const classId = questionClassId(question);
  if (!classId) return UNASSIGNED_CLASS_LABEL;
  const cls = ((state.data && state.data.classes) || [])
    .find(item => Number(item.id) === classId);
  return (cls && cls.name) || question.className || `Class ${classId}`;
}

function selectedQuestionIds() {
  return [...document.querySelectorAll("[data-question-select]:checked")]
    .map(input => Number(input.value))
    .filter(id => Number.isInteger(id) && id > 0);
}

function questionBankPath() {
  return state.user.role === "admin" ? "/admin/questions" : "/teacher/questions";
}

function updateQuestionSelectionUi() {
  const boxes = [...document.querySelectorAll("[data-question-select]")];
  if (!boxes.length) return;
  const selected = boxes.filter(box => box.checked);
  for (const box of boxes) {
    const card = box.closest(".question-preview");
    if (card) card.classList.toggle("is-selected", box.checked);
  }

  for (const action of ["delete-selected-questions", "move-selected-questions"]) {
    const button = document.querySelector(`[data-action='${action}']`);
    if (!button) continue;
    button.disabled = selected.length === 0;
    const count = button.querySelector("[data-question-selected-count]");
    if (count) count.textContent = String(selected.length);
  }

  const selectAll = document.querySelector("[data-action='toggle-question-selection']");
  if (selectAll) {
    selectAll.textContent = selected.length === boxes.length ? "Clear selection" : "Select all";
  }
}

function letter(index) {
  return ["A", "B", "C", "D"][index] || "?";
}

function subjectOf(question) {
  return String(question.subject || "General").trim() || "General";
}

function filteredBankQuestions() {
  const filters = state.questionFilters;
  const term = String(filters.q || "").trim().toLowerCase();
  return ((state.data && state.data.questions) || []).filter(question => {
    const classId = questionClassId(question);
    if (filters.classId !== "all") {
      const matches = filters.classId === UNASSIGNED_CLASS_KEY
        ? classId === null
        : classId === Number(filters.classId);
      if (!matches) return false;
    }
    if (filters.subjectId !== "all" && Number(question.subjectId) !== Number(filters.subjectId)) {
      return false;
    }
    if (term) {
      const haystack = `${question.text} ${subjectOf(question)} ${questionClassName(question)} ${question.creatorName || ""}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

function groupQuestionsBySubject(questions) {
  const groups = new Map();
  for (const question of questions) {
    const subject = subjectOf(question);
    const key = subject.toLowerCase();
    if (!groups.has(key)) groups.set(key, { subject, questions: [] });
    groups.get(key).questions.push(question);
  }
  return [...groups.values()].sort((a, b) => a.subject.localeCompare(b.subject));
}

function groupQuestionsByClassAndSubject(questions) {
  const classGroups = new Map();
  for (const question of questions) {
    const classId = questionClassId(question);
    const key = classId === null ? UNASSIGNED_CLASS_KEY : String(classId);
    if (!classGroups.has(key)) {
      classGroups.set(key, {
        key,
        id: classId,
        name: questionClassName(question),
        subjectGroups: new Map()
      });
    }
    const classGroup = classGroups.get(key);
    const subject = subjectOf(question);
    const subjectKey = subject.toLowerCase();
    if (!classGroup.subjectGroups.has(subjectKey)) {
      classGroup.subjectGroups.set(subjectKey, { subject, questions: [] });
    }
    classGroup.subjectGroups.get(subjectKey).questions.push(question);
  }

  return [...classGroups.values()]
    .map(group => ({
      key: group.key,
      id: group.id,
      name: group.name,
      count: [...group.subjectGroups.values()].reduce((sum, item) => sum + item.questions.length, 0),
      subjects: [...group.subjectGroups.values()].sort((a, b) => a.subject.localeCompare(b.subject))
    }))
    .sort((a, b) => {
      if (a.id === null) return 1;
      if (b.id === null) return -1;
      return a.name.localeCompare(b.name);
    });
}

function subjectName(id) {
  const subject = (state.data && state.data.subjects || []).find(item => Number(item.id) === Number(id));
  return subject ? subject.name : "General";
}

function availableSubjects() {
  return (state.data && state.data.subjects) || [];
}

function checkbox(value, checked) {
  return `<input type="checkbox" name="subjectIds" value="${Number(value)}" ${checked ? "checked" : ""}>`;
}

function classCheckbox(value, checked) {
  return `<input type="checkbox" name="classIds" value="${Number(value)}" ${checked ? "checked" : ""}>`;
}

/** Adds data-label attributes so tables can become labelled cards on phones. */
function labelTableCells(root = document) {
  root.querySelectorAll("table").forEach(table => {
    const headers = [...table.querySelectorAll("thead th")].map(th =>
      String(th.textContent || "").replace(/\s+/g, " ").trim()
    );
    table.querySelectorAll("tbody tr").forEach(row => {
      [...row.querySelectorAll("td")].forEach((cell, index) => {
        if (!cell.dataset.label && headers[index]) cell.dataset.label = headers[index];
      });
    });
  });
}

function applyFormVisibility() {
  const quizForm = document.querySelector('form[data-form="create-quiz"]');
  if (quizForm) {
    const subjectSelect = quizForm.querySelector('select[name="subjectId"]');
    const classSelect = quizForm.querySelector('select[name="classId"]');
    const subjectId = subjectSelect ? Number(subjectSelect.value) : 0;
    const classId = classSelect ? Number(classSelect.value) : 0;

    quizForm.querySelectorAll('input[name="questionIds"]').forEach(box => {
      const questionClassIdValue = box.dataset.classId === "" || box.dataset.classId === undefined
        ? null
        : Number(box.dataset.classId);
      const matchesSubject = !subjectId || Number(box.dataset.subjectId) === subjectId;
      const matchesClass = !classId
        || questionClassIdValue === null
        || questionClassIdValue === classId;
      const visible = matchesSubject && matchesClass;
      box.closest(".check-item").hidden = !visible;
      if (!visible) box.checked = false;
    });

    quizForm.querySelectorAll(".check-group").forEach(group => {
      group.hidden = ![...group.querySelectorAll('input[name="questionIds"]')]
        .some(box => !box.closest(".check-item").hidden);
    });

    const toggle = quizForm.querySelector('[data-action="toggle-all-questions"]');
    if (toggle) {
      const visible = [...quizForm.querySelectorAll('.check-group:not([hidden]) input[name="questionIds"]')];
      const allChecked = visible.length > 0 && visible.every(box => box.checked);
      toggle.textContent = allChecked ? "Clear all" : "Select all";
    }
  }

  const userForm = document.querySelector('form[data-form="create-user"]');
  if (userForm) {
    const role = userForm.querySelector('select[name="role"]');
    const teacherOnly = !role || role.value !== "teacher";
    const teacherClasses = userForm.querySelector("[data-teacher-classes]");
    const subjects = userForm.querySelector("[data-teacher-subjects]");
    if (teacherClasses) teacherClasses.hidden = teacherOnly;
    if (subjects) subjects.hidden = teacherOnly;
  }
}

function defaultView(role) {
  if (role === "student") return "dashboard";
  return "overview";
}

function toast(message, type = "info") {
  const node = document.createElement("div");
  node.className = `toast ${type}`;
  node.setAttribute("role", type === "error" ? "alert" : "status");
  node.setAttribute("aria-atomic", "true");
  node.textContent = message;
  toastRegion.appendChild(node);
  setTimeout(() => node.remove(), 4500);
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

function animateEntrance(root) {
  if (!root || prefersReducedMotion()) return;
  [...root.children].forEach((node, index) => {
    node.classList.remove("view-enter");
    void node.offsetWidth;
    node.style.setProperty("--enter-delay", `${Math.min(index * 70, 280)}ms`);
    node.classList.add("view-enter");
    const clear = () => {
      node.classList.remove("view-enter");
      node.style.removeProperty("--enter-delay");
    };
    node.addEventListener("animationend", clear, { once: true });
    setTimeout(clear, 900);
  });
}

function animateStats(root) {
  if (!root || prefersReducedMotion()) return;
  root.querySelectorAll("[data-stat-value]").forEach(element => {
    const original = element.textContent.trim();
    const match = original.match(/^([^\d-]*)(-?\d+(?:\.\d+)?)(.*)$/);
    if (!match) return;

    const [, prefix, numberText, suffix] = match;
    const target = Number(numberText);
    if (!Number.isFinite(target)) return;

    const decimals = (numberText.split(".")[1] || "").length;
    const started = Date.now();
    const duration = 650;

    element.textContent = `${prefix}${(0).toFixed(decimals)}${suffix}`;
    const timer = setInterval(() => {
      if (!element.isConnected) {
        clearInterval(timer);
        return;
      }
      const progress = Math.min(1, (Date.now() - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = `${prefix}${(target * eased).toFixed(decimals)}${suffix}`;
      if (progress >= 1) {
        element.textContent = original;
        clearInterval(timer);
      }
    }, 30);
  });
}

function addRipple(event) {
  if (prefersReducedMotion()) return;
  const button = event.target.closest("button.btn, button.nav-btn, button.option-btn, button.palette-btn");
  if (!button || button.disabled) return;

  const rect = button.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 2;
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${(event.clientX || rect.left + rect.width / 2) - rect.left - size / 2}px`;
  ripple.style.top = `${(event.clientY || rect.top + rect.height / 2) - rect.top - size / 2}px`;
  button.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
}

function celebrate() {
  if (prefersReducedMotion()) return;

  let layer = document.getElementById("confetti-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "confetti-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
  }
  layer.replaceChildren();

  const colors = ["#0f5c45", "#e7b34a", "#2e6fd8", "#7448c7", "#d2523f"];
  for (let index = 0; index < 36; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--delay", `${Math.random() * 0.35}s`);
    piece.style.setProperty("--duration", `${1.7 + Math.random() * 0.9}s`);
    piece.style.setProperty("--drift", `${Math.random() * 160 - 80}px`);
    piece.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
    layer.appendChild(piece);
  }

  clearTimeout(confettiTimer);
  confettiTimer = setTimeout(() => {
    layer.remove();
    confettiTimer = null;
  }, 3200);
}

function animateScoreRings(root) {
  if (!root) return;
  root.querySelectorAll(".score-ring[data-score]").forEach(ring => {
    const target = Number(ring.dataset.score) || 0;
    if (prefersReducedMotion()) {
      ring.style.setProperty("--score", String(target));
      return;
    }

    ring.style.setProperty("--score", "0");
    const started = Date.now();
    const duration = 900;
    const timer = setInterval(() => {
      if (!ring.isConnected) {
        clearInterval(timer);
        return;
      }
      const progress = Math.min(1, (Date.now() - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      ring.style.setProperty("--score", String(target * eased));
      if (progress >= 1) {
        ring.style.setProperty("--score", String(target));
        clearInterval(timer);
      }
    }, 30);
  });
}

/** Animates SVG progress rings with requestAnimationFrame instead of timers. */
function animateRings(root) {
  if (!root) return;
  root.querySelectorAll("[data-ring-percent]").forEach(ring => {
    const target = Math.max(0, Math.min(100, Number(ring.dataset.ringPercent) || 0));
    const arc = ring.querySelector(".ring-value");
    const number = ring.querySelector("[data-ring-number]");
    if (!arc) return;

    const circumference = Number(arc.getAttribute("stroke-dasharray")) || 2 * Math.PI * 52;
    const setOffset = value => {
      arc.style.strokeDashoffset = String(circumference * (1 - value / 100));
      if (number) number.textContent = `${Math.round(value)}%`;
    };

    if (prefersReducedMotion()) {
      setOffset(target);
      return;
    }

    setOffset(0);
    const started = performance.now();
    const duration = 1050;
    const frame = now => {
      if (!ring.isConnected) return;
      const elapsed = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setOffset(target * eased);
      if (elapsed < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** Fills dashboard quest bars from their data targets after the cards mount. */
function animateQuestBars(root) {
  if (!root) return;
  root.querySelectorAll("[data-quest-fill]").forEach(bar => {
    const target = Math.max(0, Math.min(100, Number(bar.dataset.target) || 0));
    if (prefersReducedMotion()) {
      bar.style.setProperty("--bar-width", `${target}%`);
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (bar.isConnected) bar.style.setProperty("--bar-width", `${target}%`);
      });
    });
  });
}

/** Reveals cards as they scroll into view, with a small stagger. */
let revealObserver = null;
function observeReveals(root) {
  if (!root) return;
  const targets = [...root.querySelectorAll("[data-reveal]")];
  if (!targets.length) return;

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    targets.forEach(node => node.classList.add("is-visible"));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });
  }
  targets.forEach(node => revealObserver.observe(node));
}

/** Motion orchestration: page transitions, staggered groups and view-aware replays. */
let motionViewKey = null;
const SPOTLIGHT_SELECTOR = ".panel, .stat-card, .quiz-card, .podium-card, .quest-tile, .level-card, .material-card";

function addStaggerMotion(nodes, { step = 45, maxDelay = 340, baseDelay = 0 } = {}) {
  if (prefersReducedMotion()) return;
  [...nodes].forEach((node, index) => {
    if (!node || node.hasAttribute("data-reveal")) return;
    node.style.setProperty("--enter-delay", `${Math.min(baseDelay + index * step, maxDelay)}ms`);
    node.classList.remove("motion-rise");
    void node.offsetWidth;
    node.classList.add("motion-rise");
    const clear = () => {
      node.classList.remove("motion-rise");
      node.style.removeProperty("--enter-delay");
    };
    node.addEventListener("animationend", clear, { once: true });
    setTimeout(clear, 1600);
  });
}

function staggerMotion(root) {
  if (!root || prefersReducedMotion()) return;
  addStaggerMotion(
    root.querySelectorAll(
      ".stat-grid > *, .quest-grid > *, .notice-grid > *, .grid-3 > *, .material-grid > *, " +
      ".submission-groups > *, .class-submission-groups > *, .badge-grid > *, .podium > :not([data-reveal])"
    ),
    { step: 45, maxDelay: 360 }
  );
  addStaggerMotion([...root.querySelectorAll("tbody tr")].slice(0, 14), {
    step: 32,
    maxDelay: 280,
    baseDelay: 80
  });
}

function runMotion(root, key, options = {}) {
  if (!root) return;
  const changed = options.force === true || key !== motionViewKey;
  motionViewKey = key;
  animateRings(root);
  animateScoreRings(root);
  animateQuestBars(root);
  observeReveals(root);
  if (!changed) return;
  animateEntrance(root);
  staggerMotion(root);
  animateStats(root);
}

function runAuthMotion(key) {
  document.body.classList.remove("is-app");
  const shell = appEl.querySelector(".auth-shell");
  if (!shell) return;
  const changed = key !== motionViewKey;
  motionViewKey = key;
  if (!changed) return;
  addStaggerMotion(
    shell.querySelectorAll(".auth-brand, .auth-hero > .eyebrow, .auth-hero h1, .auth-hero > p, .feature-list li"),
    { step: 55, maxDelay: 400, baseDelay: 80 }
  );
  addStaggerMotion(shell.querySelectorAll(".auth-card > *"), {
    step: 70,
    maxDelay: 520,
    baseDelay: 160
  });
  addStaggerMotion([shell.querySelector(".auth-credit")].filter(Boolean), { baseDelay: 360, maxDelay: 420 });
}

function animateAnswerFeedback(entry) {
  if (!entry || prefersReducedMotion()) return;

  const chosen = appEl.querySelector(`.option-btn[data-position="${entry.position}"][data-index="${entry.chosenIndex}"]`);
  if (chosen) chosen.classList.add(entry.isCorrect ? "pop" : "shake");

  if (!entry.isCorrect && entry.correctIndex !== undefined) {
    const correct = appEl.querySelector(`.option-btn[data-position="${entry.position}"][data-index="${entry.correctIndex}"]`);
    if (correct) correct.classList.add("pop");
  }

  const card = appEl.querySelector(".question-card");
  if (card) card.classList.add(entry.isCorrect ? "answer-correct" : "answer-wrong");

  const feedback = appEl.querySelector(".feedback");
  if (feedback) feedback.classList.add("just-shown");
}

function closeModal() {
  if (modalEl.open) modalEl.close();
  const returnTo = modalReturnFocus;
  modalReturnFocus = null;
  restoreFocus(returnTo);
}

function openModal(html) {
  modalReturnFocus = focusSnapshot();
  modalContent.innerHTML = html;
  labelTableCells(modalContent);
  applyFormVisibility();
  if (!modalEl.open) modalEl.showModal();
  const firstField = modalContent.querySelector(
    'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
  );
  if (firstField) requestAnimationFrame(() => firstField.focus({ preventScroll: true }));
  animateEntrance(modalContent);
  animateScoreRings(modalContent);
  animateRings(modalContent);
  animateQuestBars(modalContent);
  animateStats(modalContent);
  observeReveals(modalContent);
  staggerMotion(modalContent);
}

async function api(path, options = {}) {
  const method = options.method || "GET";
  const headers = {};
  const isFormData = options.formData instanceof FormData;

  if (method !== "GET") headers["X-Requested-With"] = "XMLHttpRequest";
  if (options.body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: "same-origin",
      body: isFormData
        ? options.formData
        : options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = new Error(payload && payload.error ? payload.error : `Request failed (${response.status}).`);
    error.status = response.status;
    error.code = payload ? payload.code : undefined;
    error.payload = payload;

    if (response.status === 401 && !options.ignoreAuth) {
      handleSessionExpired(error);
    }
    if (response.status === 403 && error.code === "PASSWORD_CHANGE_REQUIRED") {
      state.user.mustChangePassword = true;
      showPassword(true);
    }
    throw error;
  }

  return payload;
}

/**
 * Upload straight to Firebase Storage with a signed POST policy. A normal form
 * submission is not subject to CORS, and the hidden iframe keeps the user on
 * the current page. Storage redirects that iframe back to
 * /upload-complete.html, which posts the success message to this window.
 */
function uploadMaterialFile(upload, file) {
  return new Promise((resolve, reject) => {
    const suffix = window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const frameName = `material-upload-${suffix}`;

    const iframe = document.createElement("iframe");
    iframe.name = frameName;
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.display = "none";

    const form = document.createElement("form");
    form.method = "POST";
    form.enctype = "multipart/form-data";
    form.action = upload.uploadUrl;
    form.target = frameName;

    for (const [name, value] of Object.entries(upload.uploadFields || {})) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = String(value);
      form.appendChild(input);
    }

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.name = "file";
    const transfer = new DataTransfer();
    transfer.items.add(file);
    fileInput.files = transfer.files;
    form.appendChild(fileInput);

    document.body.append(iframe, form);

    let settled = false;
    let firstLoad = true;

    const cleanup = () => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      iframe.removeEventListener("load", onLoad);
      form.remove();
      setTimeout(() => iframe.remove(), 0);
    };
    const finish = (ok, message) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ok) resolve();
      else reject(new Error(message));
    };
    const onMessage = event => {
      if (event.source !== iframe.contentWindow) return;
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== "material-upload-complete") return;
      if (data.path !== upload.storagePath) return;
      if (data.uploadId !== upload.uploadId) return;
      finish(true);
    };
    const onLoad = () => {
      // The first load can be the initial empty frame. A later load without a
      // success message means Storage returned an error page.
      if (firstLoad) {
        firstLoad = false;
        return;
      }
      setTimeout(() => {
        if (!settled) {
          finish(false, `Storage rejected the file on ${upload.bucket || "the configured bucket"}. Please try again.`);
        }
      }, 250);
    };
    const timer = setTimeout(() => {
      finish(false, "Storage did not confirm the upload. Check your connection and try again.");
    }, 45000);

    window.addEventListener("message", onMessage);
    iframe.addEventListener("load", onLoad);
    form.submit();
  });
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

/**
 * Fallback for Firebase projects without a Storage bucket. Chunks go through
 * the authenticated API into Firestore, so the same role and class checks as
 * normal uploads still apply.
 */
async function uploadMaterialChunks(upload, file) {
  const chunkSize = Math.min(Number(upload.chunkSize) || 600 * 1024, 600 * 1024);
  const total = Math.max(1, Math.ceil(file.size / chunkSize));
  for (let index = 0; index < total; index += 1) {
    const start = index * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const buffer = await file.slice(start, end).arrayBuffer();
    await api("/materials/upload-chunks", {
      method: "POST",
      body: {
        uploadId: upload.uploadId,
        index,
        data: arrayBufferToBase64(buffer)
      }
    });
  }
}

function handleSessionExpired(error) {
  if (state.screen === "login") return;
  const message = error && error.code === "SESSION_EXPIRED"
    ? "Your session expired after a period of inactivity. Please sign in again."
    : "Your session expired. Please sign in again.";
  ai.open = false;
  ai.messages = [];
  ai.busy = false;
  renderAiDrawer();
  showLogin(message);
}

/* --------------------------------------------------------------------------
 * Idle session: browser countdown + warning, backed by the server's own
 * inactivity check. A heartbeat keeps an active exam alive without letting an
 * abandoned tab stay signed in forever.
 * ------------------------------------------------------------------------ */

function applyIdleSettings(settings, serverNow, expiresAt) {
  if (settings) {
    idle.timeoutMs = Math.max(10000, Number(settings.idleTimeoutSeconds || 60) * 1000);
    idle.warningMs = Math.max(2000, Math.min(
      Number(settings.warningSeconds || 15) * 1000,
      idle.timeoutMs / 2
    ));
    idle.heartbeatMs = Math.max(5000, Number(settings.heartbeatSeconds || 15) * 1000);
  }

  const serverMs = serverNow ? Date.parse(serverNow) : Date.now();
  const clockOffset = Number.isFinite(serverMs) ? serverMs - Date.now() : 0;
  idle.lastActivity = Number.isFinite(serverMs) ? serverMs : Date.now();
  const expiryMs = expiresAt ? Date.parse(expiresAt) : NaN;
  idle.expiresAt = Number.isFinite(expiryMs) ? expiryMs - clockOffset : idle.lastActivity + idle.timeoutMs;
}

function noteIdleActivity(force) {
  const now = Date.now();
  if (force !== true && now - idle.lastActivity < 3000) return;
  idle.lastActivity = now;
  idle.expiresAt = now + idle.timeoutMs;
  try {
    localStorage.setItem(IDLE_STORAGE_KEY, String(now));
  } catch {
    // Private browsing can disable storage; the local timer still works.
  }
  if (idle.warningShown) hideIdleWarning();
}

function ensureIdleOverlay() {
  if (idle.overlay) return idle.overlay;
  // A dialog sits in the browser's top layer, so the warning still appears
  // above another modal (for example an open edit form).
  const overlay = document.createElement("dialog");
  overlay.className = "modal idle-warning";
  overlay.setAttribute("aria-labelledby", "idle-title");
  overlay.innerHTML = `
    <div class="idle-warning-card">
      <span class="eyebrow">Session security</span>
      <h2 id="idle-title">Are you still there?</h2>
      <p class="small">For your security, you will be signed out after a period of inactivity.</p>
      <p class="idle-countdown">Signing out in <strong data-idle-seconds>15</strong> seconds</p>
      <p class="sr-only" data-idle-live role="status" aria-live="polite"></p>
      <div class="modal-actions modal-actions-flat">
        <button type="button" class="btn btn-primary" data-idle-stay>Stay signed in</button>
        <button type="button" class="btn" data-idle-signout>Sign out now</button>
      </div>
    </div>`;
  overlay.querySelector("[data-idle-stay]").addEventListener("click", async () => {
    try {
      await api("/auth/activity", { method: "POST" });
      noteIdleActivity(true);
      hideIdleWarning();
      toast("You are signed in for another session.", "success");
    } catch (error) {
      toast(error.message, "error");
    }
  });
  overlay.querySelector("[data-idle-signout]").addEventListener("click", () => {
    stopIdleSession();
    logout();
  });
  overlay.addEventListener("cancel", event => event.preventDefault());
  document.body.appendChild(overlay);
  idle.overlay = overlay;
  return overlay;
}

function showIdleWarning(seconds) {
  const overlay = ensureIdleOverlay();
  idle.warningShown = true;
  if (!overlay.open) {
    overlay.showModal();
    const stay = overlay.querySelector("[data-idle-stay]");
    if (stay) stay.focus({ preventScroll: true });
  }
  const whole = Math.max(0, Math.ceil(Number(seconds) || 0));
  const label = overlay.querySelector("[data-idle-seconds]");
  if (label) label.textContent = String(whole);
  if (whole === 10 || whole === 5 || whole === 0) {
    if (idle.lastAnnounced !== whole) {
      idle.lastAnnounced = whole;
      const live = overlay.querySelector("[data-idle-live]");
      if (live) live.textContent = whole
        ? `${whole} seconds remaining before sign out.`
        : "Signing out now.";
    }
  }
}

function hideIdleWarning() {
  idle.warningShown = false;
  idle.lastAnnounced = null;
  if (idle.overlay && idle.overlay.open) idle.overlay.close();
}

function stopIdleSession() {
  if (idle.tick !== null) clearInterval(idle.tick);
  if (idle.heartbeat !== null) clearInterval(idle.heartbeat);
  idle.tick = null;
  idle.heartbeat = null;
  idle.started = false;
  hideIdleWarning();
}

async function idleLogout() {
  stopIdleSession();
  try {
    await api("/auth/logout", { method: "POST", ignoreAuth: true });
  } catch {
    // Show the signed-out screen even when the network is unavailable.
  }
  showLogin("Your session expired after a period of inactivity. Please sign in again.");
}

function idleTick() {
  if (!state.user || !["app", "password"].includes(state.screen)) return;

  // An exam may last longer than the idle window. Reading without moving must
  // not sign a student out mid-attempt, so pause the countdown until it ends.
  if (state.attempt) {
    idle.expiresAt = Date.now() + idle.timeoutMs;
    idle.lastActivity = Date.now();
    return;
  }

  const remaining = idle.expiresAt - Date.now();
  if (remaining <= 0) {
    idleLogout();
    return;
  }
  if (remaining <= idle.warningMs) showIdleWarning(Math.ceil(remaining / 1000));
  else if (idle.warningShown) hideIdleWarning();
}

async function idleHeartbeat() {
  if (!state.user || !["app", "password"].includes(state.screen)) return;
  const hasRecentActivity = Date.now() - idle.lastActivity < idle.timeoutMs;
  if (!state.attempt && !hasRecentActivity) return;
  try {
    await api("/auth/activity", { method: "POST" });
  } catch {
    // api() handles 401; other failures are retried on the next tick.
  }
}

function startIdleSession() {
  if (idle.started) return;
  idle.started = true;
  if (Date.now() - idle.lastActivity > idle.timeoutMs) noteIdleActivity(true);
  idle.tick = setInterval(idleTick, 1000);
  idle.heartbeat = setInterval(idleHeartbeat, idle.heartbeatMs);
}

async function syncIdleSession() {
  if (!state.user) return;
  try {
    const settings = await api("/auth/session");
    applyIdleSettings(settings, settings.serverNow, settings.expiresAt);
    startIdleSession();
  } catch {
    // Keep the defaults if the settings call fails.
  }
}

function clearTimer() {
  if (state.timer !== null) {
    clearInterval(state.timer);
    state.timer = null;
  }
}

function showLogin(message = "") {
  clearTimer();
  stopIdleSession();
  state.user = null;
  state.data = null;
  state.screen = "login";
  state.loginMessage = message;
  state.passwordForced = false;
  state.attempt = null;
  state.deadline = null;
  state.results = null;
  state.resultsQuizId = null;
  state.importCredentials = [];
  state.earlyWarning = null;
  state.earlyWarningClassId = null;
  state.earlyWarningClasses = [];
  state.earlyWarningAttendanceClassId = null;
  state.earlyWarningAttendanceDate = null;
  state.earlyWarningAttendance = {};
  state.studentEarlyWarning = null;
  state.progress = null;
  document.title = "Sign in · Learners Connect";
  renderLogin();
}

function showPassword(forced) {
  clearTimer();
  state.screen = "password";
  state.passwordForced = Boolean(forced || (state.user && state.user.mustChangePassword));
  document.title = "Password · Learners Connect";
  renderPassword();
}

function authBackdropHtml() {
  return `
    <div class="auth-backdrop" aria-hidden="true">
      <span class="auth-glow glow-one"></span>
      <span class="auth-glow glow-two"></span>
      <span class="auth-glow glow-three"></span>
      <span class="auth-grid"></span>
      <span class="auth-orbit orbit-one"></span>
      <span class="auth-orbit orbit-two"></span>
      <span class="auth-spark spark-one"></span>
      <span class="auth-spark spark-two"></span>
      <span class="auth-spark spark-three"></span>
    </div>`;
}

function authCredit() {
  return `<footer class="auth-credit">Designed by <strong>Daniel Owusu Frimpong</strong></footer>`;
}

function authFrame(cardHtml) {
  return `
    <div class="auth-wrap">
      ${authBackdropHtml()}
      <div class="auth-shell">
        ${authAsideHtml()}
        <main class="auth-main" id="main-content" tabindex="-1">
          ${cardHtml}
          ${authCredit()}
        </main>
      </div>
    </div>`;
}

function authAsideHtml() {
  return `
    <aside class="auth-aside">
      <div class="auth-brand">
        ${brandMark()}
        <div>
          <strong>Learners Connect</strong>
          <span>Assessment workspace</span>
        </div>
      </div>
      <div class="auth-hero">
        <span class="eyebrow">Learner assessment workspace</span>
        <h1>Learn with focus.<br><span>Grow with confidence.</span></h1>
        <p>A calmer, clearer place to practise, sit timed exams and see how far you have come.</p>
        <ul class="feature-list">
          <li>
            <span class="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5v-16Z"/></svg>
            </span>
            <span class="feature-copy"><strong>Practice that teaches</strong><small>Instant feedback and worked solutions after every attempt.</small></span>
          </li>
          <li>
            <span class="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            </span>
            <span class="feature-copy"><strong>Exams without surprises</strong><small>Timed, secure and designed to protect every answer.</small></span>
          </li>
          <li>
            <span class="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-4"/><path d="M12 15V7"/><path d="M16 15v-6"/></svg>
            </span>
            <span class="feature-copy"><strong>Progress you can see</strong><small>Class results, personal rewards and a clear next step.</small></span>
          </li>
        </ul>
      </div>
      <p class="auth-aside-foot"><span class="auth-status-dot" aria-hidden="true"></span>Secure, school-only access</p>
    </aside>`;
}

function renderLogin() {
  appEl.innerHTML = authFrame(`
    <section class="auth-card">
      <div class="auth-card-head">
        <span class="eyebrow">Secure sign in</span>
        <h2>Welcome back</h2>
        <p class="auth-sub">Sign in with the account issued by your school administrator.</p>
      </div>
      <form class="form" data-form="login" novalidate>
        <p class="form-error" data-form-error role="alert">${esc(state.loginMessage)}</p>
        <div class="field">
          <label for="login-username">Username</label>
          <div class="auth-input-wrap">
            <span class="auth-input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
            </span>
            <input id="login-username" name="username" type="text" autocomplete="username" maxlength="80" placeholder="Enter your username" required autofocus>
          </div>
        </div>
        <div class="field">
          <label for="login-password">Password</label>
          <div class="password-wrap auth-input-wrap">
            <span class="auth-input-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
            </span>
            <input id="login-password" name="password" type="password" autocomplete="current-password" maxlength="72" placeholder="Enter your password" required>
            <button type="button" class="password-toggle" data-action="toggle-password" data-target="login-password">Show</button>
          </div>
        </div>
        <button class="btn btn-primary btn-block auth-submit" type="submit">Sign in <span aria-hidden="true">→</span></button>
      </form>
      <div class="auth-divider"><span>Account help</span></div>
      <p class="auth-foot">Forgotten your password? Ask your administrator to reset it. Every account has its own private password.</p>
    </section>`);
  requestAnimationFrame(() => {
    const username = document.getElementById("login-username");
    if (username) username.focus({ preventScroll: true });
  });
  runAuthMotion("login");
}

function renderPassword() {
  const forced = state.passwordForced || (state.user && state.user.mustChangePassword);
  const name = state.user ? state.user.name : "";
  appEl.innerHTML = authFrame(`
        <section class="auth-card">
          <span class="eyebrow">${forced ? "Password required" : "Account security"}</span>
          <h2>${forced ? "Set a new password" : "Change your password"}</h2>
          <p class="auth-sub">${forced
            ? `Welcome, ${esc(name)}. Your temporary password must be replaced before you can continue.`
            : `Signed in as ${esc(name)}. Choose a new password you have not used here before.`}</p>
          <form class="form" data-form="change-password" novalidate>
            <p class="form-error" data-form-error role="alert"></p>
            <div class="field">
              <label for="current-password">Current password</label>
              <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" maxlength="72" required>
            </div>
            <div class="field">
              <label for="new-password">New password</label>
              <div class="password-wrap">
                <input id="new-password" name="newPassword" type="password" autocomplete="new-password" maxlength="72" required>
                <button type="button" class="password-toggle" data-action="toggle-password" data-target="new-password">Show</button>
              </div>
            </div>
            <div class="field">
              <label for="confirm-password">Confirm new password</label>
              <input id="confirm-password" name="confirmPassword" type="password" autocomplete="new-password" maxlength="72" required>
            </div>
            <p class="form-note">At least 10 characters, including an uppercase letter, a lowercase letter and a number.</p>
            <button class="btn btn-primary btn-block" type="submit">Update password</button>
          </form>
          <div class="auth-foot">
            ${forced
              ? `<button type="button" class="link-btn" data-action="logout">Sign out instead</button>`
              : `<button type="button" class="link-btn" data-action="cancel-password">Back to the portal</button>`}
          </div>
        </section>`);
  requestAnimationFrame(() => {
    const password = document.getElementById("current-password");
    if (password) password.focus({ preventScroll: true });
  });
  runAuthMotion("password");
}

async function afterLogin(user) {
  state.user = user;
  state.leaderboard = null;
  state.leaderboardClassId = null;
  state.leaderboardClasses = [];
  state.leaderboardPeriod = "week";
  ai.open = false;
  ai.messages = [];
  ai.busy = false;
  renderAiDrawer();
  await syncIdleSession();
  if (user.mustChangePassword) {
    showPassword(true);
    return;
  }
  state.screen = "app";
  state.view = defaultView(user.role);
  state.loginMessage = "";
  await loadData();
  render();
}

async function loadData() {
  if (state.user.role === "student") {
    const [dashboard, progress] = await Promise.all([
      api("/student/dashboard"),
      api("/student/progress").catch(() => null)
    ]);
    state.data = dashboard;
    state.progress = progress;
    syncNewBadges();
    return;
  }
  const path = state.user.role === "admin"
    ? "/admin/bootstrap"
    : "/teacher/bootstrap";
  state.data = await api(path);
}

async function refresh() {
  try {
    await loadData();
    if (state.view === "complaints") await loadComplaints();
    if (state.view === "discussion") await loadDiscussion();
    if (state.view === "materials") await loadMaterials();
    state.results = null;
    state.resultsQuizId = null;
    state.userSearch = { ...state.userSearch, results: null };
    state.classSearch = { ...state.classSearch, results: null };
    render();
  } catch (error) {
    toast(error.message, "error");
  }
}

function render() {
  if (state.attempt) {
    renderAttempt();
    return;
  }
  if (state.screen === "login") {
    renderLogin();
    return;
  }
  if (state.screen === "password" || (state.user && state.user.mustChangePassword)) {
    renderPassword();
    return;
  }
  renderShell();
}

async function navTo(view) {
  state.screen = "app";
  state.view = view;
  document.body.classList.add("is-navigating");
  if (view === "results") {
    state.results = null;
    state.resultsQuizId = null;
  }
  if (view === "complaints") {
    try {
      await loadComplaints();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "discussion") {
    try {
      await loadDiscussion();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "leaderboard") {
    try {
      await loadLeaderboard();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "materials") {
    try {
      await loadMaterials();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "early-warning") {
    try {
      await loadEarlyWarning();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "progress-report") {
    try {
      await Promise.all([loadProgress(), loadStudentEarlyWarning()]);
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "rewards") {
    try {
      await loadProgress();
    } catch (error) {
      toast(error.message, "error");
    }
  }
  if (view === "brain") {
    try {
      await Promise.all([loadBrainSession(), loadBrainLeaderboard()]);
    } catch (error) {
      toast(error.message, "error");
    }
  } else {
    stopBrainTimer();
  }
  if (view === "word") {
    try {
      await Promise.all([loadWordSession(), loadWordLeaderboard()]);
    } catch (error) {
      toast(error.message, "error");
    }
  } else {
    stopWordTimer();
  }
  document.body.classList.remove("is-navigating");
  render();
  focusMainContent();
  scrollToTop();
}

function studentHud() {
  const progress = state.progress;
  if (!progress || !progress.level) return "";
  const level = progress.level;
  const streak = Number(progress.streak && progress.streak.current) || 0;
  const percent = Math.max(0, Math.min(100, Number(level.progressPct) || 0));

  return `
    <button type="button" class="hud-chip" data-action="nav" data-view="rewards"
      aria-label="Level ${esc(level.number)}, ${esc(level.xp)} XP, ${streak} day streak. Open rewards.">
      <span class="hud-level">LV ${esc(level.number)}</span>
      <span class="hud-track" aria-hidden="true"><span style="--bar-width: ${percent}%"></span></span>
      <span class="hud-streak" aria-hidden="true">🔥 ${streak}</span>
    </button>`;
}

function renderShell() {
  const user = state.user;
  if (!state.data) {
    document.body.classList.remove("is-app");
    appEl.innerHTML = `<div class="auth-main" id="main-content" tabindex="-1"><div class="auth-card"><h2>Loading portal…</h2></div></div>`;
    return;
  }
  document.body.classList.add("is-app");

  const snapshot = focusSnapshot();
  const nav = (NAV_ITEMS[user.role] || []).map(([view, label]) => `
    <button type="button" class="nav-btn ${state.view === view ? "active" : ""}"${state.view === view ? ' aria-current="page"' : ""} data-action="nav" data-view="${view}">${esc(label)}</button>
  `).join("");

  const roleLabel = ROLE_LABEL[user.role] || user.role;
  const viewLabel = (NAV_ITEMS[user.role] || []).find(([view]) => view === state.view)?.[1] || "Overview";
  document.title = `${viewLabel} · ${roleLabel} · Learners Connect`;

  appEl.innerHTML = `
    <div class="app-frame">
      <div class="scroll-progress" aria-hidden="true"><span></span></div>
      <header class="topbar">
        <div class="topbar-inner">
          <div class="brand">
            ${brandMark()}
            <div class="brand-text">
              <strong>Learners Connect</strong>
              <span>Assessment workspace</span>
            </div>
          </div>
          <nav class="main-nav" aria-label="Main navigation">${nav}</nav>
          <div class="topbar-user">
            <div class="user-meta">
              <strong>${esc(user.name)}</strong>
              <span>${esc(roleLabel)}${user.className ? ` · ${esc(user.className)}` : ""}</span>
            </div>
            ${studentHud()}
            <button type="button" class="btn btn-sm btn-primary" data-action="open-ai-drawer">AI Guide</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="open-password">Password</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="logout">Sign out</button>
          </div>
        </div>
      </header>
      <main class="page" id="main-content" tabindex="-1">${renderView()}</main>
      <footer class="footer">Learners Connect · Accounts and data are private to this school.</footer>
    </div>`;
  labelTableCells(appEl);
  applyFormVisibility();
  updateQuestionSelectionUi();

  const page = appEl.querySelector(".page");
  if (page) runMotion(page, `${user.role}:${state.view}`);
  updateScrollUi();
  syncBrainTimer();
  syncWordTimer();
  restoreFocus(snapshot);
}

function renderView() {
  if (state.user.role === "admin") return renderAdminView();
  if (state.user.role === "teacher") return renderTeacherView();
  return renderStudentView();
}

function statCard(label, value, hint = "", accent = "") {
  const countUp = /^\d+(?:\.\d+)?%?$/.test(String(value).trim());
  return `
    <article class="stat-card ${accent ? `accent-${esc(accent)}` : ""}">
      <span class="stat-label">${esc(label)}</span>
      <strong class="stat-value" ${countUp ? "data-stat-value" : ""}>${esc(value)}</strong>
      ${hint ? `<span class="stat-hint">${esc(hint)}</span>` : ""}
    </article>`;
}

function badge(label, tone = "neutral") {
  return `<span class="badge badge-${tone}">${esc(label)}</span>`;
}

function emptyState(title, text, action = null) {
  const actionHtml = action
    ? `<button type="button" class="btn btn-primary" data-action="${esc(action.action)}"${action.view ? ` data-view="${esc(action.view)}"` : ""}>${esc(action.label)}</button>`
    : "";
  return `
    <div class="empty">
      <span class="empty-mark" aria-hidden="true">·</span>
      <h3>${esc(title)}</h3>
      <p>${esc(text)}</p>
      ${actionHtml}
    </div>`;
}

function pageHead(eyebrow, title, subtitle, actions = "") {
  return `
    <div class="page-head">
      <div>
        <span class="eyebrow">${esc(eyebrow)}</span>
        <h1 class="page-title">${esc(title)}</h1>
        <p class="page-sub">${esc(subtitle)}</p>
      </div>
      ${actions ? `<div class="toolbar">${actions}</div>` : ""}
    </div>`;
}

/* Admin */

function renderAdminView() {
  if (state.view === "subjects") return renderAdminSubjects();
  if (state.view === "questions") return renderQuestionBank();
  if (state.view === "classes") return renderAdminClasses();
  if (state.view === "leaderboard") return renderLeaderboard();
  if (state.view === "early-warning") return renderEarlyWarning();
  if (state.view === "materials") return renderMaterials();
  if (state.view === "users") return renderAdminUsers();
  if (state.view === "quizzes") return renderAdminQuizzes();
  if (state.view === "activity") return renderAdminActivity();
  if (state.view === "complaints") return renderComplaints();
  if (state.view === "discussion") return renderDiscussion();
  if (state.view === "settings") return renderAdminSettings();
  return renderAdminOverview();
}

function renderAdminOverview() {
  const d = state.data;
  const recent = d.logs.slice(0, 8);
  return `
    ${pageHead("Administrator", "Overview", "Manage access, classes and the health of the portal.",
      `<button type="button" class="btn btn-primary" data-action="open-create-user">Add account</button>`)}
    <div class="stat-grid">
      ${statCard("Students", d.stats.students)}
      ${statCard("Teachers", d.stats.teachers)}
      ${statCard("Classes", d.stats.classes)}
      ${statCard("Bank questions", d.stats.questions, "Across every class and teacher")}
      ${statCard("Portal average", `${d.stats.average}%`, "Across submitted attempts")}
      ${statCard("Open quizzes", d.stats.openQuizzes)}
      ${statCard("Pending approval", d.stats.pendingApproval, "Teacher quizzes awaiting review")}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Recent activity</h2>
          <button type="button" class="btn btn-sm btn-ghost" data-action="nav" data-view="activity">View all</button>
        </div>
        ${recent.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Actor</th><th>Action</th><th>When</th></tr></thead>
              <tbody>
                ${recent.map(log => `
                  <tr>
                    <td>${esc(log.actorName)}</td>
                    <td>${esc(log.action)}</td>
                    <td class="nowrap">${esc(fmtDate(log.createdAt))}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>` : emptyState("No activity yet", "Administrative actions will appear here.")}
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Classes</h2>
          <button type="button" class="btn btn-sm btn-ghost" data-action="nav" data-view="classes">Manage</button>
        </div>
        ${d.classes.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Class</th><th>Students</th><th>Quizzes</th></tr></thead>
              <tbody>
                ${d.classes.map(cls => `
                  <tr>
                    <td><strong>${esc(cls.name)}</strong></td>
                    <td>${esc(cls.studentCount)}</td>
                    <td>${esc(cls.quizCount)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>` : emptyState("No classes yet", "Create a class before adding students.", { label: "Create a class", action: "nav", view: "classes" })}
      </section>
    </div>`;
}

/** Rows shown in the Users screen: server search results when a search ran. */
function adminUsersShown() {
  if (state.userSearch.results) return state.userSearch.results;
  const term = state.userSearch.q.trim().toLowerCase();
  return state.data.users.filter(user => {
    if (state.userSearch.classId && Number(user.classId) !== Number(state.userSearch.classId)) return false;
    if (!term) return true;
    return [user.name, user.username, user.className]
      .some(value => String(value || "").toLowerCase().includes(term));
  });
}

function adminClassOptions(selected) {
  return state.data.classes.map(cls =>
    `<option value="${cls.id}" ${Number(selected) === Number(cls.id) ? "selected" : ""}>${esc(cls.name)}</option>`
  ).join("");
}

function renderAdminUsers() {
  const users = adminUsersShown();
  return `
    ${pageHead("Access control", "Users", "Every account is individual. Temporary passwords must be changed at first sign-in.",
      `<a class="btn" href="/api/admin/students/template.xlsx">Student template</a>
       <button type="button" class="btn btn-primary" data-action="open-create-user">Add account</button>`)}
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Find an account</h2></div>
      <div class="panel-body">
        <form class="inline-form" data-form="search-users">
          <div class="field">
            <label for="user-search-q">Name or username</label>
            <input id="user-search-q" name="q" type="search" maxlength="120" placeholder="e.g. Ama Mensah" value="${esc(state.userSearch.q)}">
          </div>
          <div class="field">
            <label for="user-search-class">Class</label>
            <select id="user-search-class" name="classId">
              <option value="">All classes</option>
              ${adminClassOptions(state.userSearch.classId)}
            </select>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <button type="submit" class="btn btn-primary">Search</button>
          <button type="button" class="btn" data-action="clear-user-search">Clear</button>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">Bulk add students from Excel</h2></div>
      <div class="panel-body">
        <form class="form" data-form="import-students">
          <div class="form-row">
            <div class="field">
              <label for="student-import-file">Excel file (.xlsx)</label>
              <input id="student-import-file" name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required>
            </div>
            <div class="field">
              <span class="field-label">Generated credentials</span>
              <p class="form-note">Username defaults to <strong>firstname.lastname</strong>; each student receives a random temporary password. Students must reset it at first sign-in.</p>
            </div>
          </div>
          <p class="form-note">Required columns: First name, Last name, Class. Username is optional. Download the template above to share with students.</p>
          <p class="form-error" data-form-error role="alert"></p>
          <div><button type="submit" class="btn btn-primary">Upload students</button></div>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head">
        <h2 class="panel-title">${esc(users.length)} account${users.length === 1 ? "" : "s"}</h2>
        <span class="pill">Admin accounts are managed from the server</span>
      </div>
      ${users.length ? `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Role</th><th>Class</th><th>Subjects</th><th>Status</th><th>Last sign-in</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${users.map(user => {
                const status = user.active ? badge("Active", "ok") : badge("Suspended", "danger");
                const temp = user.mustChangePassword ? ` ${badge("Temp password", "warn")}` : "";
                let actions = `<span class="pill">Command line</span>`;
                if (user.role !== "admin") {
                  actions = `
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm btn-ghost" data-action="open-rename-user" data-id="${user.id}">Edit name</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="reset-password" data-id="${user.id}">Reset password</button>
                      <button type="button" class="btn btn-sm ${user.active ? "btn-danger" : "btn-success"}" data-action="toggle-user" data-id="${user.id}">${user.active ? "Suspend" : "Activate"}</button>
                      ${user.role === "student" ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-move-user" data-id="${user.id}">Move class</button>` : ""}
                      ${user.role === "teacher" ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-assign-classes" data-id="${user.id}">Assign classes</button>` : ""}
                      ${user.role === "teacher" ? `<button type="button" class="btn btn-sm btn-ghost" data-action="open-assign-subjects" data-id="${user.id}">Assign subjects</button>` : ""}
                      <button type="button" class="btn btn-sm btn-ghost" data-action="delete-user" data-id="${user.id}">Delete</button>
                    </div>`;
                }
                return `
                  <tr>
                    <td>
                      <strong>${esc(user.name)}</strong>
                      <span class="cell-sub">${esc(user.username)}</span>
                    </td>
                    <td>${badge(ROLE_LABEL[user.role] || user.role, user.role === "admin" ? "brand" : "neutral")}</td>
                    <td>${esc(user.className || "—")}</td>
                    <td>${user.subjectNames && user.subjectNames.length
                      ? user.subjectNames.map(name => badge(name, "brand")).join(" ")
                      : esc("—")}</td>
                    <td>${status}${temp}</td>
                    <td class="nowrap">${esc(fmtDate(user.lastLoginAt))}</td>
                    <td>${actions}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No accounts yet", "Add a teacher or student account to get started.", { label: "Add account", action: "open-create-user" })}
    </section>`;
}

function renderAdminSubjects() {
  const subjects = availableSubjects();
  return `
    ${pageHead("Question bank", "Subjects", "Subjects keep teacher banks and quizzes separate. Renaming a subject never breaks existing questions.",
      `<button type="button" class="btn btn-primary" data-action="open-create-subject">Add subject</button>`)}
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">${esc(subjects.length)} subject${subjects.length === 1 ? "" : "s"}</h2></div>
      ${subjects.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Subject</th><th>Teachers</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              ${subjects.map(subject => {
                const teachers = state.data.users.filter(user =>
                  user.role === "teacher" && (user.subjectIds || []).map(Number).includes(Number(subject.id))
                );
                return `
                  <tr>
                    <td><strong>${esc(subject.name)}</strong></td>
                    <td>${esc(teachers.map(user => user.name).join(", ") || "—")}</td>
                    <td class="nowrap">${esc(fmtDate(subject.createdAt))}</td>
                    <td>
                      <div class="row-actions">
                        <button type="button" class="btn btn-sm btn-ghost" data-action="open-rename-subject" data-id="${subject.id}">Rename</button>
                        <button type="button" class="btn btn-sm btn-danger" data-action="delete-subject" data-id="${subject.id}">Delete</button>
                      </div>
                    </td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No subjects yet", "Add a subject before creating questions or assigning teachers.", { label: "Create a subject", action: "nav", view: "subjects" })}
    </section>`;
}

function renderAdminQuizzes() {
  const quizzes = state.data.quizzes || [];
  const s = state.data.settings;
  return `
    ${pageHead("Governance", "Quizzes", "Review teacher-created quizzes, approvals and published availability.",
      `<button type="button" class="btn" data-action="nav" data-view="settings">Quiz rules</button>`)}
    <div class="notice">Teacher quizzes${s.requireApproval ? " require your approval before students can see them" : " open automatically unless you close them"}. Duration and question counts are limited to ${esc(s.minQuizMinutes)}–${esc(s.maxQuizMinutes)} minutes and ${esc(s.minQuestions)}–${esc(s.maxQuestions)} questions.</div>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(quizzes.length)} quiz${quizzes.length === 1 ? "" : "zes"}</h2></div>
      ${quizzes.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Quiz</th><th>Teacher</th><th>Subject</th><th>Class</th><th>Questions</th><th>Schedule</th><th>Approval</th><th>Practice</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${quizzes.map(quiz => `
                <tr>
                  <td><strong>${esc(quiz.title)}</strong><span class="cell-sub">${esc(fmtDate(quiz.createdAt))}</span></td>
                  <td>${esc(quiz.teacherName)}</td>
                  <td>${esc(quiz.subjectName)}</td>
                  <td>${esc(quiz.className || "—")}</td>
                  <td>${esc(quiz.questionCount)}</td>
                  <td class="schedule-cell">${esc(scheduleText(quiz))}</td>
                  <td>${quiz.approved ? badge("Approved", "ok") : badge("Pending", "warn")}</td>
                  <td>${quiz.allowPractice !== false ? badge("On", "brand") : badge("Off", "neutral")}</td>
                  <td>${canDeleteQuiz(quiz) ? badge("Closed", "neutral") : badge("Open", "ok")}</td>
                  <td>
                    <div class="row-actions">
                      ${quiz.approved
                        ? `<button type="button" class="btn btn-sm btn-ghost" data-action="unapprove-quiz" data-id="${quiz.id}">Return</button>`
                        : `<button type="button" class="btn btn-sm btn-success" data-action="approve-quiz" data-id="${quiz.id}">Approve</button>`}
                      <button type="button" class="btn btn-sm btn-ghost" data-action="admin-toggle-quiz" data-id="${quiz.id}">${quiz.isOpen ? "Close" : "Open"}</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="admin-toggle-practice" data-id="${quiz.id}">${quiz.allowPractice !== false ? "Disable practice" : "Enable practice"}</button>
                      <button type="button" class="btn btn-sm btn-danger" data-action="admin-delete-quiz" data-id="${quiz.id}" ${quizDeleteAttrs(quiz)}>Delete</button>
                    </div>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No quizzes yet", "Teacher-created quizzes will appear here for review.")}
      <p class="form-note mt-1">Only closed quizzes can be deleted. Deleting hides the quiz from students but keeps its submissions and results.</p>
    </section>`;
}

function adminClassesShown() {
  if (state.classSearch.results) return state.classSearch.results;
  const term = state.classSearch.q.trim().toLowerCase();
  if (!term) return state.data.classes;
  return state.data.classes.filter(cls => String(cls.name || "").toLowerCase().includes(term));
}

function renderAdminClasses() {
  const classes = adminClassesShown();
  return `
    ${pageHead("Structure", "Classes", "Each class is a batch of students. Add or remove students from a class, and search classes by name.")}
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Find a class</h2></div>
      <div class="panel-body">
        <form class="inline-form" data-form="search-classes">
          <div class="field">
            <label for="class-search-q">Class name</label>
            <input id="class-search-q" name="q" type="search" maxlength="120" placeholder="e.g. Basic 8" value="${esc(state.classSearch.q)}">
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <button type="submit" class="btn btn-primary">Search</button>
          <button type="button" class="btn" data-action="clear-class-search">Clear</button>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">Add a class</h2></div>
      <div class="panel-body">
        <form class="inline-form" data-form="create-class">
          <div class="field">
            <label for="new-class-name">Class name</label>
            <input id="new-class-name" name="name" type="text" maxlength="80" placeholder="e.g. Basic 8A" required>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <button type="submit" class="btn btn-primary">Add class</button>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(classes.length)} class${classes.length === 1 ? "" : "es"}</h2></div>
      ${classes.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Class</th><th>Students</th><th>Quizzes</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              ${classes.map(cls => `
                <tr>
                  <td><strong>${esc(cls.name)}</strong></td>
                  <td>${esc(cls.studentCount)}</td>
                  <td>${esc(cls.quizCount === undefined ? "—" : cls.quizCount)}</td>
                  <td class="nowrap">${esc(fmtDate(cls.createdAt))}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm btn-ghost" data-action="open-class-members" data-id="${cls.id}">Students</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="open-rename-class" data-id="${cls.id}">Rename</button>
                      <button type="button" class="btn btn-sm btn-danger" data-action="delete-class" data-id="${cls.id}">Delete</button>
                    </div>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No classes yet", "Add the first class above.")}
    </section>`;
}

function renderAdminActivity() {
  const logs = state.data.logs;
  return `
    ${pageHead("Audit trail", "Activity", "The most recent actions recorded by the portal.")}
    <section class="panel">
      ${logs.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Actor</th><th>Action</th><th>When</th></tr></thead>
            <tbody>
              ${logs.map(log => `
                <tr>
                  <td>${esc(log.actorName)}</td>
                  <td>${esc(log.action)}</td>
                  <td class="nowrap">${esc(fmtDate(log.createdAt))}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No activity yet", "Actions will be recorded here as the portal is used.")}
    </section>`;
}

function renderAdminSettings() {
  const s = state.data.settings;
  const rule = (name, label, checked, description) => `
    <label class="check-item">
      <input type="checkbox" name="${name}" ${checked ? "checked" : ""}>
      <span><strong>${esc(label)}</strong><small>${esc(description)}</small></span>
    </label>`;
  return `
    ${pageHead("Configuration", "Settings", "One place for every quiz limit, approval rule and student-facing policy.")}
    <form class="form" data-form="settings">
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Duration and questions</h2></div>
          <div class="panel-body form-grid two">
            <div class="field">
              <label for="min-minutes">Minimum duration (minutes)</label>
              <input id="min-minutes" name="minQuizMinutes" type="number" min="1" max="240" value="${esc(s.minQuizMinutes)}" required>
            </div>
            <div class="field">
              <label for="default-minutes">Default duration (minutes)</label>
              <input id="default-minutes" name="defaultQuizMinutes" type="number" min="1" max="240" value="${esc(s.defaultQuizMinutes)}" required>
            </div>
            <div class="field">
              <label for="max-minutes">Maximum duration (minutes)</label>
              <input id="max-minutes" name="maxQuizMinutes" type="number" min="1" max="240" value="${esc(s.maxQuizMinutes)}" required>
            </div>
            <div class="field">
              <label for="min-questions">Minimum questions per quiz</label>
              <input id="min-questions" name="minQuestions" type="number" min="1" max="200" value="${esc(s.minQuestions)}" required>
            </div>
            <div class="field">
              <label for="max-questions">Maximum questions per quiz</label>
              <input id="max-questions" name="maxQuestions" type="number" min="1" max="200" value="${esc(s.maxQuestions)}" required>
            </div>
            <div class="field">
              <label for="pass-mark">Pass mark (%)</label>
              <input id="pass-mark" name="passMark" type="number" min="1" max="100" value="${esc(s.passMark)}" required>
            </div>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Early-warning thresholds</h2></div>
          <div class="panel-body form-grid two">
            <div class="field">
              <label for="at-risk-drop">Falling-score drop (points)</label>
              <input id="at-risk-drop" name="atRiskDropPoints" type="number" min="1" max="100" value="${esc(s.atRiskDropPoints ?? 10)}" required>
              <p class="form-note">Flag a student when the latest score falls by at least this many points.</p>
            </div>
            <div class="field">
              <label for="at-risk-min">Minimum assessments for trend</label>
              <input id="at-risk-min" name="atRiskMinAssessments" type="number" min="2" max="10" value="${esc(s.atRiskMinAssessments ?? 2)}" required>
              <p class="form-note">How many submissions are needed before a falling-trend flag can appear.</p>
            </div>
            <div class="field">
              <label for="at-risk-att">Attendance threshold (%)</label>
              <input id="at-risk-att" name="atRiskAttendancePercent" type="number" min="1" max="100" value="${esc(s.atRiskAttendancePercent ?? 75)}" required>
              <p class="form-note">Flag when recorded attendance falls below this percentage.</p>
            </div>
            <div class="field">
              <span class="label">Pass mark rule</span>
              <p class="form-note">The existing pass mark is also used as the "below pass mark" early-warning rule.</p>
            </div>
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Publishing and students</h2></div>
          <div class="panel-body stack">
            ${rule("requireApproval", "Require approval before students see a quiz", s.requireApproval, "New teacher quizzes stay hidden until you approve them.")}
            ${rule("showSolutions", "Show worked solutions to students", s.showSolutions, "When off, answer keys and solutions are hidden from student result views.")}
            ${rule("allowRetakes", "Allow retakes", s.allowRetakes, "When off, a student can submit each quiz only once.")}
            <div class="field">
              <label for="max-attempts">Maximum attempts per quiz (0 = unlimited)</label>
              <input id="max-attempts" name="maxAttempts" type="number" min="0" max="50" value="${esc(s.maxAttempts)}" required>
            </div>
          </div>
        </section>
      </div>
      <section class="panel mt-1">
        <div class="panel-head"><h2 class="panel-title">Administrator accounts</h2></div>
        <div class="panel-body stack">
          <p class="small">Administrator accounts are created only on the server with <strong>npm run create-admin</strong>. They cannot be created, suspended or password-reset from this screen.</p>
          <div class="notice warn">This protects the highest level of access. Keep administrator credentials offline and share them with as few people as possible.</div>
        </div>
      </section>
      <p class="form-error mt-1" data-form-error role="alert"></p>
      <div class="mt-05"><button type="submit" class="btn btn-primary">Save settings</button></div>
    </form>`;
}

/* Teacher */

function renderTeacherView() {
  if (state.view === "questions") return renderQuestionBank();
  if (state.view === "quizzes") return renderTeacherQuizzes();
  if (state.view === "students") return renderTeacherStudents();
  if (state.view === "leaderboard") return renderLeaderboard();
  if (state.view === "early-warning") return renderEarlyWarning();
  if (state.view === "materials") return renderMaterials();
  if (state.view === "results") return renderTeacherResults();
  if (state.view === "submissions") return renderTeacherSubmissions();
  if (state.view === "announcements") return renderTeacherAnnouncements();
  if (state.view === "complaints") return renderComplaints();
  if (state.view === "discussion") return renderDiscussion();
  return renderTeacherOverview();
}

function renderTeacherOverview() {
  const d = state.data;
  const groups = groupSubmissionsByClass(d.submissions, 3);
  const hardest = d.hardestQuestion;
  return `
    ${pageHead("Teacher", "Overview", `Welcome, ${state.user.name}. Your subjects: ${availableSubjects().map(item => item.name).join(", ") || "not assigned"}.`,
      `<a class="btn" href="/api/teacher/students/template.xlsx">Student Excel template</a>
       <button type="button" class="btn" data-action="nav" data-view="questions">Add question</button>
       <button type="button" class="btn btn-primary" data-action="nav" data-view="quizzes">Create quiz</button>`)}
    <div class="stat-grid">
      ${statCard("Submissions", d.stats.submissions)}
      ${statCard("Average score", `${d.stats.average}%`)}
      ${statCard("Highest score", `${d.stats.highest}%`)}
      ${statCard("Question bank", d.questions.length)}
      ${statCard("Quizzes", d.quizzes.length)}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <h2 class="panel-title">Recent submissions by class</h2>
          <button type="button" class="btn btn-sm btn-ghost" data-action="nav" data-view="submissions">View all</button>
        </div>
        ${groups.length ? `
          <div class="class-submission-groups">
            ${groups.map(group => `
              <section class="class-submission-group">
                <div class="class-group-head">
                  <strong>${esc(group.name)}</strong>
                  ${badge(`${group.total} submission${group.total === 1 ? "" : "s"}`)}
                </div>
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Student</th><th>Quiz</th><th>Score</th><th>Submitted</th></tr></thead>
                    <tbody>
                      ${group.rows.map(item => `
                        <tr>
                          <td><strong>${esc(item.studentName)}</strong><span class="cell-sub">${esc(item.studentUsername)}</span></td>
                          <td>${esc(item.quizTitle)}</td>
                          <td><strong>${esc(item.pct)}%</strong><span class="cell-sub">${esc(item.score)}/${esc(item.total)}</span></td>
                          <td class="nowrap">${esc(fmtDate(item.submittedAt))}</td>
                        </tr>`).join("")}
                    </tbody>
                  </table>
                </div>
                ${group.total > group.rows.length
                  ? `<button type="button" class="link-btn class-group-more" data-action="nav" data-view="submissions">See all ${esc(group.total)} in ${esc(group.name)}</button>`
                  : ""}
              </section>`).join("")}
          </div>` : emptyState("No submissions yet", "Student attempts will appear here after they submit.")}
      </section>
      <div class="stack">
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Hardest question</h2></div>
          <div class="panel-body">
            ${hardest ? `
              <p class="small"><strong>${esc(hardest.quizTitle)}</strong></p>
              <p class="question-text mt-035">${esc(hardest.text)}</p>
              <p class="form-note mt-05">${esc(hardest.accuracy)}% correct across ${esc(hardest.attempts)} answer${hardest.attempts === 1 ? "" : "s"}.</p>` : emptyState("Not enough data yet", "Once students answer questions, the toughest one will appear here.")}
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Your open quizzes</h2></div>
          <div class="panel-body">
            ${d.quizzes.filter(quiz => quiz.isOpen).length ? `
              <div class="stack">
                ${d.quizzes.filter(quiz => quiz.isOpen).slice(0, 4).map(quiz => `
                  <div class="quiz-card">
                    <div class="quiz-card-head">
                      <h3>${esc(quiz.title)}</h3>
                      <span class="row-actions">
                        ${badge(quiz.windowState === "scheduled" ? "Scheduled" : quiz.windowState === "expired" ? "Ended" : "Open",
                          quiz.windowState === "scheduled" ? "brand" : quiz.windowState === "expired" ? "neutral" : "ok")}
                        ${quiz.shuffleQuestions ? badge("Shuffled", "brand") : ""}
                      </span>
                    </div>
                    <p class="quiz-meta"><span>${esc(quiz.subjectName || subjectName(quiz.subjectId))}</span><span>${esc(quiz.className)}</span><span>${esc(quiz.questionCount)} questions</span><span>${esc(quiz.minutes)} min</span></p>
                    <div class="quiz-actions">
                      <button type="button" class="btn btn-sm" data-action="view-quiz-results" data-id="${quiz.id}">Results</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-quiz" data-id="${quiz.id}">Close quiz</button>
                    </div>
                  </div>`).join("")}
              </div>` : emptyState("No open quizzes", "Open a quiz when you are ready for students to attempt it.")}
          </div>
        </section>
      </div>
    </div>`;
}

function renderQuestionBank() {
  const d = state.data;
  const adminView = state.user.role === "admin";
  const filters = state.questionFilters;
  const questions = filteredBankQuestions();
  const groups = groupQuestionsByClassAndSubject(questions);
  const totalQuestions = (d.questions || []).length;
  const classOptions = d.classes.map(cls =>
    `<option value="${cls.id}" ${String(filters.classId) === String(cls.id) ? "selected" : ""}>${esc(cls.name)}</option>`
  ).join("");
  const subjectOptions = d.subjects.map(subject =>
    `<option value="${subject.id}" ${String(filters.subjectId) === String(subject.id) ? "selected" : ""}>${esc(subject.name)}</option>`
  ).join("");

  return `
    ${pageHead(adminView ? "Question banks" : "Question bank", "Questions",
      adminView
        ? "Every class and teacher bank in one place. Clearing bank questions never changes published quizzes or student results."
        : "Each class has its own bank, grouped by subject. Published quizzes keep their own copies.",
      totalQuestions ? `
        <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-question-selection">Select all</button>
        ${adminView ? "" : `
          <button type="button" class="btn btn-sm" data-action="move-selected-questions" disabled>
            Move to class (<span data-question-selected-count>0</span>)
          </button>`}
        <button type="button" class="btn btn-sm btn-danger" data-action="delete-selected-questions" disabled>
          Delete selected <span data-question-selected-count>0</span>
        </button>
        <button type="button" class="btn btn-sm btn-danger" data-action="clear-question-bank">
          ${adminView ? "Clear all banks" : "Clear bank"}
        </button>` : "")}
    ${adminView ? `
      <div class="notice warn">
        Administrator view: deleting or clearing questions only removes bank entries. Quizzes already created, attempts and student results keep their own copies.
      </div>` : ""}
    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Find questions</h2>
        <span class="pill">Class · Subject · Search</span>
      </div>
      <div class="panel-body">
        <form class="inline-form" data-form="filter-questions">
          <label class="sr-only" for="question-bank-search">Search questions</label>
          <input id="question-bank-search" name="q" type="search" placeholder="Search by question, class or subject" value="${esc(filters.q)}" maxlength="120">
          <label class="sr-only" for="question-bank-class-filter">Class</label>
          <select id="question-bank-class-filter" name="classId">
            <option value="all" ${filters.classId === "all" ? "selected" : ""}>All classes</option>
            <option value="${UNASSIGNED_CLASS_KEY}" ${filters.classId === UNASSIGNED_CLASS_KEY ? "selected" : ""}>${UNASSIGNED_CLASS_LABEL}</option>
            ${classOptions}
          </select>
          <label class="sr-only" for="question-bank-subject-filter">Subject</label>
          <select id="question-bank-subject-filter" name="subjectId">
            <option value="all" ${filters.subjectId === "all" ? "selected" : ""}>All subjects</option>
            ${subjectOptions}
          </select>
          <button type="submit" class="btn btn-primary">Filter</button>
          <button type="button" class="btn" data-action="clear-question-filters">Clear</button>
        </form>
      </div>
    </section>
    ${adminView ? "" : `
    <section class="panel mt-1">
      <div class="panel-head">
        <h2 class="panel-title">Bulk upload questions</h2>
        <span class="pill">CSV · XLSX · JSON · TXT/MD</span>
      </div>
      <div class="panel-body">
        <form class="form" data-form="import-questions">
          <div class="form-row">
            <div class="field">
              <label for="question-import-class">Class</label>
              <select id="question-import-class" name="classId" required>
                ${d.classes.map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
              </select>
              <p class="form-note">Every uploaded question is saved to this class.</p>
            </div>
            <div class="field">
              <label for="question-import-subject">Default subject</label>
              <select id="question-import-subject" name="subjectId" required>
                ${availableSubjects().map(subject => `<option value="${subject.id}">${esc(subject.name)}</option>`).join("")}
              </select>
              <p class="form-note">Rows with a subject column must use one of your assigned subject names or numeric IDs. Blank subjects use this default.</p>
            </div>
            <div class="field">
              <label for="question-import-file">Question file</label>
              <input id="question-import-file" name="file" type="file" accept=".csv,.tsv,.xlsx,.json,.txt,.md" required>
              <p class="form-note">Up to 500 questions and 5 MB per upload.</p>
            </div>
          </div>
          <details class="notice">
            <summary class="field-label">Format guide</summary>
            <ul class="option-lines mt-06">
              <li class="option-line"><span><strong>CSV/XLSX:</strong> columns are question, optionA, optionB, optionC, optionD, answer, solution, subject (optional), diagram (optional).</span></li>
              <li class="option-line"><span><strong>JSON:</strong> an array of objects, or <code>{ "questions": [...] }</code>, with question, options, answer and solution.</span></li>
              <li class="option-line"><span><strong>TXT/MD:</strong> repeated blocks starting with <code>Question:</code>, followed by A/B/C/D lines, <code>Answer:</code> and <code>Solution:</code>.</span></li>
              <li class="option-line"><span>Answer may be A-D, 1-4, or the exact correct option text.</span></li>
              <li class="option-line"><span>Every question needs four different options and a worked solution of at least 8 words. Missing or weak explanations are rejected.</span></li>
              <li class="option-line"><span>Questions already in the same class and subject are skipped. Subjects are never created by an upload.</span></li>
            </ul>
          </details>
          <p class="form-note">Templates:
            <a href="/api/teacher/questions/template.csv">CSV</a> ·
            <a href="/api/teacher/questions/template.xlsx">XLSX</a> ·
            <a href="/api/teacher/questions/template.json">JSON</a> ·
            <a href="/api/teacher/questions/template.txt">TXT</a> ·
            <a href="/api/teacher/questions/template.md">MD</a>
          </p>
          <p class="form-error" data-form-error role="alert"></p>
          <div><button type="submit" class="btn btn-primary">Upload questions</button></div>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">Add a question</h2></div>
      <div class="panel-body">
        <form class="form" data-form="add-question">
          <div class="form-row">
            <div class="field">
              <label for="question-class">Class</label>
              <select id="question-class" name="classId" required>
                ${d.classes.map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="question-subject">Subject</label>
              <select id="question-subject" name="subjectId" required>
                ${availableSubjects().map(subject => `<option value="${subject.id}">${esc(subject.name)}</option>`).join("")}
              </select>
              <p class="form-note">You can only add questions to subjects assigned to you by the administrator.</p>
            </div>
          </div>
          <div class="field">
            <label for="question-text">Question</label>
            <textarea id="question-text" name="questionText" maxlength="4000" required placeholder="Write the question clearly."></textarea>
          </div>
          <div class="form-grid two">
            ${[0, 1, 2, 3].map(index => `
              <div class="field">
                <label for="option-${index}">Option ${letter(index)}</label>
                <input id="option-${index}" name="option${index}" type="text" maxlength="500" required>
              </div>`).join("")}
          </div>
          <div class="form-row">
            <div class="field">
              <label for="correct-index">Correct option</label>
              <select id="correct-index" name="correctIndex" required>
                ${[0, 1, 2, 3].map(index => `<option value="${index}">Option ${letter(index)}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Note</span>
              <p class="form-note">Correct answers are never sent to students before an exam is submitted.</p>
            </div>
          </div>
          <div class="field">
            <label for="solution-text">Worked solution</label>
            <textarea id="solution-text" name="solution" maxlength="8000" required placeholder="Explain how to arrive at the correct answer."></textarea>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <div><button type="submit" class="btn btn-primary">Add question</button></div>
        </form>
      </div>
    </section>`}
    <section class="panel mt-1">
      <div class="panel-head">
        <h2 class="panel-title">${esc(questions.length)} question${questions.length === 1 ? "" : "s"} in ${esc(groups.length)} class group${groups.length === 1 ? "" : "s"}</h2>
      </div>
      ${questions.length ? groups.map(classGroup => `
        <section class="question-class-group">
          <div class="question-class-head">
            <h3>${esc(classGroup.name)}</h3>
            ${badge(`${classGroup.count} question${classGroup.count === 1 ? "" : "s"}`)}
          </div>
          ${classGroup.subjects.map(group => `
            <section class="question-group">
              <div class="question-group-head">
                <h3>${esc(group.subject)}</h3>
                ${badge(`${group.questions.length} question${group.questions.length === 1 ? "" : "s"}`)}
              </div>
              ${group.questions.map(question => `
                <article class="question-preview">
                  <div class="question-preview-head">
                    <div class="question-preview-title">
                      <label class="question-select">
                        <input type="checkbox" data-question-select value="${question.id}" aria-label="Select question ${question.id} for bulk actions">
                      </label>
                      <div>
                        <h3>${esc(question.text)}</h3>
                        <span class="cell-sub">Added ${esc(fmtDate(question.createdAt))}${question.creatorName ? ` · ${esc(question.creatorName)}` : ""}</span>
                      </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger" data-action="delete-question" data-id="${question.id}">Delete</button>
                  </div>
                  ${diagramHtml(question.diagramSvg)}
                  <ul class="option-lines">
                    ${question.options.map((option, index) => `
                      <li class="option-line ${index === question.correctIndex ? "correct" : ""}">
                        <strong>${letter(index)}</strong><span>${esc(option)}</span>
                      </li>`).join("")}
                  </ul>
                  <div class="solution-box"><strong>Worked solution</strong>${esc(question.solution)}</div>
                </article>`).join("")}
            </section>`).join("")}
        </section>`).join("") : emptyState(
          d.questions.length ? "No matching questions" : "No questions yet",
          d.questions.length
            ? "Try another class, subject or search term."
            : adminView
              ? "Teachers have not added any questions yet."
              : "Add a question above to start building your bank."
        )}
    </section>`;
}

function renderTeacherQuizzes() {
  const d = state.data;
  const defaultMinutes = d.settings.defaultQuizMinutes;
  const groups = groupQuestionsBySubject(d.questions);
  return `
    ${pageHead("Assessments", "Quizzes", "Publishing copies the selected questions into the quiz and opens it to the class.")}
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Create a quiz</h2></div>
      <div class="panel-body">
        ${d.questions.length ? `
          <form class="form" data-form="create-quiz">
            <div class="form-row">
              <div class="field">
                <label for="quiz-title">Quiz title</label>
                <input id="quiz-title" name="title" type="text" maxlength="160" required>
              </div>
              <div class="field">
                <label for="quiz-class">Class</label>
                <select id="quiz-class" name="classId" required>
                  ${d.classes.map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="quiz-subject">Subject</label>
                <select id="quiz-subject" name="subjectId" required>
                  ${availableSubjects().map(subject => `<option value="${subject.id}">${esc(subject.name)}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label for="quiz-minutes">Duration (minutes)</label>
                <input id="quiz-minutes" name="minutes" type="number" min="${esc(d.settings.minQuizMinutes)}" max="${esc(d.settings.maxQuizMinutes)}" value="${esc(defaultMinutes)}" required>
              </div>
              <div class="field">
                <span class="field-label">Availability</span>
                <p class="form-note">Allowed: ${esc(d.settings.minQuizMinutes)}–${esc(d.settings.maxQuizMinutes)} minutes and ${esc(d.settings.minQuestions)}–${esc(d.settings.maxQuestions)} questions.${d.settings.requireApproval ? " An administrator must approve this quiz before students see it." : " The quiz opens immediately."}</p>
              </div>
            </div>
            <div class="form-row">
              <div class="field">
                <label for="quiz-start">Begin (optional)</label>
                <input id="quiz-start" name="startAt" type="datetime-local">
                <p class="form-note">Leave blank to open as soon as the quiz is approved.</p>
              </div>
              <div class="field">
                <label for="quiz-end">End (optional)</label>
                <input id="quiz-end" name="endAt" type="datetime-local">
                <p class="form-note">Leave blank to keep the quiz open indefinitely.</p>
              </div>
            </div>
            <div class="field">
              <label class="check-item">
                <input type="checkbox" name="shuffleQuestions">
                <span>
                  <strong>Shuffle question order for each student</strong>
                  <small>Students see the same questions in a different order, making copying harder.</small>
                </span>
              </label>
            </div>
            <div class="field">
              <label class="check-item">
                <input type="checkbox" name="allowPractice" checked>
                <span>
                  <strong>Allow practice mode</strong>
                  <small>Students can try this quiz untimed with instant feedback. You can turn this off later.</small>
                </span>
              </label>
            </div>
            <div class="field">
              <div class="field-label-row">
                <span class="field-label">Questions</span>
                <button type="button" class="link-btn" data-action="toggle-all-questions">Select all</button>
              </div>
              <p class="form-note">Only questions for the selected class and subject are available. Unassigned questions can be used by every class.</p>
              <div class="checkbox-groups">
                ${groups.map(group => `
                  <section class="check-group" data-subject-id="${group.questions[0] && group.questions[0].subjectId || ""}">
                    <div class="check-group-head">
                      <strong>${esc(group.subject)}</strong>
                      <span class="cell-sub">${esc(group.questions.length)} question${group.questions.length === 1 ? "" : "s"}</span>
                    </div>
                    <div class="checkbox-grid">
                      ${group.questions.map(question => `
                        <label class="check-item">
                          <input type="checkbox" name="questionIds" value="${question.id}" data-subject-id="${question.subjectId || ""}" data-class-id="${questionClassId(question) || ""}">
                          <span>
                            <strong>${esc(question.text)}</strong>
                            <small>${esc(question.options.length)} options</small>
                            <small>${esc(questionClassName(question))}</small>
                          </span>
                        </label>`).join("")}
                    </div>
                  </section>`).join("")}
              </div>
            </div>
            <p class="form-error" data-form-error role="alert"></p>
            <div><button type="submit" class="btn btn-primary">Create quiz</button></div>
          </form>` : `
          <div class="empty">
            <span class="empty-mark">?</span>
            <h3>Add questions first</h3>
            <p>A quiz needs at least one question from your bank.</p>
            <button type="button" class="btn btn-primary" data-action="nav" data-view="questions">Go to question bank</button>
          </div>`}
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(d.quizzes.length)} quiz${d.quizzes.length === 1 ? "" : "zes"}</h2></div>
      ${d.quizzes.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Quiz</th><th>Subject</th><th>Class</th><th>Questions</th><th>Duration</th><th>Schedule</th><th>Order</th><th>Practice</th><th>Approval</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
            <tbody>
              ${d.quizzes.map(quiz => `
                <tr>
                  <td><strong>${esc(quiz.title)}</strong></td>
                  <td>${esc(quiz.subjectName || subjectName(quiz.subjectId))}</td>
                  <td>${esc(quiz.className)}</td>
                  <td>${esc(quiz.questionCount)}</td>
                  <td>${esc(quiz.minutes)} min</td>
                  <td class="schedule-cell">${esc(scheduleText(quiz))}</td>
                  <td>${quiz.shuffleQuestions ? badge("Shuffled", "brand") : badge("Fixed", "neutral")}</td>
                  <td>${quiz.allowPractice !== false ? badge("On", "brand") : badge("Off", "neutral")}</td>
                  <td>${quiz.approved ? badge("Approved", "ok") : badge("Pending", "warn")}</td>
                  <td>${canDeleteQuiz(quiz) ? badge("Closed", "neutral") : badge("Open", "ok")}</td>
                  <td class="nowrap">${esc(fmtDate(quiz.createdAt))}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn-sm" data-action="view-quiz-results" data-id="${quiz.id}">Results</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-quiz" data-id="${quiz.id}">${quiz.isOpen ? "Close" : "Open"}</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-shuffle" data-id="${quiz.id}">${quiz.shuffleQuestions ? "Fixed order" : "Shuffle"}</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-practice" data-id="${quiz.id}">${quiz.allowPractice !== false ? "Disable practice" : "Enable practice"}</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-action="edit-schedule" data-id="${quiz.id}">Schedule</button>
                      <button type="button" class="btn btn-sm btn-danger" data-action="delete-quiz" data-id="${quiz.id}" ${quizDeleteAttrs(quiz)}>Delete</button>
                    </div>
                  </td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No quizzes yet", "Create a quiz from the form above.")}
      <p class="form-note mt-1">Only closed quizzes can be deleted. Deleting hides the quiz from students but keeps its submissions and results.</p>
    </section>`;
}

function renderTeacherStudents() {
  const students = state.data.students || [];
  const classes = state.data.manageableClasses || state.data.classes || [];
  const grouped = classes
    .filter(cls => students.some(student => Number(student.classId) === Number(cls.id)))
    .map(cls => ({
      cls,
      students: students.filter(student => Number(student.classId) === Number(cls.id))
    }));
  const unassigned = students.filter(student => !student.classId);
  return `
    ${pageHead("Roster", "Students", "Move a student between classes. Results stay attached to their attempts.",
      `<a class="btn" href="/api/teacher/students/template.xlsx">Student Excel template</a>`)}
    <div class="grid-2">
      ${grouped.map(group => `
        <section class="panel">
          <div class="panel-head">
            <h2 class="panel-title">${esc(group.cls.name)}</h2>
            ${badge(`${group.students.length} student${group.students.length === 1 ? "" : "s"}`)}
          </div>
          ${group.students.length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  ${group.students.map(student => `
                    <tr>
                      <td><strong>${esc(student.name)}</strong><span class="cell-sub">${esc(student.username)}</span></td>
                      <td>${student.active ? badge("Active", "ok") : badge("Suspended", "danger")}</td>
                      <td><button type="button" class="btn btn-sm btn-ghost" data-action="open-move-student" data-id="${student.id}">Move class</button></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>` : emptyState("No students", "Students assigned to this class will appear here.")}
        </section>`).join("")}
      ${unassigned.length ? `
        <section class="panel">
          <div class="panel-head"><h2 class="panel-title">Unassigned</h2></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Actions</th></tr></thead>
              <tbody>
                ${unassigned.map(student => `
                  <tr>
                    <td><strong>${esc(student.name)}</strong></td>
                    <td><button type="button" class="btn btn-sm btn-ghost" data-action="open-move-student" data-id="${student.id}">Assign class</button></td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>` : ""}
    </div>`;
}

function renderTeacherResults() {
  const d = state.data;
  if (!state.results || !state.resultsQuizId) {
    return `
      ${pageHead("Performance", "Results", "Choose a quiz to inspect class performance.")}
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Your quizzes</h2></div>
        <div class="panel-body">
          ${d.quizzes.length ? `
            <div class="quiz-grid">
              ${d.quizzes.map(quiz => `
                <article class="quiz-card">
                  <div class="quiz-card-head">
                    <h3>${esc(quiz.title)}</h3>
                    ${quiz.isOpen ? badge("Open", "ok") : badge("Closed", "neutral")}
                  </div>
                  <p class="quiz-meta"><span>${esc(quiz.className)}</span><span>${esc(quiz.questionCount)} questions</span><span>${esc(quiz.minutes)} min</span></p>
                  <div class="quiz-actions">
                    <button type="button" class="btn btn-primary btn-sm" data-action="view-quiz-results" data-id="${quiz.id}">View results</button>
                  </div>
                </article>`).join("")}
            </div>` : emptyState("No quizzes yet", "Create a quiz before reviewing results.")}
          <p class="form-note mt-1">Archived quizzes are hidden from this list. Their submissions remain available under Submissions.</p>
        </div>
      </section>`;
  }

  const result = state.results;
  const quiz = result.quiz;
  const attempted = result.students.filter(student => student.bestPct !== null);
  return `
    ${pageHead("Performance", quiz.title, `${quiz.className} · ${quiz.minutes} minute quiz · ${quiz.isOpen ? "Open" : "Closed"}`,
      `<button type="button" class="btn" data-action="nav" data-view="quizzes">Back to quizzes</button>
       <a class="btn btn-primary" href="/api/teacher/quizzes/${Number(quiz.id)}/results.csv">Download CSV</a>`)}
    <div class="stat-grid">
      ${statCard("Assigned", result.kpis.assigned)}
      ${statCard("Completed", result.kpis.completed)}
      ${statCard("Average", `${result.kpis.average}%`, "Best attempt per student")}
      ${statCard("Highest", `${result.kpis.highest}%`)}
      ${statCard("Lowest", `${result.kpis.lowest}%`)}
    </div>
    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Students</h2></div>
        ${result.students.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Index number</th><th>Attempts</th><th>Best</th><th>Last attempt</th><th></th></tr></thead>
              <tbody>
                ${result.students.map(student => `
                  <tr>
                    <td><strong>${esc(student.name)}</strong></td>
                    <td>${esc(student.username)}</td>
                    <td>${esc(student.attempts)}</td>
                    <td>${student.bestPct === null
                      ? `<span class="muted">—</span>`
                      : `<strong>${esc(student.bestPct)}%</strong><span class="cell-sub">${esc(student.bestScore)}/${esc(student.bestTotal)} · ${esc(student.bestMode)}</span>`}</td>
                    <td class="nowrap">${esc(fmtDate(student.lastAttemptAt))}</td>
                    <td>${student.bestSubmissionId
                      ? `<button type="button" class="btn btn-sm btn-ghost" data-action="inspect-submission" data-id="${student.bestSubmissionId}">Inspect</button>`
                      : `<span class="muted small">${esc(student.status)}</span>`}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>` : emptyState("No students in this class", "Assign students to the class before reviewing results.")}
      </section>
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Question accuracy</h2></div>
        <div class="panel-body">
          ${result.accuracy.length ? `
            <div class="accuracy-list">
              ${result.accuracy.map(item => `
                <div class="accuracy-item">
                  <div class="accuracy-head">
                    <span><strong>Q${esc(item.position + 1)}.</strong> ${esc(item.text)}</span>
                    <span>${esc(item.accuracy)}%</span>
                  </div>
                  <progress max="100" value="${Number(item.accuracy)}"></progress>
                  <span class="form-note">${esc(subjectOf(item))} &middot; ${esc(item.correct)} correct of ${esc(item.attempts)} answer${item.attempts === 1 ? "" : "s"}</span>
                </div>`).join("")}
            </div>` : emptyState("No answers yet", "Accuracy appears after students submit attempts.")}
          ${attempted.length ? "" : `<p class="form-note mt-08">No student has submitted this quiz yet.</p>`}
        </div>
      </section>
    </div>`;
}

function renderTeacherSubmissions() {
  const groups = groupSubmissionsByClass(state.data.submissions);
  return `
    ${pageHead("Evidence", "Submissions", "Submissions are grouped by class so you can review each group's evidence together.")}
    ${groups.length ? `
      <div class="submission-groups">
        ${groups.map(group => `
          <section class="panel">
            <div class="panel-head">
              <h2 class="panel-title">${esc(group.name)}</h2>
              ${badge(`${group.total} submission${group.total === 1 ? "" : "s"}`)}
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Quiz</th><th>Mode</th><th>Score</th><th>Submitted</th><th></th></tr></thead>
                <tbody>
                  ${group.rows.map(item => `
                    <tr>
                      <td>
                        <strong>${esc(item.studentName)}</strong>
                        <span class="cell-sub">${esc(item.studentUsername)}</span>
                      </td>
                      <td>${esc(item.quizTitle)}</td>
                      <td>${badge(item.mode, item.mode === "Exam" ? "warn" : "brand")}</td>
                      <td><strong>${esc(item.pct)}%</strong><span class="cell-sub">${esc(item.score)}/${esc(item.total)}</span></td>
                      <td class="nowrap">${esc(fmtDate(item.submittedAt))}</td>
                      <td><button type="button" class="btn btn-sm btn-ghost" data-action="inspect-submission" data-id="${item.id}">Inspect</button></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </section>`).join("")}
      </div>` : emptyState("No submissions yet", "Student results will appear here after they submit.")}`;
}

function renderTeacherAnnouncements() {
  const announcements = state.data.announcements;
  return `
    ${pageHead("Communication", "Announcements", "Short notices appear on every student dashboard.")}
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Post an announcement</h2></div>
      <div class="panel-body">
        <form class="form" data-form="post-announcement">
          <div class="field">
            <label for="announcement-text">Message</label>
            <textarea id="announcement-text" name="text" maxlength="2000" required placeholder="e.g. Bring a calculator to tomorrow's lesson."></textarea>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <div><button type="submit" class="btn btn-primary">Post announcement</button></div>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(announcements.length)} announcement${announcements.length === 1 ? "" : "s"}</h2></div>
      ${announcements.length ? announcements.map(item => `
        <article class="question-preview">
          <div class="question-preview-head">
            <div>
              <h3>${esc(item.authorName)}</h3>
              <span class="cell-sub">${esc(fmtDate(item.createdAt))}</span>
            </div>
            ${item.authorId === state.user.id
              ? `<button type="button" class="btn btn-sm btn-danger" data-action="delete-announcement" data-id="${item.id}">Delete</button>`
              : ""}
          </div>
          <p class="small pre-line">${esc(item.text)}</p>
        </article>`).join("") : emptyState("No announcements yet", "Post a message for students using the form above.")}
    </section>`;
}

/* Complaints (admin, teacher and student) */

function complaintBadge(status) {
  if (status === "replied") return badge("Replied", "ok");
  if (status === "closed") return badge("Closed", "neutral");
  return badge("Open", "warn");
}

function renderComplaints() {
  const isAdmin = state.user.role === "admin";
  const complaints = state.complaints || [];
  const stats = state.complaintStats || {
    total: complaints.length,
    open: complaints.filter(item => item.status === "open").length,
    replied: complaints.filter(item => item.status === "replied").length,
    closed: complaints.filter(item => item.status === "closed").length
  };
  const filters = state.complaintFilters;

  return `
    ${pageHead(isAdmin ? "Support desk" : "Help desk", "Complaints", isAdmin
      ? "Review concerns from teachers and students, then reply in one place."
      : "Send a concern to your administrator and follow their reply here.")}
    <div class="stat-grid">
      ${statCard("Total", stats.total)}
      ${statCard("Open", stats.open, "", "gold")}
      ${statCard("Replied", stats.replied, "", "green")}
      ${statCard("Closed", stats.closed, "", "purple")}
    </div>
    ${isAdmin ? `
      <section class="panel mt-1">
        <div class="panel-head"><h2 class="panel-title">Filter complaints</h2></div>
        <div class="panel-body">
          <form class="inline-form" data-form="filter-complaints">
            <div class="field">
              <label for="complaint-search-q">Search</label>
              <input id="complaint-search-q" name="q" type="search" maxlength="120" placeholder="Subject, message or sender" value="${esc(filters.q)}">
            </div>
            <div class="field">
              <label for="complaint-status">Status</label>
              <select id="complaint-status" name="status">
                ${[["all", "All"], ["open", "Open"], ["replied", "Replied"], ["closed", "Closed"]]
                  .map(([value, label]) => `<option value="${value}" ${filters.status === value ? "selected" : ""}>${label}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="complaint-role">From</label>
              <select id="complaint-role" name="role">
                ${[["all", "Everyone"], ["teacher", "Teachers"], ["student", "Students"]]
                  .map(([value, label]) => `<option value="${value}" ${filters.role === value ? "selected" : ""}>${label}</option>`).join("")}
              </select>
            </div>
            <p class="form-error" data-form-error role="alert"></p>
            <button type="submit" class="btn btn-primary">Apply filter</button>
            <button type="button" class="btn" data-action="clear-complaint-filter">Clear</button>
          </form>
        </div>
      </section>` : `
      <section class="panel mt-1">
        <div class="panel-head"><h2 class="panel-title">Send a complaint</h2></div>
        <div class="panel-body">
          <form class="form" data-form="create-complaint">
            <div class="form-row">
              <div class="field">
                <label for="complaint-subject">Subject</label>
                <input id="complaint-subject" name="subject" type="text" maxlength="160" required placeholder="Brief summary of your concern">
              </div>
              <div class="field">
                <label for="complaint-category">Category</label>
                <select id="complaint-category" name="category">
                  <option value="academic">Academic</option>
                  <option value="technical">Technical</option>
                  <option value="facility">Facility</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="complaint-message">Your complaint</label>
              <textarea id="complaint-message" name="message" maxlength="4000" required placeholder="Describe what happened and how we can help."></textarea>
            </div>
            <p class="form-error" data-form-error role="alert"></p>
            <div><button type="submit" class="btn btn-primary">Submit complaint</button></div>
          </form>
        </div>
      </section>`}
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(complaints.length)} complaint${complaints.length === 1 ? "" : "s"}</h2></div>
      ${complaints.length ? complaints.map(item => `
        <article class="complaint-item">
          <div class="complaint-head">
            <div>
              <h3>${esc(item.subject)}</h3>
              <p class="cell-sub">${esc(item.senderName)} · ${esc(ROLE_LABEL[item.senderRole] || item.senderRole)}${item.senderClassName ? ` · ${esc(item.senderClassName)}` : ""} · ${esc(fmtDate(item.createdAt))}</p>
            </div>
            <div class="row-actions">
              ${complaintBadge(item.status)}
              ${isAdmin ? `
                <button type="button" class="btn btn-sm btn-ghost" data-action="open-reply-complaint" data-id="${item.id}">Reply</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-complaint-status" data-id="${item.id}" data-status="${item.status === "closed" ? "open" : "closed"}">${item.status === "closed" ? "Reopen" : "Close"}</button>` : ""}
            </div>
          </div>
          <p class="small pre-line">${esc(item.message)}</p>
          ${item.replies && item.replies.length ? `
            <div class="reply-list">
              ${item.replies.map(reply => `
                <div class="reply-card">
                  <p class="cell-sub">Reply from ${esc(reply.authorName)} · ${esc(fmtDate(reply.createdAt))}</p>
                  <p class="small pre-line">${esc(reply.message)}</p>
                </div>`).join("")}
            </div>` : `<p class="form-note">Your administrator has not replied yet.</p>`}
        </article>`).join("") : emptyState("No complaints yet", isAdmin
          ? "Teacher and student complaints will appear here."
          : "Use the form above if you need help from your administrator.")}
    </section>`;
}

function renderDiscussionReply(reply, thread) {
  const isStaff = ["admin", "teacher"].includes(state.user.role);
  return `
    <div class="reply-card discussion-reply ${reply.hidden ? "is-hidden" : ""}">
      <p class="cell-sub">${esc(reply.authorName)} · ${esc(ROLE_LABEL[reply.authorRole] || reply.authorRole)} · ${esc(fmtDate(reply.createdAt))}${reply.hidden ? " · Hidden by staff" : ""}</p>
      <p class="small pre-line">${esc(reply.body)}</p>
      <div class="row-actions">
        <button type="button" class="link-btn" data-action="report-discussion-post" data-id="${reply.id}" data-target="reply">Report</button>
        ${isStaff ? `<button type="button" class="link-btn" data-action="toggle-discussion-hidden" data-id="${reply.id}" data-target="reply" data-status="${reply.hidden ? "hidden" : "visible"}">${reply.hidden ? "Unhide" : "Hide"}</button>` : ""}
      </div>
    </div>`;
}

function renderDiscussionThread(thread) {
  const isStaff = ["admin", "teacher"].includes(state.user.role);
  const open = state.discussionOpenId === thread.id;
  return `
    <article class="discussion-item ${thread.hidden ? "is-hidden" : ""}">
      <div class="discussion-head">
        <div>
          <h3>${esc(thread.title)}</h3>
          <p class="cell-sub">${esc(thread.authorName)} · ${esc(ROLE_LABEL[thread.authorRole] || thread.authorRole)}${thread.className ? ` · ${esc(thread.className)}` : ""} · ${esc(fmtDate(thread.createdAt))}</p>
        </div>
        <div class="row-actions">
          ${thread.hidden ? badge("Hidden", "warn") : ""}
          <button type="button" class="btn btn-sm btn-ghost" data-action="toggle-discussion-thread" data-id="${thread.id}">${open ? "Close replies" : `Replies (${thread.replyCount})`}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="report-discussion-post" data-id="${thread.id}" data-target="thread">Report</button>
          ${isStaff ? `<button type="button" class="btn btn-sm btn-ghost" data-action="toggle-discussion-hidden" data-id="${thread.id}" data-target="thread" data-status="${thread.hidden ? "hidden" : "visible"}">${thread.hidden ? "Unhide" : "Hide"}</button>` : ""}
        </div>
      </div>
      <p class="small pre-line">${esc(thread.body)}</p>
      ${open ? `
        <div class="reply-list">
          ${thread.replies.length ? thread.replies.map(reply => renderDiscussionReply(reply, thread)).join("") : `<p class="form-note">No replies yet. Start the conversation.</p>`}
        </div>
        <form class="inline-form discussion-reply-form" data-form="create-discussion-reply">
          <input type="hidden" name="threadId" value="${thread.id}">
          <div class="field">
            <label class="sr-only" for="discussion-reply-${thread.id}">Reply to ${esc(thread.title)}</label>
            <textarea id="discussion-reply-${thread.id}" name="body" rows="2" maxlength="4000" required placeholder="Write a helpful reply…"></textarea>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <button type="submit" class="btn btn-primary btn-sm">Reply</button>
        </form>` : ""}
    </article>`;
}

function renderDiscussion() {
  const isStaff = ["admin", "teacher"].includes(state.user.role);
  const threads = state.discussionThreads || [];
  const reports = state.discussionReports || [];
  const classes = state.discussionClasses || [];
  const filters = state.discussionFilters;

  return `
    ${pageHead("Learn together", "Class discussion", isStaff
      ? "See class conversations, review reports and hide content when needed."
      : "Ask questions and share what you know with your classmates.")}
    <div class="stat-grid">
      ${statCard("Threads", threads.length)}
      ${statCard("Replies", threads.reduce((sum, thread) => sum + thread.replyCount, 0), "", "green")}
      ${isStaff ? statCard("Open reports", reports.length, "", "gold") : statCard("Your class", state.user.className || "—", "", "purple")}
    </div>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">Start a discussion</h2></div>
      <div class="panel-body">
        <form class="form" data-form="create-discussion-thread">
          ${isStaff ? `
            <div class="field">
              <label for="discussion-class">Class</label>
              <select id="discussion-class" name="classId" required>
                ${classes.map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
              </select>
            </div>` : ""}
          <div class="field">
            <label for="discussion-title">Title</label>
            <input id="discussion-title" name="title" type="text" maxlength="160" required placeholder="What would you like to discuss?">
          </div>
          <div class="field">
            <label for="discussion-body">Your message</label>
            <textarea id="discussion-body" name="body" maxlength="4000" required placeholder="Ask a question or share a study tip."></textarea>
          </div>
          <p class="form-error" data-form-error role="alert"></p>
          <div><button type="submit" class="btn btn-primary">Post to discussion</button></div>
        </form>
      </div>
    </section>
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">Find a thread</h2></div>
      <div class="panel-body">
        <form class="inline-form" data-form="filter-discussion">
          <div class="field">
            <label for="discussion-search">Search</label>
            <input id="discussion-search" name="q" type="search" maxlength="120" placeholder="Title, message or author" value="${esc(filters.q)}">
          </div>
          ${isStaff && classes.length ? `
            <div class="field">
              <label for="discussion-filter-class">Class</label>
              <select id="discussion-filter-class" name="classId">
                <option value="all" ${filters.classId === "all" ? "selected" : ""}>All assigned classes</option>
                ${classes.map(cls => `<option value="${cls.id}" ${String(filters.classId) === String(cls.id) ? "selected" : ""}>${esc(cls.name)}</option>`).join("")}
              </select>
            </div>` : ""}
          <p class="form-error" data-form-error role="alert"></p>
          <button type="submit" class="btn btn-primary">Apply</button>
          <button type="button" class="btn" data-action="clear-discussion-filter">Clear</button>
        </form>
      </div>
    </section>
    ${isStaff ? `
      <section class="panel mt-1">
        <div class="panel-head"><h2 class="panel-title">Open reports</h2></div>
        ${reports.length ? reports.map(report => `
          <article class="discussion-report">
            <div class="discussion-head">
              <div>
                <h3>${esc(report.title || `${ROLE_LABEL[report.targetKind] || report.targetKind} report`)}</h3>
                <p class="cell-sub">${esc(report.reporterName)} · ${esc(report.reason)} · ${esc(fmtDate(report.createdAt))}${report.className ? ` · ${esc(report.className)}` : ""}</p>
              </div>
              <div class="row-actions">
                <button type="button" class="btn btn-sm btn-ghost" data-action="resolve-discussion-report" data-id="${report.id}">Resolve</button>
              </div>
            </div>
            <p class="small pre-line">${esc(report.excerpt)}</p>
            <p class="form-note">Reported author: ${esc(report.authorName || "Unknown")}</p>
          </article>`).join("") : `<p class="form-note">No open reports.</p>`}
      </section>` : ""}
    <section class="panel mt-1">
      <div class="panel-head"><h2 class="panel-title">${esc(threads.length)} thread${threads.length === 1 ? "" : "s"}</h2></div>
      ${threads.length ? threads.map(renderDiscussionThread).join("") : emptyState("No discussions yet", "Start the first thread above, or check back after your classmates post.")}
    </section>`;
}

async function loadDiscussion() {
  const query = new URLSearchParams();
  const filters = state.discussionFilters;
  if (filters.q && filters.q.trim()) query.set("q", filters.q.trim());
  if (filters.classId && filters.classId !== "all" && ["admin", "teacher"].includes(state.user.role)) {
    query.set("classId", filters.classId);
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const isStaff = ["admin", "teacher"].includes(state.user.role);
  const [threads, reports] = await Promise.all([
    api(`/discussion${suffix}`),
    isStaff ? api("/discussion/reports?status=open") : Promise.resolve({ reports: [] })
  ]);

  state.discussionThreads = threads.threads;
  state.discussionClasses = threads.classes;
  state.discussionStats = threads.stats;
  state.discussionReports = reports.reports;
  return threads;
}

/* Student */

function renderStudentView() {
  if (state.view === "progress-report") return renderStudentProgressReport();
  if (state.view === "brain") return renderBrainSprint();
  if (state.view === "word") return renderWordQuest();
  if (state.view === "leaderboard") return renderLeaderboard();
  if (state.view === "materials") return renderMaterials();
  if (state.view === "rewards") return renderStudentRewards();
  if (state.view === "results") return renderStudentResults();
  if (state.view === "complaints") return renderComplaints();
  if (state.view === "discussion") return renderDiscussion();
  return renderStudentDashboard();
}

async function loadLeaderboard() {
  const period = encodeURIComponent(state.leaderboardPeriod || "week");
  if (state.user.role === "student") {
    state.leaderboard = await api(`/student/leaderboard?period=${period}`);
    return state.leaderboard;
  }

  const query = [
    state.leaderboardClassId
      ? `classId=${encodeURIComponent(state.leaderboardClassId)}`
      : "",
    `period=${period}`
  ].filter(Boolean).join("&");
  const result = await api(`/leaderboard?${query}`);
  state.leaderboardClasses = result.classes || [];
  if (!state.leaderboardClassId && state.leaderboardClasses.length) {
    state.leaderboardClassId = result.class
      ? result.class.id
      : state.leaderboardClasses[0].id;
  }
  state.leaderboard = result;
  return result;
}

const BADGE_STORAGE_PREFIX = "lc-seen-badges:";

function syncNewBadges() {
  const progress = state.progress;
  if (!progress || !Array.isArray(progress.badges)) return;
  const key = `${BADGE_STORAGE_PREFIX}${state.user ? state.user.id : "anon"}`;
  let stored = null;
  try {
    stored = localStorage.getItem(key);
  } catch {
    return;
  }
  let seen = [];
  if (stored) {
    try {
      seen = JSON.parse(stored) || [];
    } catch {
      seen = [];
    }
  }
  const earned = progress.badges.filter(item => item.earned);
  const fresh = earned.filter(item => !seen.includes(item.id));
  try {
    localStorage.setItem(key, JSON.stringify(earned.map(item => item.id)));
  } catch {
    // Private browsing may block storage; the celebration is optional.
  }
  // First visit just records the baseline so existing badges don't all pop at once.
  if (stored !== null && fresh.length) {
    celebrate();
    toast(`New badge${fresh.length > 1 ? "s" : ""} unlocked: ${fresh.map(item => item.name).join(", ")}`, "success");
  }
  syncClassGoal();
  syncLevelUp();
}

const LEVEL_XP_STORAGE_PREFIX = "lc-seen-level-xp:";

function syncLevelUp() {
  const progress = state.progress;
  if (!progress || !progress.level) return;
  const xp = Number(progress.level.xp) || 0;
  const key = `${LEVEL_XP_STORAGE_PREFIX}${state.user ? state.user.id : "anon"}`;
  let stored = null;
  try {
    stored = localStorage.getItem(key);
  } catch {
    return;
  }
  try {
    localStorage.setItem(key, String(xp));
  } catch {
    // Private browsing may block storage; the celebration is optional.
  }
  if (stored === null) return;
  const before = Number(stored);
  if (!Number.isFinite(before) || xp <= before) return;
  celebrate();
  toast(`Level up! You reached LV ${progress.level.number} · ${progress.level.title}`, "success");
}

function syncClassGoal() {
  const goal = state.progress && state.progress.classGoal;
  if (!goal) return;
  const key = `lc-class-quest:${state.user ? state.user.id : "anon"}`;
  let stored = null;
  try {
    stored = localStorage.getItem(key);
  } catch {
    return;
  }
  const current = goal.complete ? "1" : "0";
  try {
    localStorage.setItem(key, current);
  } catch {
    // Optional celebration only.
  }
  if (stored === null || stored === current || current !== "1") return;
  celebrate();
  toast("Class quest complete — brilliant work, everyone!", "success");
}

async function loadProgress() {
  state.progress = await api("/student/progress");
  syncNewBadges();
  return state.progress;
}

function progressBar(progressPct, label) {
  const value = Math.max(0, Math.min(100, Number(progressPct) || 0));
  return `<span class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-label="${esc(label)}"><span style="--bar-width: ${value}%"></span></span>`;
}

function progressRing(percent, caption) {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  const circumference = 2 * Math.PI * 52;
  return `
    <div class="quest-ring" data-ring-percent="${value}" role="img" aria-label="${esc(caption)}: ${value}%">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="ring-track" cx="60" cy="60" r="52"></circle>
        <circle class="ring-value" cx="60" cy="60" r="52" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${circumference.toFixed(2)}"></circle>
      </svg>
      <span class="ring-center"><strong data-ring-number>0%</strong><small>of goal</small></span>
    </div>`;
}

function classQuestPanel() {
  const goal = state.progress && state.progress.classGoal;
  if (!goal) return "";
  const mine = goal.myContribution || {};
  const helpers = goal.helpers || [];
  const initial = name => String(name || "?").trim().charAt(0).toUpperCase();

  return `
    <section class="panel quest-panel ${goal.complete ? "is-complete" : ""}">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Class quest · ${esc(goal.weekLabel)}</h2>
          <span class="cell-sub">One class, one goal — every attempt helps.</span>
        </div>
        <span class="pill">${goal.complete ? "Quest complete" : `${esc(goal.contributors)}/${esc(goal.classSize || "?")} helping`}</span>
      </div>
      <div class="quest-body">
        ${progressRing(goal.progressPct, "Class average toward goal")}
        <div class="quest-main">
          <span class="eyebrow">Our mission</span>
          <h3>Reach a ${esc(goal.target)}% class average this week</h3>
          <span class="small muted">${esc(goal.message)} The class is averaging <strong>${esc(goal.average)}%</strong> across <strong>${esc(goal.attempts)}</strong> submitted attempt${goal.attempts === 1 ? "" : "s"}.</span>
          <div class="quest-milestones" role="list" aria-label="Class quest milestones">
            ${goal.milestones.map(item => `
              <span class="quest-milestone ${item.reached ? "is-reached" : ""}" role="listitem">
                <span class="quest-dot" aria-hidden="true">${item.reached ? "✓" : ""}</span>
                <span>${esc(item.label)}</span>
                <small>${esc(item.target)}%</small>
              </span>`).join("")}
          </div>
          <span class="quest-you"><strong>Your part:</strong> ${esc(mine.attempts || 0)} attempt${mine.attempts === 1 ? "" : "s"} · ${esc(mine.average || 0)}% average · ${esc(mine.best || 0)}% best</span>
        </div>
        <div class="quest-side">
          <span class="eyebrow">This week's helpers</span>
          ${helpers.length ? `
            <ul class="helper-list">
              ${helpers.map(item => `
                <li class="helper ${item.isYou ? "is-you" : ""}">
                  <span class="helper-avatar" aria-hidden="true">${esc(initial(item.name))}</span>
                  <span class="helper-copy"><strong>${esc(item.name)}${item.isYou ? " (you)" : ""}</strong><small>${esc(item.attempts)} attempts · ${esc(item.average)}% avg</small></span>
                </li>`).join("")}
            </ul>` : `<span class="small muted">No submissions this week yet — you could be first.</span>`}
          <button type="button" class="btn btn-sm btn-primary" data-action="nav" data-view="dashboard">Do your bit</button>
        </div>
      </div>
    </section>`;
}

function openBadge(id) {
  const item = ((state.progress && state.progress.badges) || []).find(entry => entry.id === id);
  if (!item) return;
  openModal(`
    <div class="modal-head">
      <div>
        <span class="eyebrow">${item.earned ? "Achievement unlocked" : "Achievement to earn"}</span>
        <h2 id="modal-title">${esc(item.icon)} ${esc(item.name)}</h2>
        <p>${esc(item.description)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <div class="badge-detail ${item.earned ? "is-earned" : "is-locked"}">
        <span class="badge-detail-icon" aria-hidden="true">${item.earned ? esc(item.icon) : "🔒"}</span>
        <div>
          <strong>${esc(item.progressText)}</strong>
          ${progressBar(item.progressPct, `${item.name} progress`)}
          <span class="small muted">${item.earned
            ? "Nice work — this one is yours."
            : "Keep taking quizzes to move this bar. Every attempt counts."}</span>
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn" data-action="close-modal">Close</button>
      <button type="button" class="btn btn-primary" data-action="close-and-learn">Keep learning</button>
    </div>`);
}

function renderStudentRewards() {
  const p = state.progress;
  if (!p) {
    return `${pageHead("Rewards", "Your reward journey", "Earn XP, keep your streak alive and collect badges.")}
      <section class="panel"><div class="panel-body">${emptyState("Loading rewards…", "Counting up your XP and badges.")}</div></section>`;
  }

  const level = p.level || {};
  const streak = p.streak || {};
  const badges = p.badges || [];
  const shownBadges = badges.filter(item => state.badgeFilter === "all"
    || (state.badgeFilter === "earned" ? item.earned : !item.earned));

  return `
    ${pageHead("Rewards", "Your reward journey",
      "Every quiz moves you forward. Build XP, keep your streak alive and fill your trophy case.",
      `<button type="button" class="btn" data-action="refresh-rewards">Refresh rewards</button>`)}

    <section class="level-card">
      <div class="level-mark" aria-hidden="true">${esc(level.number || 1)}</div>
      <div class="level-main">
        <span class="eyebrow">Level ${esc(level.number || 1)} · ${esc(level.title || "Starter")}</span>
        <h2>${esc(level.xp || 0)} XP earned</h2>
        ${progressBar(level.progressPct, `Progress to level ${level.nextNumber || 2}`)}
        <p class="small muted">${esc(level.xpToNext || 0)} XP to level ${esc(level.nextNumber || 2)} · ${esc(p.nudge || "Keep going!")}</p>
      </div>
      <div class="level-streak ${streak.activeToday ? "is-live" : ""}">
        <span class="streak-flame" aria-hidden="true">🔥</span>
        <strong>${esc(streak.current || 0)}</strong>
        <span>day streak</span>
        <small>Best: ${esc(streak.longest || 0)} days</small>
      </div>
    </section>

    ${classQuestPanel()}

    <div class="stat-grid">
      ${statCard("Total XP", level.xp || 0, "From every attempt", "purple")}
      ${statCard("Day streak", streak.current || 0, `Best ${streak.longest || 0} days`, "gold")}
      ${statCard("Badges earned", `${p.badgesEarned || 0}/${p.badgeCount || 0}`, "Keep collecting", "green")}
      ${statCard("Perfect scores", (p.stats && p.stats.perfectScores) || 0, "Bullseyes", "coral")}
    </div>

    <section class="panel mt-16">
      <div class="panel-head">
        <h2 class="panel-title">Badge collection</h2>
        <span class="pill">${esc(p.badgesEarned || 0)} of ${esc(p.badgeCount || 0)} earned</span>
      </div>
      <div class="panel-body">
        <div class="chip-row" role="group" aria-label="Filter badges">
          ${[
            ["all", "All badges", badges.length],
            ["earned", "Earned", p.badgesEarned || 0],
            ["locked", "To earn", (p.badgeCount || 0) - (p.badgesEarned || 0)]
          ].map(([key, label, count]) => `
            <button type="button" class="chip ${state.badgeFilter === key ? "is-active" : ""}" data-action="filter-badges" data-filter="${key}" aria-pressed="${state.badgeFilter === key}">${label} <span class="chip-count">${esc(count)}</span></button>`).join("")}
        </div>
        ${shownBadges.length ? `
          <div class="badge-grid">
            ${shownBadges.map((item, index) => `
              <button type="button" class="reward-badge ${item.earned ? "is-earned" : "is-locked"}" data-action="open-badge" data-id="${esc(item.id)}" data-reveal style="--reveal-delay: ${Math.min(index * 45, 270)}ms" aria-label="Details for ${esc(item.name)}">
                <span class="reward-icon" aria-hidden="true">${item.earned ? esc(item.icon) : "🔒"}</span>
                <span class="reward-copy">
                  <strong>${esc(item.name)}${item.earned ? `<span class="reward-check" aria-label="Earned">✓</span>` : ""}</strong>
                  <span class="small muted">${esc(item.description)}</span>
                  ${item.earned
                    ? `<span class="reward-earned">Earned</span>`
                    : `${progressBar(item.progressPct, `${item.name} progress`)}<span class="small muted">${esc(item.progressText)}</span>`}
                </span>
              </button>`).join("")}
          </div>` : emptyState("Nothing here yet", "Try another filter or keep taking quizzes to earn more badges.")}
      </div>
    </section>
    ${p.nextBadge ? `<p class="form-note mt-16">Next up: <strong>${esc(p.nextBadge.name)}</strong> — ${esc(p.nextBadge.description)} ${esc(p.nextBadge.progressText)}.</p>` : ""}
    <p class="form-note">XP rewards every attempt you submit. Your leaderboard points are separate — they use your best result per quiz.</p>`;
}


async function loadEarlyWarning() {
  if (!state.user || (state.user.role !== "admin" && state.user.role !== "teacher")) return null;
  const query = state.earlyWarningClassId ? '?classId=' + encodeURIComponent(state.earlyWarningClassId) : '';
  const result = await api('/early-warning/report' + query);
  state.earlyWarning = result.report;
  state.earlyWarningClasses = result.classes || [];
  if (!state.earlyWarningClassId && state.earlyWarning && state.earlyWarning.class) {
    state.earlyWarningClassId = state.earlyWarning.class.id;
  }
  const cls = state.earlyWarning && state.earlyWarning.class;
  if (cls) {
    if (Number(state.earlyWarningAttendanceClassId) !== Number(cls.id)) {
      state.earlyWarningAttendanceClassId = cls.id;
      state.earlyWarningAttendanceDate = new Date().toISOString().slice(0, 10);
    }
    const date = state.earlyWarningAttendanceDate || new Date().toISOString().slice(0, 10);
    await loadAttendanceForDate(cls.id, date);
  }
  return result;
}

async function loadAttendanceForDate(classId, date) {
  if (!classId || !date) return {};
  const query = '?classId=' + encodeURIComponent(classId) + '&date=' + encodeURIComponent(date);
  const result = await api('/early-warning/attendance' + query);
  const map = {};
  for (const rec of result.records || []) {
    map[Number(rec.student_id)] = rec.status;
  }
  state.earlyWarningAttendanceDate = date;
  state.earlyWarningAttendance = map;
  return map;
}

async function loadStudentEarlyWarning() {
  if (!state.user || state.user.role !== 'student') return null;
  state.studentEarlyWarning = await api('/student/early-warning');
  return state.studentEarlyWarning;
}

function riskBadge(level) {
  if (level === 'high') return badge('High risk', 'danger');
  if (level === 'medium') return badge('Needs support', 'warn');
  if (level === 'on_track') return badge('On track', 'ok');
  return badge('No data yet', 'neutral');
}

function trendLabel(trend) {
  if (trend === 'up') return 'Improving';
  if (trend === 'down') return 'Falling';
  if (trend === 'flat') return 'Steady';
  return 'No trend yet';
}

function renderEarlyWarning() {
  const data = state.earlyWarning;
  const classes = state.earlyWarningClasses || [];
  if (!data) {
    return pageHead('Early warning', 'At-risk students', 'Rule-based flags help teachers notice struggling learners early.')
      + '<section class="panel"><div class="panel-body">' + emptyState('Loading report', 'Fetching class performance signals.') + '</div></section>';
  }
  if (!data.class) {
    return pageHead('Early warning', 'At-risk students', 'Rule-based flags help teachers notice struggling learners early.')
      + emptyState('No classes available', 'A class must exist and be in your scope before an early-warning report can be shown.');
  }
  const t = data.thresholds || {};
  const classPicker = classes.length ? '<label class="lb-picker"><span class="sr-only">Choose a class</span><select data-early-warning-class>' + classes.map(c => '<option value="' + esc(c.id) + '" ' + (Number(c.id) === Number(data.class.id) ? 'selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>' : '';
  const rows = data.students || [];
  const flagged = rows.filter(r => (r.flags || []).length > 0);
  return pageHead('Early warning', 'At-risk students', 'Explainable rule-based flags for ' + data.class.name + '. Flags use the pass mark, score trend and attendance thresholds set by admin.', classPicker + '<button type="button" class="btn" data-action="refresh-early-warning">Refresh</button>')
    + '<div class="stat-grid">'
    + statCard('Students', data.summary.total)
    + statCard('Flagged', data.summary.flagged, 'Needs attention')
    + statCard('High risk', data.summary.high, 'Below pass / multiple flags')
    + statCard('Needs support', data.summary.medium, 'One warning signal')
    + statCard('On track', data.summary.onTrack)
    + statCard('No data', data.summary.noData, 'No submissions yet')
    + '</div>'
    + '<section class="panel mt-1"><div class="panel-head"><div><h2 class="panel-title">How flags are calculated</h2><span class="cell-sub">Transparent rules, not a black box.</span></div></div><div class="panel-body"><div class="notice-grid">'
    + '<div class="notice"><strong>Below pass mark</strong><p class="small mt-025">Latest score is below ' + esc(t.passMark) + '%.</p></div>'
    + '<div class="notice warn"><strong>Falling trend</strong><p class="small mt-025">Latest score dropped by ' + esc(t.dropPoints) + '+ points after at least ' + esc(t.minAssessments) + ' assessments.</p></div>'
    + '<div class="notice"><strong>Low attendance</strong><p class="small mt-025">Attendance below ' + esc(t.attendancePercent) + '% when attendance records exist.</p></div>'
    + '</div></div></section>'
    + '<div class="grid-2 mt-1">'
    + '<section class="panel"><div class="panel-head"><h2 class="panel-title">Flagged students</h2>' + badge(String(flagged.length), flagged.length ? 'warn' : 'ok') + '</div>'
    + (flagged.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Risk</th><th>Latest</th><th>Trend</th><th>Attendance</th><th>Why flagged</th></tr></thead><tbody>'
      + flagged.map(r => '<tr><td><strong>' + esc(r.name) + '</strong><span class="cell-sub">' + esc(r.username) + '</span></td><td>' + riskBadge(r.level) + '</td><td>' + (r.latestPct === null ? '<span class="muted">?</span>' : '<strong>' + esc(r.latestPct) + '%</strong><span class="cell-sub">avg ' + esc(r.averagePct ?? '?') + '%</span>') + '</td><td>' + esc(trendLabel(r.trend)) + (r.previousPct !== null && r.latestPct !== null ? '<span class="cell-sub">' + esc(r.previousPct) + '% -> ' + esc(r.latestPct) + '%</span>' : '') + '</td><td>' + (r.attendancePct === null ? '<span class="muted small">Not recorded</span>' : esc(r.attendancePct) + '%<span class="cell-sub">' + esc(r.attendanceRecords) + ' record(s)</span>') + '</td><td>' + (r.flags.map(f => '<div class="small"><strong>' + esc(f.label) + ':</strong> ' + esc(f.reason) + '</div>').join('')) + '</td></tr>').join('')
      + '</tbody></table></div>' : '<div class="panel-body">' + emptyState('No flagged students', 'No student currently meets the early-warning rules for this class.') + '</div>')
    + '</section>'
    + '<section class="panel"><div class="panel-head"><h2 class="panel-title">All students</h2>' + badge(String(rows.length)) + '</div>'
    + (rows.length ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Status</th><th>Latest</th><th>Best</th><th>Attempts</th></tr></thead><tbody>'
      + rows.map(r => '<tr><td><strong>' + esc(r.name) + '</strong></td><td>' + riskBadge(r.level) + '</td><td>' + (r.latestPct === null ? '?' : esc(r.latestPct) + '%') + '</td><td>' + (r.bestPct === null ? '?' : esc(r.bestPct) + '%') + '</td><td>' + esc(r.attempts) + '</td></tr>').join('')
      + '</tbody></table></div>' : '<div class="panel-body">' + emptyState('No students found', 'Students assigned to this class will appear here.') + '</div>')
    + '</section>'
    + '</div>'
    + renderAttendanceRecorder(data);
}

function renderAttendanceRecorder(report) {
  if (!report || !report.class) return '';
  const students = (report.students || []);
  const date = state.earlyWarningAttendanceDate || new Date().toISOString().slice(0,10);
  const existing = state.earlyWarningAttendance || {};
  const statusOptions = ["present", "absent", "late", "excused"];
  const statusLabels = { present: "Present", absent: "Absent", late: "Late", excused: "Excused" };
  return '<section class="panel mt-1"><div class="panel-head"><div><h2 class="panel-title">Record attendance</h2><span class="cell-sub">Attendance feeds the low-attendance rule. Use Present, Absent, Late or Excused.</span></div></div><div class="panel-body">'
    + '<form class="form" data-form="save-attendance" data-class-id="' + esc(report.class.id) + '">'
    + '<div class="field" style="max-width:220px"><label for="attendance-date">Date</label><input id="attendance-date" name="date" type="date" value="' + esc(date) + '" required></div>'
    + (students.length ? '<div class="table-wrap mt-1"><table><thead><tr><th>Student</th><th>Status</th></tr></thead><tbody>' + students.map(s => {
        const current = existing[Number(s.studentId)] || "present";
        const options = statusOptions.map(status => '<option value="' + status + '"' + (status === current ? ' selected' : '') + '>' + statusLabels[status] + '</option>').join('');
        return '<tr><td><strong>' + esc(s.name) + '</strong></td><td><select name="attendance-' + esc(s.studentId) + '">' + options + '</select></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted small mt-1">No students in this class.</p>')
    + '<p class="form-error mt-1" data-form-error role="alert"></p>'
    + '<div class="mt-05"><button type="submit" class="btn btn-primary" ' + (students.length ? '' : 'disabled') + '>Save attendance</button></div>'
    + '</form></div></section>';
}

function renderStudentProgressReport() {
  const p = state.progress;
  const ew = state.studentEarlyWarning;
  const me = ew && ew.student;
  const t = (ew && ew.thresholds) || {};
  const recent = (me && me.recent) || [];
  const flags = (me && me.flags) || [];
  return pageHead('My progress', 'My progress report', 'See how you are doing and what to improve next. This uses simple, clear rules.')
    + '<div class="stat-grid">'
    + statCard('Latest score', me && me.latestPct !== null ? me.latestPct + '%' : '?', 'Most recent submission')
    + statCard('Average score', me && me.averagePct !== null ? me.averagePct + '%' : '?', 'Across submitted quizzes')
    + statCard('Best score', me && me.bestPct !== null ? me.bestPct + '%' : '?')
    + statCard('Attendance', me && me.attendancePct !== null ? me.attendancePct + '%' : 'Not recorded', me && me.attendancePct !== null ? (me.attendanceRecords + ' record(s)') : 'Ask your teacher to record attendance')
    + '</div>'
    + '<div class="grid-2 mt-1">'
    + '<section class="panel"><div class="panel-head"><h2 class="panel-title">My learning status</h2>' + (me ? riskBadge(me.level) : badge('No data yet','neutral')) + '</div><div class="panel-body stack">'
    + (me && me.latestPct === null ? '<div class="notice">You have not submitted a quiz yet. Your progress will appear after your first attempt.</div>' : '')
    + (flags.length ? flags.map(f => '<div class="notice ' + (f.tone === 'danger' ? 'warn' : '') + '"><strong>' + esc(f.label) + '</strong><p class="small mt-025">' + esc(f.reason) + '</p></div>').join('') : '<div class="notice"><strong>You are on track.</strong><p class="small mt-025">No early-warning flags right now. Keep practising and aim above the pass mark.</p></div>')
    + '<div class="small muted">Rules used: pass mark ' + esc(t.passMark ?? (state.data && state.data.settings && state.data.settings.passMark) ?? 50) + '%, falling trend drop ' + esc(t.dropPoints ?? 10) + ' points, attendance threshold ' + esc(t.attendancePercent ?? 75) + '%.</div>'
    + '</div></section>'
    + '<section class="panel"><div class="panel-head"><h2 class="panel-title">Recent quiz scores</h2></div><div class="panel-body">'
    + (recent.length ? '<div class="table-wrap"><table><thead><tr><th>Quiz</th><th>Score</th><th>Date</th></tr></thead><tbody>' + recent.slice().reverse().map(r => '<tr><td>' + esc(r.quizTitle) + '</td><td><strong>' + esc(r.pct) + '%</strong><span class="cell-sub">' + esc(r.score) + '/' + esc(r.total) + '</span></td><td class="nowrap">' + esc(fmtDate(r.submittedAt)) + '</td></tr>').join('') + '</tbody></table></div>' : emptyState('No quiz history yet', 'When you submit quizzes, your scores will appear here.'))
    + '</div></section>'
    + '</div>'
    + (p && p.level ? '<section class="panel mt-1"><div class="panel-head"><h2 class="panel-title">Learning journey</h2><span class="pill">Level ' + esc(p.level.number) + ' ? ' + esc(p.level.title) + '</span></div><div class="panel-body stack"><p class="small muted">XP and badges are rewards for effort. They do not replace your quiz scores.</p><div class="stat-grid">' + statCard('XP', p.level.xp) + statCard('Attempts', p.stats.attempts) + statCard('Quizzes taken', p.stats.quizzesTaken) + statCard('Passes', p.stats.passes) + '</div></div></section>' : '');
}
async function loadComplaints(filters = state.complaintFilters) {
  const query = new URLSearchParams();
  if (filters.q && filters.q.trim()) query.set("q", filters.q.trim());
  if (filters.status && filters.status !== "all") query.set("status", filters.status);
  if (filters.role && filters.role !== "all") query.set("role", filters.role);
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const result = await api(`/complaints${suffix}`);
  state.complaints = result.complaints;
  state.complaintStats = result.stats;
  return result;
}

const MEDALS = ["🥇", "🥈", "🥉"];
const LEADERBOARD_PERIODS = [
  { value: "week", label: "This week" },
  { value: "last-week", label: "Last week" },
  { value: "all", label: "All time" }
];

function leaderboardPeriodLabel(key) {
  return LEADERBOARD_PERIODS.find(item => item.value === key)?.label || "This week";
}

function leaderboardPodium(rows, isStaff) {
  const top = (rows || []).filter(row =>
    Number(row.rank) >= 1 && Number(row.rank) <= 3 && Number(row.points) > 0
  );
  if (!top.length) return "";

  const maxPoints = Math.max(...top.map(row => Number(row.points) || 0), 1);
  const ordered = [2, 1, 3]
    .map(rank => top.find(row => Number(row.rank) === rank))
    .filter(Boolean);

  return `
    <section class="podium" aria-label="Top three students">
      ${ordered.map((row, index) => {
        const rank = Number(row.rank);
        const isYou = !isStaff && Number(row.studentId) === Number(state.user.id);
        const initial = String(row.name || "?").trim().charAt(0).toUpperCase();
        const width = Math.round(((Number(row.points) || 0) / maxPoints) * 100);
        return `
          <article class="podium-card place-${rank} ${isYou ? "is-you" : ""}" data-reveal style="--reveal-delay: ${index * 90}ms">
            <span class="podium-crown" aria-hidden="true">${MEDALS[rank - 1]}</span>
            <span class="podium-avatar" aria-hidden="true">${esc(initial)}</span>
            <strong>${esc(row.name)}${isYou ? `<span class="lb-you">You</span>` : ""}</strong>
            <span class="podium-points">${esc(row.points)} pts</span>
            <span class="podium-bar" aria-hidden="true"><span style="--bar-width: ${width}%"></span></span>
          </article>`;
      }).join("")}
    </section>`;
}

function renderLeaderboard() {
  const data = state.leaderboard;
  const isStaff = Boolean(state.user && state.user.role !== "student");
  const eyebrow = isStaff ? "Insight" : "Class challenge";
  const title = isStaff ? "Class leaderboard" : "Leaderboard";
  const period = data?.period || {
    key: state.leaderboardPeriod || "week",
    label: leaderboardPeriodLabel(state.leaderboardPeriod)
  };

  if (!data) {
    return `${pageHead(eyebrow, title, "Ranking classes by exam points earned across quizzes.")}
      <section class="panel"><div class="panel-body">${emptyState("Loading standings…", "Fetching the class leaderboard.")}</div></section>`;
  }
  if (!data.class) {
    return `${pageHead(eyebrow, title, "See how students are doing across their exams.")}
      ${emptyState(isStaff ? "No classes to show" : "No class yet",
        isStaff
          ? "Classes appear here once a teacher creates a quiz for them."
          : "You'll appear on the leaderboard once your teacher assigns you to a class.")}`;
  }

  const rows = data.leaderboard || [];
  const you = isStaff ? null : data.you;
  const quizLabel = `${esc(data.quizCount)} quiz${data.quizCount === 1 ? "" : "zes"} counted`;
  const periodPicker = `<label class="lb-picker">
      <span class="sr-only">Leaderboard period</span>
      <select data-leaderboard-period>
        ${LEADERBOARD_PERIODS.map(item => `
          <option value="${item.value}" ${item.value === period.key ? "selected" : ""}>${item.label}</option>`).join("")}
      </select>
    </label>`;
  const classPicker = isStaff && data.classes && data.classes.length
    ? `<label class="lb-picker">
        <span class="sr-only">Choose a class</span>
        <select data-leaderboard-class>
          ${data.classes.map(cls => `
            <option value="${esc(cls.id)}" ${Number(cls.id) === Number(data.class.id) ? "selected" : ""}>${esc(cls.name)}</option>`).join("")}
        </select>
      </label>`
    : "";
  const actions = `${periodPicker}${classPicker}<button type="button" class="btn" data-action="refresh-leaderboard">Refresh standings</button>`;
  const subtitle = isStaff
    ? `Ranked by each student's best Exam score on every non-archived quiz in ${data.class.name} (${esc(period.label)}). Practice attempts are not ranked.`
    : `Your class score is the sum of your best Exam result on each quiz (${esc(period.label)}). Practice attempts earn XP, not leaderboard points.`;

  return `
    ${pageHead(eyebrow, title, subtitle, actions)}

    ${!isStaff && state.progress && state.progress.classGoal ? `
      <div class="quest-inline ${state.progress.classGoal.complete ? "is-complete" : ""}">
        <span class="quest-inline-icon" aria-hidden="true">🤝</span>
        <div class="quest-inline-copy">
          <strong>Class quest · ${esc(state.progress.classGoal.average)}% average toward ${esc(state.progress.classGoal.target)}%</strong>
          <span>${esc(state.progress.classGoal.message)} ${esc(state.progress.classGoal.contributors)} of ${esc(state.progress.classGoal.classSize || "?")} classmates helping this week.</span>
        </div>
        ${progressBar(state.progress.classGoal.progressPct, "Class quest progress")}
        <button type="button" class="btn btn-sm" data-action="nav" data-view="rewards">See quest</button>
      </div>` : ""}

    ${you ? `
      <div class="you-banner ${you.rank && you.rank <= 3 ? "you-banner-top" : ""}">
        <span class="you-banner-mark" aria-hidden="true">${you.rank ? (you.rank <= 3 ? MEDALS[you.rank - 1] : `#${you.rank}`) : "—"}</span>
        <div>
          <strong>${you.rank ? `You're in ${you.rank === 1 ? "first place" : `${ordinal(you.rank)} place`}` : "No ranked exam scores yet"}</strong>
          <span>${you.rank
            ? `${esc(you.points)} points · ${esc(you.quizzesTaken)} of ${esc(data.quizCount)} ${data.quizCount === 1 ? "quiz" : "quizzes"} · avg ${esc(you.averagePct)}%`
            : "Complete an exam to enter the standings. Practice attempts do not count."}</span>
        </div>
      </div>` : ""}

    ${leaderboardPodium(rows, isStaff)}

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">${esc(data.class.name)} standings</h2>
        <span class="pill">${esc(period.label)} · ${quizLabel}</span>
      </div>
      ${rows.length ? `
        <ol class="leaderboard">
          ${rows.map(row => {
            const isYou = !isStaff && Number(row.studentId) === Number(state.user.id);
            const isUnranked = row.rank === null || row.rank === undefined;
            return `
              <li class="leaderboard-row ${isYou ? "is-you" : ""} ${isUnranked ? "is-unranked" : ""}">
                <span class="lb-rank ${!isUnranked && row.rank <= 3 ? `lb-medal lb-medal-${row.rank}` : ""}" aria-hidden="true">${isUnranked ? "—" : row.rank <= 3 ? MEDALS[row.rank - 1] : row.rank}</span>
                <span class="sr-only">${isUnranked ? "Not ranked yet" : `Rank ${row.rank}`}</span>
                <span class="lb-name">
                  <strong>${esc(row.name)}${isYou ? `<span class="lb-you">You</span>` : ""}</strong>
                  <span class="cell-sub">${isUnranked
                    ? "No exam scores this period"
                    : `${esc(row.tier)} · ${esc(row.quizzesTaken)} quiz${row.quizzesTaken === 1 ? "" : "zes"} · avg ${esc(row.averagePct)}%`}</span>
                </span>
                <span class="lb-tier">${badge(row.tier, row.tierTone)}</span>
                <span class="lb-points"><strong>${esc(row.points)}</strong><span>pts</span></span>
              </li>`;
          }).join("")}
        </ol>` : emptyState("No students yet", "The standings will fill in once students take exams.")}
    </section>`;
}

function ordinal(value) {
  const n = Number(value) || 0;
  const rem = n % 100;
  if (rem >= 11 && rem <= 13) return `${n}th`;
  switch (n % 10) {
    case 1: return `${n}st`;
    case 2: return `${n}nd`;
    case 3: return `${n}rd`;
    default: return `${n}th`;
  }
}

/* Learning materials */

async function loadMaterials() {
  const filters = state.materialFilters;
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.subjectId && filters.subjectId !== "all") params.set("subjectId", filters.subjectId);
  if (filters.classId && filters.classId !== "all") params.set("classId", filters.classId);
  if (filters.type && filters.type !== "all") params.set("type", filters.type);
  const query = params.toString();
  state.materials = await api(`/materials${query ? `?${query}` : ""}`);
  return state.materials;
}

function materialCard(item, canManage) {
  const meta = [
    item.subjectName,
    item.classNames.length ? item.classNames.join(", ") : null,
    formatBytes(item.sizeBytes)
  ].filter(Boolean).join(" · ");
  const openLabel = item.kind === "link"
    ? (item.fileType === "video" ? "Watch video" : "Visit link")
    : "Open file";
  return `
    <article class="material-card" data-reveal>
      <div class="material-card-top">
        <span class="material-icon" aria-hidden="true">${MATERIAL_ICONS[item.fileType] || "📚"}</span>
        <span class="material-type-label">${esc(item.typeLabel)}</span>
      </div>
      <h3>${esc(item.title)}</h3>
      ${item.description ? `<p class="material-copy">${esc(item.description)}</p>` : ""}
      <p class="material-meta">${esc(meta || "Shared learning material")}</p>
      <p class="material-meta small">Added ${esc(fmtDate(item.createdAt))}${item.uploadedByName ? ` by ${esc(item.uploadedByName)}` : ""} · ${esc(item.views)} view${item.views === 1 ? "" : "s"}</p>
      <div class="material-actions">
        ${item.url
          ? `<button type="button" class="btn btn-sm" data-action="open-material" data-id="${item.id}" data-url="${esc(item.url)}">${openLabel}</button>`
          : `<span class="muted small">File unavailable right now</span>`}
        ${canManage
          ? `<button type="button" class="btn btn-sm btn-danger" data-action="delete-material" data-id="${item.id}">Remove</button>`
          : ""}
      </div>
    </article>`;
}

function renderMaterials() {
  const data = state.materials;
  const canManage = Boolean(data && data.canManage);
  const eyebrow = canManage ? "Resource library" : "Learn";
  const title = "Learning materials";
  const subtitle = canManage
    ? "Share PDFs, slides, documents, images and useful links with the right classes."
    : "Notes, slides, videos and links shared by your teachers.";
  const actions = canManage
    ? `<button type="button" class="btn btn-primary" data-action="open-material-dialog">Add material</button>`
    : "";

  if (!data) {
    return `${pageHead(eyebrow, title, subtitle, actions)}
      <section class="panel">${emptyState("Loading materials", "Your resource library is on its way.")}</section>`;
  }

  const filters = state.materialFilters;
  const subjectOptions = data.subjects.map(subject =>
    `<option value="${subject.id}" ${String(filters.subjectId) === String(subject.id) ? "selected" : ""}>${esc(subject.name)}</option>`
  ).join("");
  const typeOptions = MATERIAL_TYPES.map(([value, label]) =>
    `<option value="${value}" ${filters.type === value ? "selected" : ""}>${esc(label)}</option>`
  ).join("");
  const classOptions = data.classes.map(cls =>
    `<option value="${cls.id}" ${String(filters.classId) === String(cls.id) ? "selected" : ""}>${esc(cls.name)}</option>`
  ).join("");

  return `
    ${pageHead(eyebrow, title, subtitle, actions)}
    <section class="panel">
      <form class="inline-form" data-form="filter-materials">
        <label class="sr-only" for="material-search">Search materials</label>
        <input id="material-search" name="q" type="search" placeholder="Search by title or description" value="${esc(filters.q)}" maxlength="120">
        <label class="sr-only" for="material-subject-filter">Subject</label>
        <select id="material-subject-filter" name="subjectId">
          <option value="all" ${filters.subjectId === "all" ? "selected" : ""}>All subjects</option>
          ${subjectOptions}
        </select>
        <label class="sr-only" for="material-type-filter">Type</label>
        <select id="material-type-filter" name="type">
          <option value="all" ${filters.type === "all" ? "selected" : ""}>All types</option>
          ${typeOptions}
        </select>
        ${canManage && data.classes.length > 1 ? `
          <label class="sr-only" for="material-class-filter">Class</label>
          <select id="material-class-filter" name="classId">
            <option value="all" ${filters.classId === "all" ? "selected" : ""}>All classes</option>
            ${classOptions}
          </select>` : ""}
        <button type="submit" class="btn btn-primary">Filter</button>
        <button type="button" class="btn" data-action="clear-material-filters">Clear</button>
      </form>
    </section>

    ${data.materials.length
      ? `<div class="material-grid">${data.materials.map(item => materialCard(item, canManage)).join("")}</div>`
      : emptyState(
        "No materials yet",
        canManage
          ? "Add your first PDF, slide deck or link to get started."
          : "Your teachers have not shared any materials for your class yet."
      )}`;
}

function applyMaterialKind() {
  const form = document.querySelector('form[data-form="create-material"]');
  if (!form) return;
  const kind = form.querySelector("[data-material-kind]");
  const fileWrap = form.querySelector("[data-material-file]");
  const linkWrap = form.querySelector("[data-material-link]");
  const type = form.querySelector("[data-material-type]");
  const fileInput = form.querySelector('input[type="file"]');
  if (!kind || !fileWrap || !linkWrap || !type) return;

  const isFile = kind.value === "file";
  fileWrap.hidden = !isFile;
  linkWrap.hidden = isFile;
  for (const option of type.options) {
    option.disabled = isFile
      ? ["video", "link"].includes(option.value)
      : !["video", "link"].includes(option.value);
  }
  if (type.options[type.selectedIndex] && type.options[type.selectedIndex].disabled) {
    type.value = isFile ? "pdf" : "link";
  }
  if (fileInput) {
    fileInput.accept = {
      pdf: ".pdf,application/pdf",
      slides: ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation",
      document: ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      image: "image/*"
    }[type.value] || "";
  }
}

function openMaterialDialog() {
  const data = state.materials;
  if (!data) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Add learning material</h2>
        <p>Share a file or a useful link with the classes you teach.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="create-material" novalidate>
        <div class="field">
          <label for="material-title">Title</label>
          <input id="material-title" name="title" type="text" maxlength="160" required>
        </div>
        <div class="field">
          <label for="material-description">Description <span class="muted small">(optional)</span></label>
          <textarea id="material-description" name="description" rows="3" maxlength="1000"></textarea>
        </div>
        <div class="form-grid two">
          <div class="field">
            <label for="material-kind">What are you adding?</label>
            <select id="material-kind" name="kind" data-material-kind>
              <option value="file">Upload a file</option>
              <option value="link">Add a link</option>
            </select>
          </div>
          <div class="field">
            <label for="material-type">Content type</label>
            <select id="material-type" name="fileType" data-material-type>
              ${MATERIAL_TYPES.map(([value, label]) => `<option value="${value}">${esc(label)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="field" data-material-file>
          <label for="material-file">File</label>
          <input id="material-file" name="file" type="file">
          <p class="form-note">PDF, PowerPoint, Word and image files up to 50 MB.</p>
        </div>
        <div class="field" data-material-link hidden>
          <label for="material-link-url">Link URL</label>
          <input id="material-link-url" name="linkUrl" type="url" placeholder="https://…" maxlength="2000">
          <p class="form-note">Use a full http or https address. YouTube and Vimeo links work well for videos.</p>
        </div>
        <div class="form-grid two">
          <div class="field">
            <label for="material-subject">Subject <span class="muted small">(optional)</span></label>
            <select id="material-subject" name="subjectId">
              <option value="">General</option>
              ${data.subjects.map(subject => `<option value="${subject.id}">${esc(subject.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <span class="field-label">Classes</span>
            <div class="check-group material-class-list">
              ${data.classes.map(cls => `
                <label class="check-row">
                  <input type="checkbox" name="classIds" value="${cls.id}" checked>
                  <span>${esc(cls.name)}</span>
                </label>`).join("")}
            </div>
          </div>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Add material</button>
        </div>
      </form>
    </div>`);
  applyMaterialKind();
}

function heroLevelArt() {
  const p = state.progress;
  if (!p || !p.level) {
    return `
      <div class="hero-art" aria-hidden="true">
        <span class="hero-orb one"></span>
        <span class="hero-orb two"></span>
        <span class="hero-orb three"></span>
        <span class="hero-note">Keep going! ✦</span>
      </div>`;
  }

  const level = p.level;
  const streak = p.streak || {};
  const percent = Math.max(0, Math.min(100, Number(level.progressPct) || 0));
  const circumference = (2 * Math.PI * 52).toFixed(2);
  const flames = "🔥".repeat(Math.min(Math.max(Number(streak.current) || 0, 1), 3));

  return `
    <div class="hero-level">
      <div class="hero-photo">
        <img src="/dashboard-hero.jpg?v=33" alt="" aria-hidden="true">
        <span class="hero-photo-shade" aria-hidden="true"></span>
        <div class="quest-ring hero-ring" data-ring-percent="${percent}" role="img" aria-label="Level ${esc(level.number)}, ${percent}% toward level ${esc(level.nextNumber)}">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle class="ring-track" cx="60" cy="60" r="52"></circle>
            <circle class="ring-value" cx="60" cy="60" r="52" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"></circle>
          </svg>
          <span class="ring-center"><strong>LV ${esc(level.number)}</strong><small data-ring-number>0%</small></span>
        </div>
      </div>
      <span class="hero-level-title">${esc(level.title || "Starter")}</span>
      <span class="hero-note">${flames} ${esc(streak.current || 0)} day streak</span>
    </div>`;
}

function dashboardQuestBoard() {
  const p = state.progress;
  if (!p) return "";

  const level = p.level || {};
  const streak = p.streak || {};
  const quests = [
    {
      icon: "⚡", title: "Daily spark", goal: 1,
      value: streak.activeToday ? 1 : 0,
      detail: streak.activeToday ? "Quiz submitted today — streak alive!" : "Submit one quiz today to keep your streak going.",
      label: "Find a quiz", action: "scroll-quizzes"
    },
    {
      icon: "🏅", title: "Badge hunter", goal: 3,
      value: Math.min(Number(p.badgesEarned) || 0, 3),
      detail: "Collect three badges on your reward journey.",
      label: "See badges", action: "nav", view: "rewards"
    },
    {
      icon: "🔥", title: "Streak builder", goal: 3,
      value: Math.min(Number(streak.current) || 0, 3),
      detail: "Keep a three-day quiz streak.",
      label: "See rewards", action: "nav", view: "rewards"
    },
    {
      icon: "⭐", title: "XP climber", goal: 500,
      value: Math.min(Number(level.xp) || 0, 500),
      detail: "Earn 500 XP across all your attempts.",
      label: "See progress", action: "nav", view: "rewards"
    }
  ];

  return `
    <section class="panel quest-board">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">Your quests</h2>
          <span class="cell-sub">Small wins add up — every attempt moves a bar.</span>
        </div>
        <span class="pill">${quests.filter(item => item.value >= item.goal).length}/${quests.length} complete</span>
      </div>
      <div class="panel-body quest-grid">
        ${quests.map((quest, index) => {
          const done = quest.value >= quest.goal;
          const percent = Math.round((quest.value / quest.goal) * 100);
          return `
            <article class="quest-tile ${done ? "is-done" : ""}" data-reveal style="--reveal-delay: ${Math.min(index * 60, 240)}ms">
              <span class="quest-tile-icon" aria-hidden="true">${quest.icon}</span>
              <div class="quest-tile-main">
                <div class="quest-tile-head">
                  <strong>${esc(quest.title)}</strong>
                  <span>${done ? "✓ Done" : `${esc(quest.value)}/${esc(quest.goal)}`}</span>
                </div>
                <span class="progress-track quest-tile-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="${esc(quest.title)} progress" data-quest-fill data-target="${percent}" style="--bar-width: 0%"><span></span></span>
                <small>${esc(quest.detail)}</small>
              </div>
              <button type="button" class="btn btn-sm ${done ? "btn-ghost" : "btn-primary"}" data-action="${esc(quest.action)}"${quest.view ? ` data-view="${esc(quest.view)}"` : ""}>${esc(quest.label)}</button>
            </article>`;
        }).join("")}
      </div>
    </section>`;
}

function studentHero() {
  const d = state.data;
  const p = state.progress;
  const firstName = String(state.user.name || "student").trim().split(/\s+/)[0] || "student";
  const open = Number(d.stats.available) || 0;
  const message = open
    ? `You have ${open} open ${open === 1 ? "quiz" : "quizzes"} waiting. Pick one and show what you know!`
    : "No quizzes are open right now. Review your results while your teacher prepares the next one.";

  return `
    <section class="student-hero">
      <div class="hero-copy">
        <span class="hero-eyebrow">Your learning space</span>
        <h1 class="hero-title">Hi ${esc(firstName)}, let's make today count!</h1>
        <p class="hero-subtitle">${esc(message)}</p>
        ${p ? `
          <div class="xp-strip">
            <span class="xp-level"><small>LV</small> ${esc(p.level.number)}</span>
            <div class="xp-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Number(p.level.progressPct) || 0}" aria-label="Progress to level ${esc(p.level.nextNumber)}">
              <span style="--bar-width: ${Number(p.level.progressPct) || 0}%"></span>
            </div>
            <span class="xp-caption"><strong data-stat-value>${esc(p.level.xp)}</strong> XP · ${esc(p.level.xpToNext)} to LV ${esc(p.level.nextNumber)}</span>
            <span class="xp-streak" title="${esc(p.streak.current)}-day quiz streak">🔥 ${esc(p.streak.current)}</span>
          </div>` : ""}
        <div class="hero-actions">
          <button type="button" class="btn btn-primary" data-action="scroll-quizzes">Find a quiz</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="brain">Play Brain Sprint</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="word">Play Word Quest</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="leaderboard">Class leaderboard</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="rewards">My rewards</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="results">See my progress</button>
        </div>
      </div>
      ${heroLevelArt()}
    </section>`;
}

function renderStudentDashboard() {
  const d = state.data;
  return `
    ${studentHero()}
    <div class="stat-grid">
      ${statCard("Class", d.class ? d.class.name : "Unassigned", "", "blue")}
      ${statCard("Open quizzes", d.stats.available, "Ready for you", "green")}
      ${statCard("Quizzes taken", d.stats.quizzesTaken, "Every try counts", "purple")}
      ${statCard("Average", `${d.stats.average}%`, "Best attempt per quiz", "gold")}
      ${statCard("Passed", d.stats.passed, `Best score of ${esc(d.settings.passMark)}% or more`, "coral")}
    </div>
    ${dashboardQuestBoard()}
    <section class="brain-promo">
      <span class="brain-promo-icon" aria-hidden="true">⚡</span>
      <div class="brain-promo-copy">
        <span class="eyebrow">Brain break</span>
        <h2>Brain Sprint is always open</h2>
        <p>Sixty seconds of number targets, sequences and pattern grids. Practice only, with its own school leaderboard — exam results stay untouched.</p>
      </div>
      <button type="button" class="btn btn-primary" data-action="nav" data-view="brain">Play now</button>
    </section>
    <section class="brain-promo word-promo">
      <span class="brain-promo-icon" aria-hidden="true">🔎</span>
      <div class="brain-promo-copy">
        <span class="eyebrow">Word Quest</span>
        <h2>Find the hidden words, build your combo</h2>
        <p>A ten-by-ten puzzle with seven words, score multipliers, paid hints and a separate school board. Every find is a little win.</p>
      </div>
      <button type="button" class="btn btn-primary" data-action="nav" data-view="word">Start quest</button>
    </section>
    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">How attempts work</h2></div>
        <div class="panel-body stack">
          <div class="notice"><strong>Practice</strong> is available only when your teacher enables it. It is untimed and${d.settings.showSolutions ? " shows the correct answer and worked solution immediately after each question" : " does not reveal answers until your administrator enables worked solutions"}.</div>
          <div class="notice warn"><strong>Exam</strong> is timed and never reveals correctness until you submit. Once you choose an answer, it cannot be changed.</div>
          <p class="form-note">Starting the same mode again resumes an unfinished attempt. ${!d.settings.allowRetakes
            ? "Retakes are disabled; each quiz can be submitted once."
            : d.settings.maxAttempts > 0
              ? `You may submit up to ${esc(d.settings.maxAttempts)} attempt${d.settings.maxAttempts === 1 ? "" : "s"} per quiz.`
              : "You may submit multiple practice or exam attempts."}</p>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">Announcements</h2></div>
        <div class="panel-body">
          ${d.announcements.length ? `
            <div class="stack">
              ${d.announcements.map(item => `
                <article>
                  <p class="small pre-line"><strong>${esc(item.authorName)}</strong> · ${esc(fmtDate(item.createdAt))}</p>
                  <p class="small mt-025 pre-line">${esc(item.text)}</p>
                </article>`).join("")}
            </div>` : emptyState("No announcements", "Your teachers have not posted any notices yet.")}
        </div>
      </section>
    </div>
    <div class="page-head mt-16" id="student-quizzes">
      <div>
        <span class="eyebrow">Your class</span>
        <h2 class="page-title page-title-sm">Quizzes</h2>
      </div>
    </div>
    ${d.quizzes.length ? `
      <div class="quiz-grid">
        ${d.quizzes.map((quiz, index) => {
          const available = quiz.availability === "open";
          const status = quiz.availability === "scheduled"
            ? badge("Scheduled", "brand")
            : quiz.availability === "closed"
              ? badge("Closed", "neutral")
              : badge("Open", "ok");
          const closedNote = quiz.availability === "scheduled"
            ? "This quiz has not opened yet."
            : "This quiz window has ended.";
          return `
          <article class="quiz-card tone-${index % 5}">
            <div class="quiz-card-head">
              <h3><span class="quiz-icon" aria-hidden="true">${esc(subjectName(quiz.subjectId).slice(0, 1).toUpperCase())}</span>${esc(quiz.title)}</h3>
              ${status}
            </div>
            <div class="quiz-meta">
              <span>${esc(quiz.questionCount)} question${quiz.questionCount === 1 ? "" : "s"}</span>
              <span>${esc(quiz.minutes)} min</span>
              <span>${esc(quiz.attempts)} submitted attempt${quiz.attempts === 1 ? "" : "s"}</span>
            </div>
            ${quiz.startAt || quiz.endAt ? `<p class="quiz-schedule">🗓 ${esc(scheduleText(quiz))}</p>` : ""}
            ${quiz.bestPct === null
              ? `<p class="muted small">No submitted attempt yet.</p>`
              : `<p class="quiz-score"><span>Best score</span><strong>${esc(quiz.bestPct)}%</strong><span class="muted">last ${esc(fmtDate(quiz.lastSubmittedAt))}</span></p>
                 <div class="quiz-score-bar" aria-hidden="true"><span style="--bar-width: ${Number(quiz.bestPct)}%"></span></div>`}
            ${quiz.bestPct !== null ? `<p class="quiz-hint">${Number(quiz.bestPct) >= Number(d.settings.passMark) ? "Nice work — you passed this one!" : "Try again and beat your best score."}</p>` : ""}
            <div class="quiz-actions">
              ${available ? `
                ${quiz.allowPractice !== false
                  ? `<button type="button" class="btn btn-primary btn-sm" data-action="start-quiz" data-id="${quiz.id}" data-mode="Practice">Practice</button>`
                  : `<span class="muted small">Practice is off for this quiz</span>`}
                <button type="button" class="btn btn-sm" data-action="start-quiz" data-id="${quiz.id}" data-mode="Exam">Start exam</button>` : `<span class="muted small">${esc(closedNote)}</span>`}
            </div>
          </article>`;
        }).join("")}
      </div>` : emptyState("No quizzes yet", "When your teacher publishes a quiz for your class, it will appear here.")}`;
}

/* Brain Sprint */

const BRAIN_PERIODS = [
  ["week", "This week"],
  ["last-week", "Last week"],
  ["all", "All time"]
];

async function loadBrainSession() {
  const result = await api("/game/session");
  state.brainRules = result.rules;
  state.brainSession = result.session;
  state.brainEndsAt = result.session ? new Date(result.session.endsAt).getTime() : null;
  state.brainFeedback = null;
  if (!result.session) state.brainSummary = null;
  return result;
}

async function loadBrainLeaderboard() {
  const period = encodeURIComponent(state.brainPeriod || "week");
  state.brainLeaderboard = await api(`/game/leaderboard?period=${period}`);
  return state.brainLeaderboard;
}

function stopBrainTimer() {
  if (state.brainTimer) clearInterval(state.brainTimer);
  state.brainTimer = null;
}

function syncBrainTimer() {
  const shouldRun = state.screen === "app"
    && state.view === "brain"
    && state.brainSession
    && state.brainSession.status === "in_progress";
  if (!shouldRun) {
    stopBrainTimer();
    return;
  }
  if (!state.brainTimer) {
    state.brainTimer = setInterval(brainTick, 250);
  }
  updateBrainTimerDisplay();
}

function updateBrainTimerDisplay() {
  const timerEl = document.getElementById("brain-timer");
  if (!timerEl) return;
  const seconds = state.brainEndsAt
    ? Math.max(0, Math.ceil((state.brainEndsAt - Date.now()) / 1000))
    : 0;
  timerEl.textContent = formatClock(seconds);
  timerEl.classList.toggle("urgent", seconds <= 10);

  const progressEl = document.getElementById("brain-progress");
  if (progressEl) {
    progressEl.value = Math.min(Number(progressEl.max) || 60, seconds);
    progressEl.setAttribute("aria-valuetext", `${formatClock(seconds)} remaining`);
  }

  const liveEl = document.getElementById("brain-timer-live");
  if (liveEl && seconds <= 10 && state.brainTimerMilestone !== "ten") {
    state.brainTimerMilestone = "ten";
    liveEl.textContent = "10 seconds left.";
  }
}

function brainTick() {
  if (!state.brainSession || state.brainFinishing) return;
  const seconds = state.brainEndsAt
    ? Math.max(0, Math.ceil((state.brainEndsAt - Date.now()) / 1000))
    : 0;
  updateBrainTimerDisplay();
  if (seconds <= 0) {
    stopBrainTimer();
    toast("Time is up — saving your round.", "warn");
    finishBrainRound(true).catch(error => toast(error.message, "error"));
  }
}

function brainRuleChips() {
  const rules = state.brainRules;
  if (!rules) return "";
  return `
    <div class="brain-rules">
      <span class="pill">${esc(rules.roundSeconds)}s round</span>
      <span class="pill">+${esc(rules.basePoints)} per correct</span>
      <span class="pill">Streak up to ${esc(rules.maxMultiplier)}×</span>
      <span class="pill warn">−${esc(rules.wrongPenaltySeconds)}s on a miss</span>
      <span class="pill">+${esc(rules.dailyBonusPoints)} daily bonus</span>
    </div>`;
}

function brainBoardRows(limit = 5) {
  const rows = (state.brainLeaderboard && state.brainLeaderboard.leaderboard) || [];
  const shown = rows.slice(0, limit);
  if (!shown.length) return emptyState("No scores yet", "Complete a round to start the school board.");
  return `
    <ol class="brain-board-list">
      ${shown.map(row => `
        <li class="${Number(row.studentId) === Number(state.user.id) ? "is-you" : ""}">
          <span class="brain-board-rank">${esc(row.rank)}</span>
          <span class="brain-board-name">${esc(row.name)}${Number(row.studentId) === Number(state.user.id) ? '<small>You</small>' : ""}</span>
          <strong>${esc(row.points)}</strong>
        </li>`).join("")}
    </ol>`;
}

function renderBrainSprint() {
  if (state.brainSummary) {
    const summary = state.brainSummary;
    return `
      ${pageHead("Practice game", "Round complete", "Brain Sprint scores are kept on their own school-wide board.")}
      <section class="panel brain-summary">
        <div class="brain-summary-mark" aria-hidden="true">✦</div>
        <h2>${esc(summary.score)} points</h2>
        <p>${summary.dailyBonus
          ? `Including your +${esc(summary.dailyBonus)} first-round daily bonus.`
          : `Base score ${esc(summary.baseScore)} · no daily bonus left today.`}</p>
        <div class="brain-summary-stats">
          <span><strong>${esc(summary.correct)}</strong> correct</span>
          <span><strong>${esc(summary.wrong)}</strong> missed</span>
          <span><strong>${esc(summary.bestStreak)}</strong> best streak</span>
          <span><strong>${esc(summary.answered)}</strong> puzzles</span>
        </div>
        <div class="toolbar mt-1">
          <button type="button" class="btn btn-primary" data-action="brain-start">Play again</button>
          <button type="button" class="btn" data-action="nav" data-view="brain">School board</button>
          <button type="button" class="btn btn-ghost" data-action="nav" data-view="dashboard">Back to dashboard</button>
        </div>
      </section>
      ${brainLeaderboardPanel()}`;
  }

  const session = state.brainSession;
  if (!session || !session.puzzle) {
    return `
      ${pageHead("Practice game", "Brain Sprint", "A 60-second mixed puzzle sprint. Always available, always separate from exams.")}
      <section class="panel brain-intro">
        <div class="brain-intro-copy">
          <span class="eyebrow">Ready when you are</span>
          <h2>Three puzzles, one minute, endless rounds.</h2>
          <p>Rotate through number targets, sequences and pattern grids. Every answer is checked on the server, so only real rounds reach the leaderboard.</p>
          ${brainRuleChips()}
          <div class="toolbar mt-1">
            <button type="button" class="btn btn-primary btn-lg" data-action="brain-start">Start a sprint</button>
          </div>
        </div>
        <div class="brain-intro-art" aria-hidden="true">
          <span>7</span><span>×</span><span>?</span>
          <small>Think fast · streak hard</small>
        </div>
      </section>
      ${brainLeaderboardPanel()}`;
  }

  const puzzle = session.puzzle;
  const feedback = state.brainFeedback;
  const options = puzzle.options.map((option, index) => {
    return `
      <button type="button" class="brain-option" data-action="brain-answer" data-index="${index}" ${state.brainBusy || state.brainFinishing ? "disabled" : ""}>
        <span class="brain-option-key">${letter(index)}</span>
        <span>${esc(option)}</span>
      </button>`;
  }).join("");

  let visual = "";
  if (puzzle.type === "target") {
    visual = `<div class="brain-expression">${esc(puzzle.expression)}</div>`;
  } else if (puzzle.type === "sequence") {
    visual = `<div class="brain-sequence">${(puzzle.sequence || []).map(value => `<span>${esc(value)}</span>`).join("")}<span class="is-next">?</span></div>`;
  } else {
    visual = `
      <div class="brain-grid" role="img" aria-label="Three by three number pattern with one missing tile">
        ${(puzzle.cells || []).map((value, index) => `
          <span class="brain-cell ${index === puzzle.missingIndex ? "is-missing" : ""}">${value === null ? "?" : esc(value)}</span>`).join("")}
      </div>`;
  }

  const feedbackHtml = feedback
    ? `<div class="brain-feedback ${feedback.correct ? "is-correct" : "is-wrong"}" role="status">
        <strong>${feedback.correct ? `Correct · +${esc(feedback.earned)} points` : `Not quite · −${esc(feedback.penaltySeconds)}s`}</strong>
        <span>${feedback.correct
          ? `Streak ${esc(session.streak)} · ${esc(session.multiplier)}× multiplier`
          : `Answer: ${esc(feedback.correctOption || "")}. Streak reset.`}</span>
      </div>`
    : "";

  return `
    <div class="brain-shell">
      <header class="brain-top">
        <div class="brain-top-inner">
          <div class="runner-brand">
            ${brandMark()}
            <div>
              <strong>Brain Sprint</strong>
              <span>Practice arena · school-wide board</span>
            </div>
          </div>
          <div class="brain-timer" role="timer" aria-label="Time remaining">
            <span>Time left</span>
            <strong id="brain-timer" aria-hidden="true">--:--</strong>
            <progress id="brain-progress" max="60" value="60" aria-label="Time remaining"></progress>
            <span class="sr-only" id="brain-timer-live" role="status" aria-live="polite"></span>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-sm" data-action="brain-finish" ${state.brainBusy || state.brainFinishing ? "disabled" : ""}>${state.brainFinishing ? "Saving…" : "Finish round"}</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="brain-leave">Leave</button>
          </div>
        </div>
      </header>
      <main class="page brain-main" id="main-content" tabindex="-1">
        <div class="brain-stats">
          <div><span>Score</span><strong>${esc(session.score)}</strong></div>
          <div><span>Streak</span><strong>${esc(session.streak)}</strong></div>
          <div><span>Multiplier</span><strong>${esc(session.multiplier)}×</strong></div>
          <div><span>Solved</span><strong>${esc(session.correct)}/${esc(session.answered)}</strong></div>
        </div>
        <section class="panel brain-puzzle">
          <div class="panel-head">
            <h2 class="panel-title">${esc(puzzle.label)}</h2>
            <span class="pill">Puzzle ${esc(session.position + 1)}</span>
          </div>
          <div class="panel-body">
            <p class="brain-prompt">${esc(puzzle.prompt)}</p>
            ${visual}
            ${feedbackHtml}
            <div class="brain-options">${options}</div>
          </div>
        </section>
      </main>
    </div>`;
}

function brainLeaderboardPanel() {
  const period = state.brainLeaderboard?.period || { key: state.brainPeriod, label: "This week" };
  const you = state.brainLeaderboard?.you;
  return `
    <section class="panel mt-16">
      <div class="panel-head">
        <h2 class="panel-title">Brain Sprint · school board</h2>
        <div class="toolbar">
          <label class="lb-picker">
            <span class="sr-only">Brain Sprint leaderboard period</span>
            <select data-brain-period>
              ${BRAIN_PERIODS.map(([value, label]) => `<option value="${value}" ${value === period.key ? "selected" : ""}>${label}</option>`).join("")}
            </select>
          </label>
          <button type="button" class="btn btn-sm" data-action="refresh-brain-board">Refresh</button>
        </div>
      </div>
      <div class="panel-body">
        ${you && you.rank ? `<p class="small mb-1">You are <strong>#${esc(you.rank)}</strong> with ${esc(you.points)} points across ${esc(you.rounds)} round${you.rounds === 1 ? "" : "s"}.</p>` : ""}
        ${brainBoardRows()}
        <p class="form-note mt-1">${esc(period.label)} · ${esc(state.brainLeaderboard?.roundsCount || 0)} completed rounds counted. Exam scores never appear here.</p>
      </div>
    </section>`;
}

async function startBrainRound() {
  if (state.brainBusy || state.brainFinishing) return;
  state.brainBusy = true;
  render();
  try {
    const result = await api("/game/start", { method: "POST", body: {} });
    state.brainSession = result.session;
    state.brainRules = result.rules;
    state.brainEndsAt = new Date(result.session.endsAt).getTime();
    state.brainFeedback = null;
    state.brainSummary = null;
    state.brainTimerMilestone = "";
    toast(result.session.score > 0 ? "Sprint resumed." : "Sprint started — think fast!", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    state.brainBusy = false;
    render();
    focusMainContent();
  }
}

async function answerBrain(chosenIndex) {
  const session = state.brainSession;
  if (!session || state.brainBusy || state.brainFinishing) return;
  const position = Number(session.position);
  state.brainBusy = true;
  render();
  try {
    const result = await api("/game/answer", {
      method: "POST",
      body: { sessionId: session.sessionId, position, chosenIndex }
    });
    state.brainSession = result.session;
    state.brainEndsAt = new Date(result.session.endsAt).getTime();
    state.brainFeedback = result.answer;
    if (result.answer.penaltySeconds) {
      state.brainTimerMilestone = "";
    }
  } catch (error) {
    if (error.status === 410) {
      await finishBrainRound(true);
      return;
    }
    if (error.status === 409) {
      await loadBrainSession();
      toast(error.message, "warn");
    } else {
      toast(error.message, "error");
    }
  } finally {
    state.brainBusy = false;
    render();
  }
}

async function finishBrainRound(auto = false) {
  const session = state.brainSession;
  if (!session || state.brainFinishing) return;
  state.brainFinishing = true;
  stopBrainTimer();
  render();
  try {
    const result = await api("/game/finish", {
      method: "POST",
      body: { sessionId: session.sessionId }
    });
    state.brainSummary = result.summary;
    state.brainSession = null;
    state.brainEndsAt = null;
    state.brainFeedback = null;
    await loadBrainLeaderboard();
    toast(`Sprint saved: ${result.summary.score} points${result.summary.dailyBonus ? " including your daily bonus" : ""}.`, "success");
    if (result.summary.dailyBonus || Number(result.summary.bestStreak) >= 4) celebrate();
  } catch (error) {
    if (error.status === 409 || error.status === 404) {
      await loadBrainSession();
    } else {
      toast(error.message, "error");
    }
  } finally {
    state.brainFinishing = false;
    if (!auto) focusMainContent();
    render();
  }
}

function leaveBrainRound() {
  if (!window.confirm("Leave this sprint? Your unfinished round will expire and its score will not be saved.")) return;
  stopBrainTimer();
  state.brainSession = null;
  state.brainEndsAt = null;
  state.brainFeedback = null;
  state.brainSummary = null;
  state.view = "dashboard";
  render();
  focusMainContent();
  scrollToTop();
}

/* Word Quest */

const WORD_PERIODS = [
  ["week", "This week"],
  ["last-week", "Last week"],
  ["all", "All time"]
];

async function loadWordSession() {
  const result = await api("/word-search/session");
  state.wordRules = result.rules;
  state.wordSession = result.session;
  state.wordEndsAt = result.session ? new Date(result.session.endsAt).getTime() : null;
  state.wordSelection = [];
  if (!result.session) state.wordSummary = null;
  return result;
}

async function loadWordLeaderboard() {
  const period = encodeURIComponent(state.wordPeriod || "week");
  state.wordLeaderboard = await api(`/word-search/leaderboard?period=${period}`);
  return state.wordLeaderboard;
}

function stopWordTimer() {
  if (state.wordTimer) clearInterval(state.wordTimer);
  state.wordTimer = null;
}

function updateWordTimerDisplay() {
  const timerEl = document.getElementById("word-timer");
  if (!timerEl) return;
  const total = Number(state.wordRules && state.wordRules.roundSeconds) || 90;
  const seconds = state.wordEndsAt
    ? Math.max(0, Math.ceil((state.wordEndsAt - Date.now()) / 1000))
    : 0;
  timerEl.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  const progressEl = document.getElementById("word-progress");
  if (progressEl) {
    progressEl.max = String(total);
    progressEl.value = String(Math.min(total, seconds));
  }

  const liveEl = document.getElementById("word-timer-live");
  if (liveEl && seconds <= 10 && state.wordTimerMilestone !== "ten") {
    state.wordTimerMilestone = "ten";
    liveEl.textContent = "10 seconds left";
  }
}

function wordTick() {
  if (!state.wordSession || state.wordFinishing) return;
  updateWordTimerDisplay();
  const seconds = state.wordEndsAt
    ? Math.max(0, Math.ceil((state.wordEndsAt - Date.now()) / 1000))
    : 0;
  if (seconds <= 0) {
    stopWordTimer();
    finishWordRound(true).catch(error => toast(error.message, "error"));
  }
}

function syncWordTimer() {
  const active = state.screen === "app"
    && state.view === "word"
    && state.wordSession
    && state.wordSession.status === "in_progress";
  if (!active) {
    stopWordTimer();
    return;
  }
  if (!state.wordTimer) state.wordTimer = setInterval(wordTick, 250);
  updateWordTimerDisplay();
}

function wordLetterAt(rows, index) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const size = Number(rows[0].length) || rows.length;
  const row = Math.floor(Number(index) / size);
  const col = Number(index) % size;
  return (rows[row] || "")[col] || "";
}

function wordCellLabel(session, index) {
  const size = Number(session.size) || 10;
  const row = Math.floor(Number(index) / size) + 1;
  const col = (Number(index) % size) + 1;
  const letter = wordLetterAt(session.rows, index);
  const selected = state.wordSelection.includes(Number(index));
  return `${letter}, row ${row}, column ${col}${selected ? ", selected" : ""}`;
}

function wordMultiplierLabel() {
  const rules = state.wordRules || {};
  const combo = Number(state.wordSession && state.wordSession.combo) || 0;
  const step = Number(rules.comboStep) || 0.25;
  const max = Number(rules.maxMultiplier) || 2.5;
  const value = Math.min(max, 1 + combo * step);
  return `×${String(value).replace(/\.00$/, "").replace(/0$/, "")}`;
}

function wordRulesChips() {
  const rules = state.wordRules;
  if (!rules) return "";
  return `
    <div class="word-rules">
      <span class="pill">${esc(rules.gridSize)}×${esc(rules.gridSize)} grid</span>
      <span class="pill">${esc(rules.wordCount)} hidden words</span>
      <span class="pill">${esc(rules.roundSeconds)} second round</span>
      <span class="pill">${esc(rules.basePoints)} pts per find</span>
      <span class="pill">×${esc(rules.maxMultiplier)} max combo</span>
      <span class="pill warn">−${esc(rules.hintCost)} pts per hint</span>
    </div>`;
}

function wordBoardRows(limit = 5) {
  const rows = (state.wordLeaderboard && state.wordLeaderboard.leaderboard) || [];
  const shown = rows.slice(0, limit);
  if (!shown.length) return emptyState("No scores yet", "Complete a quest to start the school board.");
  return `
    <ol class="brain-board-list">
      ${shown.map(row => `
        <li class="${Number(row.studentId) === Number(state.user.id) ? "is-you" : ""}">
          <span class="brain-board-rank">${esc(row.rank)}</span>
          <span class="brain-board-name">${esc(row.name)}${Number(row.studentId) === Number(state.user.id) ? '<small>You</small>' : ""}</span>
          <strong>${esc(row.points)}</strong>
        </li>`).join("")}
    </ol>`;
}

function wordLeaderboardPanel() {
  const period = state.wordLeaderboard?.period || { key: state.wordPeriod, label: "This week" };
  const you = state.wordLeaderboard?.you;
  return `
    <section class="panel mt-16">
      <div class="panel-head">
        <h2 class="panel-title">Word Quest · school board</h2>
        <div class="toolbar">
          <label class="lb-picker">
            <span class="sr-only">Word Quest leaderboard period</span>
            <select data-word-period>
              ${WORD_PERIODS.map(([value, label]) => `<option value="${value}" ${value === period.key ? "selected" : ""}>${label}</option>`).join("")}
            </select>
          </label>
          <button type="button" class="btn btn-sm" data-action="refresh-word-board">Refresh</button>
        </div>
      </div>
      <div class="panel-body">
        ${you && you.rank ? `<p class="small mb-1">You are <strong>#${esc(you.rank)}</strong> with ${esc(you.points)} points across ${esc(you.rounds)} quest${you.rounds === 1 ? "" : "s"}.</p>` : ""}
        ${wordBoardRows()}
        <p class="form-note mt-1">${esc(period.label)} · ${esc(state.wordLeaderboard?.roundsCount || 0)} completed quests counted. Exam scores never appear here.</p>
      </div>
    </section>`;
}

function wordGridHtml(session) {
  const foundCells = new Set(session.foundCells || []);
  const hintedCells = new Map((session.words || [])
    .filter(entry => Number.isInteger(entry.hintIndex))
    .map(entry => [Number(entry.hintIndex), entry.word]));

  return `
    <div class="word-grid" aria-label="Word search puzzle">
      ${(session.rows || []).join("").split("").map((letter, index) => {
        const classes = [
          "word-cell",
          foundCells.has(index) ? "is-found" : "",
          state.wordSelection.includes(index) ? "is-selected" : "",
          hintedCells.has(index) ? "is-hint" : ""
        ].filter(Boolean).join(" ");
        return `<button type="button" class="${classes}" data-action="word-cell" data-index="${index}"
          aria-label="${esc(wordCellLabel(session, index))}"
          ${state.wordBusy || state.wordFinishing ? "disabled" : ""}>${esc(letter)}</button>`;
      }).join("")}
    </div>`;
}

function wordSelectionPreview(session) {
  const letters = state.wordSelection.map(index => wordLetterAt(session.rows, index)).join("");
  return `
    <div class="word-selection" role="status" aria-live="polite">
      <span>Your selection</span>
      <strong id="word-selection-text">${letters ? esc(letters) : "—"}</strong>
    </div>`;
}

function wordTargetsHtml(session) {
  const size = Number(session.size) || 10;
  return `
    <ul class="word-target-list">
      ${(session.words || []).map(entry => {
        const hint = Number.isInteger(entry.hintIndex)
          ? `Hint: row ${Math.floor(entry.hintIndex / size) + 1}, column ${(entry.hintIndex % size) + 1}`
          : "";
        return `
          <li class="${entry.found ? "is-found" : ""}">
            <span class="word-target-word">${esc(entry.word)}</span>
            <small>${esc(entry.clue)}${hint ? ` · ${esc(hint)}` : ""}</small>
          </li>`;
      }).join("")}
    </ul>`;
}

function updateWordSelectionUi() {
  const session = state.wordSession;
  if (!session) return;
  const letters = state.wordSelection.map(index => wordLetterAt(session.rows, index)).join("");
  const text = document.getElementById("word-selection-text");
  if (text) text.textContent = letters || "—";

  appEl.querySelectorAll('[data-action="word-cell"]').forEach(cell => {
    const index = Number(cell.dataset.index);
    const selected = state.wordSelection.includes(index);
    cell.classList.toggle("is-selected", selected);
    cell.setAttribute("aria-label", wordCellLabel(session, index));
  });

  const check = appEl.querySelector('[data-action="word-check"]');
  if (check) check.disabled = state.wordSelection.length < 2 || state.wordBusy || state.wordFinishing;
}

function toggleWordCell(index) {
  const session = state.wordSession;
  if (!session || state.wordBusy || state.wordFinishing) return;
  const position = state.wordSelection.indexOf(Number(index));
  if (position >= 0) state.wordSelection.splice(position, 1);
  else state.wordSelection.push(Number(index));
  updateWordSelectionUi();
}

function clearWordSelection() {
  if (!state.wordSession || state.wordBusy || state.wordFinishing) return;
  state.wordSelection = [];
  updateWordSelectionUi();
}

function renderWordQuest() {
  if (state.wordSummary) {
    const summary = state.wordSummary;
    const perfect = Number(summary.found) === Number(summary.totalWords);
    return `
      ${pageHead("Practice game", "Quest complete", "Word Quest points stay on their own school board.",
        `<button type="button" class="btn" data-action="nav" data-view="dashboard">Back to dashboard</button>`)}
      <section class="panel word-summary">
        <div class="word-summary-mark" aria-hidden="true">${perfect ? "🏆" : "🔎"}</div>
        <h2>${perfect ? "Perfect sweep!" : "Nice hunting!"}</h2>
        <p>You found ${esc(summary.found)} of ${esc(summary.totalWords)} hidden words.</p>
        <div class="brain-summary-stats">
          <span>Score <strong>${esc(summary.score)}</strong></span>
          <span>Base <strong>${esc(summary.baseScore)}</strong></span>
          <span>Daily bonus <strong>+${esc(summary.dailyBonus)}</strong></span>
          <span>Best combo <strong>×${esc(summary.bestCombo ? (1 + summary.bestCombo * 0.25).toFixed(2).replace(/\.00$/, "") : 1)}</strong></span>
          <span>Hints <strong>${esc(summary.hintsUsed)}</strong></span>
          <span>Misses <strong>${esc(summary.wrong)}</strong></span>
        </div>
        <div class="toolbar">
          <button type="button" class="btn btn-primary" data-action="word-start">Play again</button>
          <button type="button" class="btn" data-action="refresh-word-board">Refresh school board</button>
        </div>
      </section>
      ${wordLeaderboardPanel()}`;
  }

  const session = state.wordSession;
  if (!session) {
    return `
      ${pageHead("Practice game", "Word Quest", "A hidden-word puzzle with combos, hints and its own school leaderboard.",
        `<button type="button" class="btn" data-action="nav" data-view="dashboard">Back to dashboard</button>`)}
      <section class="panel word-intro">
        <div class="word-intro-copy">
          <span class="eyebrow">Puzzle lab</span>
          <h2>Spot the words. Stack the combo.</h2>
          <p>Seven words are hiding in the grid. Tap their letters in order and check each find. Correct finds grow your multiplier; a miss resets it and adds three seconds. Hints reveal one cell for a small score cost.</p>
          ${wordRulesChips()}
          <div class="toolbar mt-16">
            <button type="button" class="btn btn-primary btn-lg" data-action="word-start" ${state.wordBusy ? "disabled" : ""}>${state.wordBusy ? "Preparing…" : "Start a quest"}</button>
            <button type="button" class="btn" data-action="nav" data-view="brain">Try Brain Sprint</button>
          </div>
        </div>
        <div class="word-intro-art" aria-hidden="true">
          <span>W</span><span>O</span><span>R</span><span>D</span>
          <em>find me</em>
        </div>
      </section>
      ${wordLeaderboardPanel()}`;
  }

  const hintCost = Number(state.wordRules && state.wordRules.hintCost) || 30;
  return `
    ${pageHead("Practice game", "Word Quest", "Find every hidden word before the timer runs out.")}
    <div class="word-shell">
      <header class="word-top">
        <div class="word-top-inner">
          <div class="word-brand">
            <span class="word-brand-mark" aria-hidden="true">🔎</span>
            <div><strong>Word Quest</strong><span>Find · combine · score</span></div>
          </div>
          <div class="word-timer" role="timer" aria-label="Time remaining">
            <strong id="word-timer" aria-hidden="true">--:--</strong>
            <progress id="word-progress" max="90" value="90"></progress>
            <span class="sr-only" id="word-timer-live" role="status" aria-live="polite"></span>
          </div>
          <div class="word-top-actions">
            <button type="button" class="btn btn-sm" data-action="word-finish" ${state.wordBusy || state.wordFinishing ? "disabled" : ""}>${state.wordFinishing ? "Saving…" : "Finish round"}</button>
            <button type="button" class="btn btn-sm btn-ghost" data-action="word-leave" ${state.wordFinishing ? "disabled" : ""}>Leave</button>
          </div>
        </div>
      </header>
      <main class="page word-main" id="main-content" tabindex="-1">
        <div class="word-stats">
          <span>Score <strong>${esc(session.score)}</strong></span>
          <span>Words <strong>${esc(session.found)}/${esc(session.total)}</strong></span>
          <span>Combo <strong>${wordMultiplierLabel()}</strong></span>
          <span>Misses <strong>${esc(session.wrong)}</strong></span>
        </div>
        <div class="word-play-grid">
          <section class="panel word-board-panel">
            <div class="panel-head">
              <div>
                <h2 class="panel-title">Puzzle grid</h2>
                <span class="cell-sub">Tap letters in order, then check your word. Tap again to undo.</span>
              </div>
              <span class="pill">${esc(session.size)}×${esc(session.size)}</span>
            </div>
            <div class="panel-body">
              ${wordGridHtml(session)}
              ${wordSelectionPreview(session)}
              <div class="toolbar">
                <button type="button" class="btn btn-primary" data-action="word-check" ${state.wordSelection.length < 2 || state.wordBusy || state.wordFinishing ? "disabled" : ""}>${state.wordBusy ? "Checking…" : "Check word"}</button>
                <button type="button" class="btn" data-action="word-clear" ${state.wordBusy || state.wordFinishing || !state.wordSelection.length ? "disabled" : ""}>Clear</button>
                <button type="button" class="btn btn-ghost" data-action="word-hint" ${state.wordBusy || state.wordFinishing ? "disabled" : ""}>Hint · −${hintCost}</button>
              </div>
            </div>
          </section>
          <section class="panel word-targets">
            <div class="panel-head">
              <h2 class="panel-title">Words to find</h2>
              <span class="pill">${esc(session.found)}/${esc(session.total)}</span>
            </div>
            <div class="panel-body">${wordTargetsHtml(session)}</div>
          </section>
        </div>
      </main>
    </div>`;
}

async function startWordRound() {
  if (state.wordBusy || state.wordFinishing) return;
  state.wordBusy = true;
  render();
  try {
    const result = await api("/word-search/start", { method: "POST", body: {} });
    state.wordRules = result.rules;
    state.wordSession = result.session;
    state.wordEndsAt = new Date(result.session.endsAt).getTime();
    state.wordSelection = [];
    state.wordSummary = null;
    state.wordTimerMilestone = "";
    toast(result.session.score > 0 ? "Quest resumed — keep going!" : "Quest started. Happy hunting!", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    state.wordBusy = false;
    render();
    focusMainContent();
  }
}

async function findSelectedWord() {
  const session = state.wordSession;
  if (!session || state.wordBusy || state.wordFinishing || state.wordSelection.length < 2) return;
  const cells = [...state.wordSelection];
  const word = cells.map(index => wordLetterAt(session.rows, index)).join("");
  state.wordBusy = true;
  render();

  try {
    const result = await api("/word-search/find", {
      method: "POST",
      body: { sessionId: session.sessionId, word, cells }
    });
    state.wordSession = result.session;
    state.wordEndsAt = new Date(result.session.endsAt).getTime();
    state.wordSelection = [];
    state.wordTimerMilestone = "";
    if (result.answer.correct) {
      toast(`Found ${word} · +${result.answer.earned} pts · ×${String(result.answer.multiplier).replace(/\.00$/, "")} combo`, "success");
      if (result.session.found >= result.session.total) celebrate();
    } else {
      toast("No match there — combo reset and +3 seconds.", "warn");
    }
  } catch (error) {
    toast(error.message, "error");
  } finally {
    state.wordBusy = false;
    render();
    focusMainContent();
  }
}

async function useWordHint() {
  const session = state.wordSession;
  if (!session || state.wordBusy || state.wordFinishing) return;
  state.wordBusy = true;
  render();

  try {
    const result = await api("/word-search/hint", {
      method: "POST",
      body: { sessionId: session.sessionId }
    });
    state.wordSession = result.session;
    state.wordEndsAt = new Date(result.session.endsAt).getTime();
    toast(`Hint revealed for ${result.hint.word} · −${result.hint.cost} pts`, "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    state.wordBusy = false;
    render();
    focusMainContent();
  }
}

async function finishWordRound(auto = false) {
  const session = state.wordSession;
  if (!session || state.wordFinishing) return;
  if (!auto && !session.found && !window.confirm("Finish without finding any words?")) return;

  state.wordFinishing = true;
  stopWordTimer();
  render();

  try {
    const result = await api("/word-search/finish", {
      method: "POST",
      body: { sessionId: session.sessionId }
    });
    state.wordSummary = result.summary;
    state.wordSession = null;
    state.wordEndsAt = null;
    state.wordSelection = [];
    await loadWordLeaderboard();
    if (result.summary.found > 0) celebrate();
    toast(result.alreadyFinished ? "Quest already saved." : `Quest saved · ${result.summary.score} points`, "success");
  } catch (error) {
    toast(error.message, "error");
    try {
      await loadWordSession();
    } catch {
      state.wordSession = null;
    }
  } finally {
    state.wordFinishing = false;
    render();
    focusMainContent();
  }
}

function leaveWordRound() {
  stopWordTimer();
  state.wordSession = null;
  state.wordEndsAt = null;
  state.wordSelection = [];
  state.wordSummary = null;
  render();
  focusMainContent();
}

function renderStudentResults() {
  const d = state.data;
  return `
    ${pageHead("Progress", "Your results", "Every attempt is a step forward. Open a result to see how you did.",
      `<button type="button" class="btn" data-action="nav" data-view="dashboard">Back to quizzes</button>`)}
    <div class="stat-grid">
      ${statCard("Quizzes taken", d.stats.quizzesTaken, "", "purple")}
      ${statCard("Average", `${d.stats.average}%`, "", "gold")}
      ${statCard("Passed", d.stats.passed, `Best score of ${esc(d.settings.passMark)}% or more`, "coral")}
    </div>
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">Submission history</h2></div>
      ${d.submissions.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Quiz</th><th>Mode</th><th>Score</th><th>Submitted</th><th></th></tr></thead>
            <tbody>
              ${d.submissions.map(item => `
                <tr>
                  <td><strong>${esc(item.quizTitle)}</strong></td>
                  <td>${badge(item.mode, item.mode === "Exam" ? "warn" : "brand")}</td>
                  <td><strong>${esc(item.pct)}%</strong><span class="cell-sub">${esc(item.score)}/${esc(item.total)}</span></td>
                  <td class="nowrap">${esc(fmtDate(item.submittedAt))}</td>
                  <td><button type="button" class="btn btn-sm btn-ghost" data-action="inspect-submission" data-id="${item.id}">Review</button></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>` : emptyState("No results yet", "Complete a practice or exam attempt to see your results here.", { label: "Find a quiz", action: "nav", view: "dashboard" })}
    </section>`;
}

/* Quiz attempt */

function beginAttempt(attempt) {
  clearTimer();
  stopBrainTimer();
  stopWordTimer();
  timerMilestone = "";
  state.attempt = attempt;
  state.currentIndex = 0;
  state.submitting = false;
  state.deadline = attempt.secondsRemaining === null || attempt.secondsRemaining === undefined
    ? null
    : Date.now() + Number(attempt.secondsRemaining) * 1000;
  startTimer();
  renderAttempt();
  window.scrollTo({ top: 0 });
  focusMainContent();
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Number(totalSeconds) || 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  }
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function startTimer() {
  clearTimer();
  if (!state.attempt || state.deadline === null) {
    updateTimerDisplay();
    return;
  }

  state.timer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
    updateTimerDisplay(remaining);
    if (remaining <= 0) {
      clearTimer();
      toast("Time is up. Submitting your attempt.", "warn");
      submitAttempt(true).catch(error => toast(error.message, "error"));
    }
  }, 1000);

  updateTimerDisplay();
}

function updateTimerDisplay(remaining) {
  const timerEl = document.getElementById("attempt-timer");
  const progressEl = document.getElementById("attempt-progress");
  const liveEl = document.getElementById("attempt-timer-live");
  if (!timerEl || !state.attempt) return;

  let seconds = remaining;
  if (seconds === undefined) {
    seconds = state.deadline === null ? null : Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
  }
  if (seconds === null) {
    timerEl.textContent = "Untimed";
    timerEl.classList.remove("urgent");
    return;
  }

  timerEl.textContent = formatClock(seconds);
  timerEl.classList.toggle("urgent", seconds <= 60);

  if (progressEl) {
    const max = Number(state.attempt.secondsRemaining) || 1;
    progressEl.max = max;
    progressEl.value = Math.min(max, seconds);
    progressEl.setAttribute("aria-valuetext", `${formatClock(seconds)} remaining`);
  }

  if (liveEl && seconds <= 60 && timerMilestone !== "minute") {
    timerMilestone = "minute";
    liveEl.textContent = "Under 1 minute remaining.";
  } else if (liveEl && seconds <= 300 && !timerMilestone) {
    timerMilestone = "five";
    liveEl.textContent = "5 minutes remaining.";
  }
}

function renderAttempt() {
  const attempt = state.attempt;
  if (!attempt) return;
  const snapshot = focusSnapshot();

  if (state.currentIndex < 0) state.currentIndex = 0;
  if (state.currentIndex >= attempt.questions.length) state.currentIndex = attempt.questions.length - 1;

  const question = attempt.questions[state.currentIndex];
  const answer = attempt.answers.find(item => item.position === question.position);
  const practice = attempt.mode === "Practice";
  const total = attempt.questions.length;
  const last = state.currentIndex === total - 1;

  const options = question.options.map((option, index) => {
    let classes = "option-btn";
    if (answer && answer.chosenIndex === index) classes += " chosen";
    if (practice && answer) {
      if (index === answer.correctIndex) classes += " correct";
      else if (answer.chosenIndex === index) classes += " wrong";
    }
    if (answer) classes += " locked";

    const check = practice && answer && (index === answer.correctIndex || answer.chosenIndex === index)
      ? `<span class="option-check" aria-hidden="true">${index === answer.correctIndex ? "✓" : "✕"}</span>`
      : "";

    return `
      <button type="button" class="${classes}" data-action="answer" data-position="${question.position}" data-index="${index}" ${answer ? "disabled" : ""}>
        <span class="option-letter">${letter(index)}</span>
        <span>${esc(option)}</span>
        ${check}
      </button>`;
  }).join("");

  let feedback = "";
  if (practice && answer) {
    feedback = `
      <div class="feedback ${answer.isCorrect ? "ok" : "bad"}">
        <strong><span class="feedback-mark" aria-hidden="true">${answer.isCorrect ? "✓" : "✕"}</span>${answer.isCorrect ? "Correct" : "Not quite"}</strong>
        <div>Correct answer: ${letter(answer.correctIndex)}. ${esc(question.options[answer.correctIndex] || "")}</div>
        <div class="solution"><strong>Worked solution</strong><br>${esc(answer.solution || "")}</div>
      </div>`;
  } else if (practice) {
    feedback = `<div class="notice">Practice mode gives instant feedback after you answer.</div>`;
  } else if (answer) {
    feedback = `<div class="notice">Answer locked. Exam answers cannot be changed.</div>`;
  } else {
    feedback = `<div class="notice warn">Choose one option. Exam correctness stays hidden until you submit.</div>`;
  }

  const palette = attempt.questions.map((item, index) => {
    const isAnswered = attempt.answers.some(entry => entry.position === item.position);
    const classes = ["palette-btn", isAnswered ? "answered" : "", index === state.currentIndex ? "current" : ""].filter(Boolean).join(" ");
    return `<button type="button" class="${classes}" data-action="goto-question" data-index="${index}">${index + 1}</button>`;
  }).join("");

  const timer = practice
    ? `<div class="runner-timer"><span>Mode</span><div class="timer-value">Practice</div></div>`
    : `<div class="runner-timer" role="timer" aria-label="Time remaining">
        <span>Time remaining</span>
        <div class="timer-value" id="attempt-timer" aria-hidden="true">--:--</div>
        <progress id="attempt-progress" max="${Number(attempt.secondsRemaining) || 1}" value="${Number(attempt.secondsRemaining) || 0}" aria-label="Time remaining"></progress>
        <span class="sr-only" id="attempt-timer-live" role="status" aria-live="polite"></span>
      </div>`;

  appEl.innerHTML = `
    <div class="runner-shell">
      <header class="runner-head">
        <div class="runner-head-inner">
          <div class="runner-brand">
            ${brandMark()}
            <div>
              <strong>${esc(attempt.quiz.title)}</strong>
              <span>${esc(attempt.quiz.className)} · ${esc(attempt.mode)} mode</span>
            </div>
          </div>
          <div class="runner-tools">
            ${timer}
            <button type="button" class="btn btn-ghost" data-action="exit-attempt">Exit</button>
            <button type="button" class="btn btn-primary" data-action="submit-attempt" ${state.submitting ? "disabled" : ""}>${state.submitting ? "Submitting…" : "Submit"}</button>
          </div>
        </div>
      </header>
      <div class="runner-layout">
        <aside class="palette">
          <div class="palette-head">
            <strong>Questions</strong>
            <span>${esc(attempt.answers.length)} of ${esc(total)} answered</span>
          </div>
          <div class="palette-grid">${palette}</div>
        </aside>
        <main class="runner-main" id="main-content" tabindex="-1">
          <section class="question-card">
            <div class="question-top">
              <div class="meta">
                <span class="pill">Question ${esc(state.currentIndex + 1)} of ${esc(total)}</span>
                <span class="pill">${esc(subjectOf(question))}</span>
                <span>${esc(question.options.length)} options</span>
              </div>
              ${badge(attempt.mode, practice ? "brand" : "warn")}
            </div>
            <p class="question-text">${esc(question.text)}</p>
            ${diagramHtml(question.diagramSvg)}
            <div class="option-grid">${options}</div>
            <div class="feedback-wrap" tabindex="-1">${feedback}</div>
            <div class="runner-actions">
              <div class="runner-actions-group">
                <button type="button" class="btn" data-action="prev-question" ${state.currentIndex === 0 ? "disabled" : ""}>Previous</button>
                <button type="button" class="btn" data-action="next-question" ${last ? "disabled" : ""}>Next</button>
              </div>
              <div class="runner-actions-group">
                <button type="button" class="btn btn-ghost" data-action="exit-attempt">Save &amp; exit</button>
                <button type="button" class="btn btn-primary" data-action="submit-attempt" ${state.submitting ? "disabled" : ""}>${state.submitting ? "Submitting…" : "Submit attempt"}</button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>`;

  updateTimerDisplay();

  const layout = appEl.querySelector(".runner-layout");
  const skipAnimation = snapshot && ["answer", "prev-question", "next-question", "goto-question"].includes(snapshot.action);
  motionViewKey = "attempt";
  if (layout && !skipAnimation) {
    animateEntrance(layout);
    staggerMotion(layout);
  }
  restoreFocus(snapshot);
}

async function startQuiz(quizId, mode) {
  const attempt = await api(`/student/quizzes/${quizId}/start`, {
    method: "POST",
    body: { mode }
  });
  beginAttempt(attempt);
}

async function answerQuestion(position, chosenIndex) {
  const attempt = state.attempt;
  if (!attempt) return;
  if (attempt.answers.some(item => item.position === position)) return;

  try {
    const result = await api(`/student/attempts/${attempt.attemptId}/answer`, {
      method: "POST",
      body: { position, chosenIndex }
    });
    const entry = { position, chosenIndex, ...(result.feedback || {}) };
    attempt.answers.push(entry);
    renderAttempt();
    animateAnswerFeedback(entry);
  } catch (error) {
    if (error.status === 410) {
      toast(error.message, "warn");
      clearTimer();
      state.attempt = null;
      state.view = "dashboard";
      await refresh();
      return;
    }
    if (error.status === 409) {
      toast(error.message, "warn");
      return;
    }
    throw error;
  }
}

async function submitAttempt(auto) {
  const attempt = state.attempt;
  if (!attempt || state.submitting) return;

  const unanswered = attempt.questions.length - attempt.answers.length;
  if (!auto && unanswered > 0) {
    const confirmed = window.confirm(`${unanswered} question${unanswered === 1 ? "" : "s"} still unanswered. Submit anyway?`);
    if (!confirmed) return;
  }

  const beforeXp = Number(state.progress && state.progress.level && state.progress.level.xp) || 0;
  state.submitting = true;
  renderAttempt();

  try {
    const result = await api(`/student/attempts/${attempt.attemptId}/submit`, {
      method: "POST",
      body: {}
    });
    clearTimer();
    state.attempt = null;
    state.submitting = false;
    state.view = "dashboard";
    await loadData();
    const gainedXp = Math.max(0, (Number(state.progress && state.progress.level && state.progress.level.xp) || 0) - beforeXp);
    state.lastXpGain = gainedXp;
    state.lastSubmissionId = result.submissionId;
    toast(`Attempt submitted: ${result.score}/${result.total} (${result.pct}%).${gainedXp ? ` +${gainedXp} XP earned!` : ""}`, "success");
    render();
    await openSubmission(result.submissionId);
    const passMark = Number((state.data && state.data.settings && state.data.settings.passMark) || 0);
    if (Number(result.pct) >= passMark) celebrate();
  } catch (error) {
    state.submitting = false;
    if (error.status === 410) {
      toast(error.message, "warn");
      clearTimer();
      state.attempt = null;
      state.view = "dashboard";
      await refresh();
      return;
    }
    renderAttempt();
    throw error;
  }
}

async function exitAttempt() {
  if (!state.attempt) return;
  const confirmed = window.confirm("Leave this attempt? Saved answers stay on the server, and an exam timer keeps running.");
  if (!confirmed) return;
  clearTimer();
  state.attempt = null;
  state.view = "dashboard";
  await refresh();
}

/* Modal content */

async function openSubmission(submissionId) {
  try {
    const data = await api(`/submissions/${Number(submissionId)}`);
    openModal(submissionHtml(data.submission));
  } catch (error) {
    toast(error.message, "error");
  }
}

function submissionHtml(submission) {
  const questions = submission.questions.map(question => {
    const answersVisible = question.correctIndex !== undefined;
    const options = question.options.map((option, index) => {
      let classes = "option-line";
      if (answersVisible && index === question.correctIndex) classes += " correct";
      else if (question.chosenIndex === index) classes += answersVisible ? " wrong" : " selected";
      return `<li class="${classes}"><strong>${letter(index)}</strong><span>${esc(option)}</span></li>`;
    }).join("");
    const answerLine = answersVisible
      ? `Your answer: ${question.chosenIndex === null ? "Not answered" : `${letter(question.chosenIndex)}. ${esc(question.options[question.chosenIndex])}`} · Correct answer: ${letter(question.correctIndex)}. ${esc(question.options[question.correctIndex])}`
      : `Your answer: ${question.chosenIndex === null ? "Not answered" : `${letter(question.chosenIndex)}. ${esc(question.options[question.chosenIndex])}`}`;

    return `
      <article class="review-card">
        <div class="review-head">
          <span class="pill">Question ${esc(question.position + 1)}</span>
          <span class="pill">${esc(subjectOf(question))}</span>
          ${answersVisible ? (question.isCorrect ? badge("Correct", "ok") : badge("Incorrect", "danger")) : ""}
        </div>
        <p class="question-text">${esc(question.text)}</p>
        ${diagramHtml(question.diagramSvg)}
        <ul class="option-list">${options}</ul>
        <p class="cell-sub">${esc(answerLine)}</p>
        ${answersVisible && question.solution ? `<div class="solution-box mt-055"><strong>Worked solution</strong>${esc(question.solution)}</div>` : ""}
      </article>`;
  }).join("");

  const pct = Number(submission.pct) || 0;
  const passMark = Number((state.data && state.data.settings && state.data.settings.passMark) || 0);
  const passed = pct >= passMark;
  const cheer = passed ? "Great work — you passed!" : "Keep practising — every attempt helps.";
  const studentProgress = state.user && state.user.role === "student" ? state.progress : null;
  const xpGain = Number(state.lastXpGain) || 0;

  return `
    <div class="modal-head">
      <div>
        <h2 id="modal-title">${esc(submission.quizTitle)}</h2>
        <p>${esc(submission.studentName)} · ${esc(submission.className)} · ${esc(fmtDate(submission.submittedAt))}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <div class="result-banner">
        <div class="score-ring ${passed ? "pass" : "review"}" data-score="${pct}" role="img" aria-label="${pct}% score">
          <span>${esc(submission.pct)}%</span>
        </div>
        <div class="result-banner-copy">
          <div class="result-score">
            <strong>${esc(submission.pct)}%</strong>
            <span class="muted">${esc(submission.score)} of ${esc(submission.total)} correct</span>
          </div>
          <p class="result-cheer">${cheer}</p>
          ${studentProgress && studentProgress.nextBadge ? `<p class="cell-sub">Next badge: <strong>${esc(studentProgress.nextBadge.name)}</strong> · ${esc(studentProgress.nextBadge.progressText)}</p>` : ""}
        </div>
        <div class="toolbar">${xpGain && Number(state.lastSubmissionId) === Number(submission.id) ? `<span class="xp-gain">+${xpGain} XP</span>` : ""}${badge(submission.mode, submission.mode === "Exam" ? "warn" : "brand")}</div>
      </div>
      <div class="review-list">${questions || emptyState("No questions", "This submission has no stored answers.")}</div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" data-action="close-modal">Close</button>
    </div>`;
}

function openTempPassword(user, password, title) {
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">${esc(title)}</h2>
        <p>${esc(user.name)} · ${esc(user.username)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <div class="notice warn">Share this password privately. It is shown only once, and the user must change it at their next sign-in.</div>
      <div class="field mt-09">
        <span class="field-label">Temporary password</span>
        <code class="code-display">${esc(password)}</code>
      </div>
      <p class="form-note mt-06">Previous sessions for this account have been ended where applicable.</p>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn" data-action="copy-text" data-text="${esc(password)}">Copy password</button>
      <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
    </div>`);
}

function openImportResult(result) {
  state.importCredentials = result.created || [];
  const createdRows = state.importCredentials.length ? `
    <div class="table-wrap mt-09">
      <table>
        <thead><tr><th>Name</th><th>Class</th><th>Username</th><th>Temporary password</th></tr></thead>
        <tbody>
          ${state.importCredentials.map(item => `
            <tr>
              <td><strong>${esc(item.name)}</strong></td>
              <td>${esc(item.className)}</td>
              <td>${esc(item.username)}</td>
              <td><code>${esc(item.temporaryPassword)}</code></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>` : "";

  const issues = [
    ...(result.skipped || []).map(item => `Row ${item.rowNumber}: ${item.name} - ${item.reason}`),
    ...(result.failed || []).map(item => `Row ${item.rowNumber}: ${item.name || "Unknown"} - ${item.reason}`)
  ];

  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Student import complete</h2>
        <p>${esc(result.summary.created)} created, ${esc(result.summary.skipped)} skipped, ${esc(result.summary.failed)} failed.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">Close</button>
    </div>
    <div class="modal-body">
      ${state.importCredentials.length ? `
        <div class="notice warn">Share these credentials privately. Passwords are shown only now, and each student must change theirs at first sign-in.</div>
        ${createdRows}` : `<div class="notice">No new students were created.</div>`}
      ${issues.length ? `
        <div class="field mt-09">
          <span class="field-label">Rows that need attention</span>
          <ul class="option-lines">
            ${issues.map(item => `<li class="option-line"><span>${esc(item)}</span></li>`).join("")}
          </ul>
        </div>` : ""}
    </div>
    <div class="modal-actions">
      ${state.importCredentials.length ? `<button type="button" class="btn" data-action="download-import-credentials">Download CSV</button>` : ""}
      <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
    </div>`);
}

function openQuestionImportResult(result) {
  const summary = result.summary || {
    total: (result.created || []).length + (result.skipped || []).length + (result.failed || []).length,
    created: (result.created || []).length,
    skipped: (result.skipped || []).length,
    failed: (result.failed || []).length
  };
  const created = result.created || [];
  const shownCreated = created.slice(0, 12);
  const issues = [
    ...(result.skipped || []).map(item => `Row ${item.rowNumber}: ${item.question} - ${item.reason}`),
    ...(result.failed || []).map(item => `Row ${item.rowNumber}: ${item.question || "Unknown"} - ${item.reason}`)
  ];
  const shownIssues = issues.slice(0, 20);

  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Question import complete</h2>
        <p>${esc(summary.created)} created, ${esc(summary.skipped)} skipped, ${esc(summary.failed)} failed from ${esc(summary.total)} item(s).</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">Close</button>
    </div>
    <div class="modal-body">
      ${shownCreated.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Row</th><th>Question</th><th>Class</th><th>Subject</th></tr></thead>
            <tbody>
              ${shownCreated.map(item => `
                <tr>
                  <td>${esc(item.rowNumber)}</td>
                  <td><strong>${esc(item.question)}</strong></td>
                  <td>${esc(item.className || "Selected class")}</td>
                  <td>${esc(item.subject)}</td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
        ${created.length > shownCreated.length ? `<p class="form-note mt-06">Showing the first ${shownCreated.length} of ${created.length} imported questions.</p>` : ""}` : `
        <div class="notice">No new questions were imported.</div>`}
      ${shownIssues.length ? `
        <div class="field mt-09">
          <span class="field-label">Rows that need attention</span>
          <ul class="option-lines">
            ${shownIssues.map(item => `<li class="option-line"><span>${esc(item)}</span></li>`).join("")}
          </ul>
        </div>
        ${issues.length > shownIssues.length ? `<p class="form-note mt-06">Showing the first ${shownIssues.length} of ${issues.length} issues.</p>` : ""}` : ""}
      <p class="form-note mt-09">Rejected rows are never saved. Fix the file and upload it again if you need to add those questions.</p>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" data-action="close-modal">Done</button>
    </div>`);
}

function downloadImportCredentials() {
  if (!state.importCredentials.length) return;
  const rows = [
    ["Name", "Class", "Username", "Temporary password"],
    ...state.importCredentials.map(item => [
      item.name,
      item.className,
      item.username,
      item.temporaryPassword
    ])
  ];
  const csv = rows
    .map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "student-credentials.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openCreateUser() {
  const classes = state.data.classes;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Add an account</h2>
        <p>A unique temporary password will be generated automatically.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="create-user">
        <div class="form-row">
          <div class="field">
            <label for="user-name">Full name</label>
            <input id="user-name" name="name" type="text" maxlength="120" required>
          </div>
          <div class="field">
            <label for="user-username">Username / index number</label>
            <input id="user-username" name="username" type="text" maxlength="80" autocomplete="off" required>
          </div>
        </div>
        <div class="form-row">
          <div class="field">
            <label for="user-role">Role</label>
            <select id="user-role" name="role" required>
              <option value="student">Student</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
          <div class="field">
            <label for="user-class">Class</label>
            <select id="user-class" name="classId">
              <option value="">Select a class</option>
              ${classes.map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
            </select>
            <span class="field-hint">Required for students. Ignored for teachers.</span>
          </div>
        </div>
        <div class="field" data-teacher-classes>
          <span class="field-label">Classes</span>
          <div class="check-grid">
            ${classes.map(cls => `
              <label class="check-item">${classCheckbox(cls.id, false)} <span><strong>${esc(cls.name)}</strong></span></label>
            `).join("") || `<p class="form-note">Create a class first.</p>`}
          </div>
          <span class="field-hint">Choose the classes this teacher can manage.</span>
        </div>
        <div class="field" data-teacher-subjects>
          <span class="field-label">Subjects</span>
          <div class="check-grid">
            ${availableSubjects().map(subject => `
              <label class="check-item">${checkbox(subject.id, false)} <span><strong>${esc(subject.name)}</strong></span></label>
            `).join("") || `<p class="form-note">Create a subject first.</p>`}
          </div>
          <span class="field-hint">Choose one or more subjects for teacher accounts.</span>
        </div>
        <p class="form-note">Usernames may use letters, numbers, dots, dashes and underscores. For students, this is usually their index number.</p>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Create account</button>
        </div>
      </form>
    </div>`);
}

function openRenameClass(classId) {
  const target = state.data.classes.find(cls => cls.id === classId);
  if (!target) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Rename class</h2>
        <p>${esc(target.name)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="rename-class">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <label for="class-name">Class name</label>
          <input id="class-name" name="name" type="text" maxlength="80" value="${esc(target.name)}" required>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save name</button>
        </div>
      </form>
    </div>`);
}

/** Admin view of a class as a batch of students: add or remove members. */
function openClassMembers(classId) {
  const cls = state.data.classes.find(item => Number(item.id) === Number(classId));
  if (!cls) return;
  const members = state.data.users.filter(user =>
    user.role === "student" && Number(user.classId) === Number(classId));
  const candidates = state.data.users.filter(user =>
    user.role === "student" && Number(user.classId) !== Number(classId));

  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Students in ${esc(cls.name)}</h2>
        <p>${esc(members.length)} student${members.length === 1 ? "" : "s"} in this class.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <div class="member-list">
        ${members.length ? members.map(user => `
          <div class="member-row">
            <div>
              <strong>${esc(user.name)}</strong>
              <span class="cell-sub">${esc(user.username)}</span>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-action="remove-class-member" data-id="${user.id}" data-class-id="${classId}">Remove</button>
          </div>`).join("") : `<p class="form-note">This class has no students yet.</p>`}
      </div>
      <form class="form mt-1" data-form="add-class-members">
        <input type="hidden" name="classId" value="${classId}">
        <div class="field">
          <label for="member-search">Find students to add</label>
          <input id="member-search" type="search" data-member-search maxlength="120" placeholder="Search by name or username">
        </div>
        <div class="check-grid" data-member-options>
          ${candidates.length ? candidates.map(user => `
            <label class="check-item" data-member-option>
              <input type="checkbox" name="userIds" value="${user.id}">
              <span><strong>${esc(user.name)}</strong><small>${esc(user.username)}${user.className ? ` · ${esc(user.className)}` : " · unassigned"}</small></span>
            </label>`).join("") : `<p class="form-note">All student accounts are already in a class.</p>`}
        </div>
        <p class="form-note">Removing a student leaves their account active but unassigned, so they cannot see class quizzes until you place them in another class.</p>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Add selected students</button>
        </div>
      </form>
    </div>`);
}

function openReplyComplaint(id) {
  const item = state.complaints.find(complaint => complaint.id === id);
  if (!item) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Reply to complaint</h2>
        <p>${esc(item.subject)} · ${esc(item.senderName)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <div class="notice"><strong>${esc(item.senderName)} wrote:</strong><p class="small pre-line mt-025">${esc(item.message)}</p></div>
      <form class="form mt-1" data-form="reply-complaint">
        <input type="hidden" name="id" value="${item.id}">
        <div class="field">
          <label for="reply-message">Your reply</label>
          <textarea id="reply-message" name="message" maxlength="4000" required placeholder="Explain what you will do or what the user should do next."></textarea>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Send reply</button>
        </div>
      </form>
    </div>`);
}

function openRenameUser(userId) {
  const target = state.data.users.find(user => user.id === userId);
  if (!target) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Edit name</h2>
        <p>${esc(target.username)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="rename-user">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <label for="user-name">Full name</label>
          <input id="user-name" name="name" type="text" maxlength="120" value="${esc(target.name)}" required>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save name</button>
        </div>
      </form>
    </div>`);
}

function openMoveUser(userId) {
  const target = state.data.users.find(user => user.id === userId);
  if (!target) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Move student</h2>
        <p>${esc(target.name)} · currently ${esc(target.className || "unassigned")}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="move-user">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <label for="move-class">Class</label>
          <select id="move-class" name="classId" required>
            ${(state.data.manageableClasses || state.data.classes).map(cls => `<option value="${cls.id}" ${cls.id === target.classId ? "selected" : ""}>${esc(cls.name)}</option>`).join("")}
          </select>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Move student</button>
        </div>
      </form>
    </div>`);
}

function openCreateSubject() {
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Add a subject</h2>
        <p>Subjects keep question banks separate.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="create-subject">
        <div class="field">
          <label for="subject-name">Subject name</label>
          <input id="subject-name" name="name" type="text" maxlength="80" required placeholder="e.g. Mathematics">
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Add subject</button>
        </div>
      </form>
    </div>`);
}

function openRenameSubject(subjectId) {
  const target = availableSubjects().find(subject => Number(subject.id) === Number(subjectId));
  if (!target) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Rename subject</h2>
        <p>Existing questions and quizzes keep their subject ID.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="rename-subject">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <label for="subject-name">Subject name</label>
          <input id="subject-name" name="name" type="text" maxlength="80" value="${esc(target.name)}" required>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save name</button>
        </div>
      </form>
    </div>`);
}

function openAssignSubjects(userId) {
  const target = state.data.users.find(user => Number(user.id) === Number(userId));
  if (!target) return;
  const assigned = (target.subjectIds || []).map(Number);
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Assign subjects</h2>
        <p>${esc(target.name)} · ${esc(target.username)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="assign-subjects">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <span class="field-label">Subjects this teacher can manage</span>
          <div class="check-grid">
            ${availableSubjects().map(subject => `
              <label class="check-item">${checkbox(subject.id, assigned.includes(Number(subject.id)))}
                <span><strong>${esc(subject.name)}</strong></span>
              </label>`).join("")}
          </div>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save subjects</button>
        </div>
      </form>
    </div>`);
}

function openAssignClasses(userId) {
  const target = state.data.users.find(user => Number(user.id) === Number(userId));
  if (!target) return;
  const assigned = (target.classIds || []).map(Number);
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Assign classes</h2>
        <p>${esc(target.name)} · ${esc(target.username)}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="assign-classes">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <span class="field-label">Classes this teacher can manage</span>
          <div class="check-grid">
            ${state.data.classes.map(cls => `
              <label class="check-item">${classCheckbox(cls.id, assigned.includes(Number(cls.id)))}
                <span><strong>${esc(cls.name)}</strong></span>
              </label>`).join("")}
          </div>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save classes</button>
        </div>
      </form>
    </div>`);
}

function openQuizSchedule(quizId) {
  const quiz = ((state.data && state.data.quizzes) || [])
    .find(item => Number(item.id) === Number(quizId));
  if (!quiz) return;
  openModal(`
    <div class="modal-head">
      <div>
        <span class="eyebrow">Assessment window</span>
        <h2 id="modal-title">Quiz schedule</h2>
        <p>${esc(quiz.title)} · ${esc(quiz.className || "No class")}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="update-quiz-schedule">
        <input type="hidden" name="id" value="${esc(quiz.id)}">
        <div class="form-row">
          <div class="field">
            <label for="schedule-start">Begin</label>
            <input id="schedule-start" name="startAt" type="datetime-local" value="${esc(toDatetimeLocal(quiz.startAt))}">
          </div>
          <div class="field">
            <label for="schedule-end">End</label>
            <input id="schedule-end" name="endAt" type="datetime-local" value="${esc(toDatetimeLocal(quiz.endAt))}">
          </div>
        </div>
        <p class="form-note">Students see this quiz only while it is open and inside this window. Leave a field blank for no restriction on that side. Exam attempts end no later than the end time.</p>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Save schedule</button>
        </div>
      </form>
    </div>`);
}

function openMoveStudent(studentId) {
  const target = (state.data.students || []).find(student => Number(student.id) === Number(studentId));
  if (!target) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Move student</h2>
        <p>${esc(target.name)} · currently ${esc(target.className || "unassigned")}</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="move-student">
        <input type="hidden" name="id" value="${target.id}">
        <div class="field">
          <label for="student-move-class">Class</label>
          <select id="student-move-class" name="classId" required>
            ${(state.data.manageableClasses || state.data.classes).map(cls => `<option value="${cls.id}" ${cls.id === target.classId ? "selected" : ""}>${esc(cls.name)}</option>`).join("")}
          </select>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Move student</button>
        </div>
      </form>
    </div>`);
}

function openClearQuestionBankDialog() {
  const adminView = state.user.role === "admin";
  const total = (state.data.questions || []).length;
  if (!total) {
    toast("There are no question-bank entries to clear.", "error");
    return;
  }

  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Clear ${adminView ? "all question banks" : "your question bank"}?</h2>
        <p>${esc(total)} question${total === 1 ? "" : "s"} will be permanently removed.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="clear-question-bank">
        <div class="notice warn">
          This only clears bank entries. Quizzes already created keep their own copies, and past attempts, submissions and student results are not changed.
        </div>
        <div class="field">
          <label for="clear-bank-confirmation">Type CLEAR to confirm</label>
          <input id="clear-bank-confirmation" name="confirmation" type="text" autocomplete="off" autocapitalize="characters" required placeholder="CLEAR">
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-danger">Clear ${adminView ? "all banks" : "bank"}</button>
        </div>
      </form>
    </div>`);
}

function openMoveQuestionsDialog(ids) {
  if (!ids.length) return;
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Move questions to a class</h2>
        <p>${esc(ids.length)} selected question${ids.length === 1 ? "" : "s"} will move together.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="move-questions">
        ${ids.map(id => `<input type="hidden" name="ids" value="${id}">`).join("")}
        <div class="field">
          <label for="question-move-class">Class</label>
          <select id="question-move-class" name="classId" required>
            <option value="">Choose a class</option>
            ${(state.data.classes || []).map(cls => `<option value="${cls.id}">${esc(cls.name)}</option>`).join("")}
          </select>
          <p class="form-note">Questions keep their subject. Quizzes already published keep their own copies.</p>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Move questions</button>
        </div>
      </form>
    </div>`);
}

/* Actions */

async function runAction(button) {
  const action = button.dataset.action;
  const id = Number(button.dataset.id);
  const d = state.data;

  switch (action) {
    case "nav":
      navTo(button.dataset.view);
      return;
    case "refresh-leaderboard":
      try {
        await loadLeaderboard();
        render();
        focusMainContent();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "refresh-rewards":
      try {
        await loadProgress();
        render();
        focusMainContent();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "refresh-early-warning":
      try {
        await loadEarlyWarning();
        render();
        focusMainContent();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "brain-start":
      await startBrainRound();
      return;
    case "brain-answer":
      await answerBrain(Number(button.dataset.index));
      return;
    case "brain-finish":
      await finishBrainRound(false);
      return;
    case "brain-leave":
      leaveBrainRound();
      return;
    case "refresh-brain-board":
      try {
        await loadBrainLeaderboard();
        render();
        focusMainContent();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "word-start":
      await startWordRound();
      return;
    case "word-cell":
      toggleWordCell(Number(button.dataset.index));
      return;
    case "word-check":
      await findSelectedWord();
      return;
    case "word-clear":
      clearWordSelection();
      return;
    case "word-hint":
      await useWordHint();
      return;
    case "word-finish":
      await finishWordRound(false);
      return;
    case "word-leave":
      leaveWordRound();
      return;
    case "refresh-word-board":
      try {
        await loadWordLeaderboard();
        render();
        focusMainContent();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "open-material-dialog":
      openMaterialDialog();
      return;
    case "clear-question-filters":
      state.questionFilters = { q: "", classId: "all", subjectId: "all" };
      render();
      focusAfterRender("#question-bank-search");
      return;
    case "clear-material-filters":
      state.materialFilters = { q: "", subjectId: "all", classId: "all", type: "all" };
      try {
        await loadMaterials();
        render();
        focusAfterRender("#material-search");
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "open-material": {
      const url = button.dataset.url;
      if (!url) {
        toast("That file is not available right now.", "error");
        return;
      }
      api(`/materials/${id}/view`, { method: "POST" }).catch(() => {});
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    case "delete-material":
      if (!window.confirm("Remove this material from the library?")) return;
      try {
        await api(`/materials/${id}`, { method: "DELETE" });
        await loadMaterials();
        render();
        toast("Material removed.", "success");
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "filter-badges":
      state.badgeFilter = button.dataset.filter || "all";
      render();
      return;
    case "open-badge":
      openBadge(button.dataset.id);
      return;
    case "close-and-learn":
      closeModal();
      navTo("dashboard");
      return;
    case "scroll-quizzes": {
      const target = document.getElementById("student-quizzes");
      if (target) {
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start"
        });
      }
      return;
    }
    case "logout":
      await logout();
      return;
    case "open-password":
      state.screen = "password";
      state.passwordForced = false;
      render();
      return;
    case "cancel-password":
      if (!state.passwordForced) {
        state.screen = "app";
        render();
      }
      return;
    case "toggle-password": {
      const input = document.getElementById(button.dataset.target);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Hide" : "Show";
      return;
    }
    case "open-create-user":
      openCreateUser();
      return;
    case "download-import-credentials":
      downloadImportCredentials();
      return;
    case "toggle-all-questions": {
      const boxes = [...document.querySelectorAll('form[data-form="create-quiz"] input[name="questionIds"]')]
        .filter(box => !box.closest(".check-item").hidden && !box.closest(".check-group").hidden);
      if (!boxes.length) return;
      const selectAll = !boxes.every(box => box.checked);
      boxes.forEach(box => {
        box.checked = selectAll;
      });
      button.textContent = selectAll ? "Clear all" : "Select all";
      return;
    }
    case "open-rename-class":
      openRenameClass(id);
      return;
    case "open-class-members":
      openClassMembers(id);
      return;
    case "remove-class-member": {
      const classId = Number(button.dataset.classId);
      const student = d.users.find(user => user.id === id);
      if (!student || !window.confirm(`Remove ${student.name} from this class? Their account stays active but unassigned.`)) return;
      await api(`/admin/classes/${classId}/members/${id}`, { method: "DELETE" });
      closeModal();
      await refresh();
      toast("Student removed from class.", "success");
      return;
    }
    case "clear-user-search":
      state.userSearch = { q: "", classId: "", results: null };
      render();
      return;
    case "clear-class-search":
      state.classSearch = { q: "", results: null };
      render();
      return;
    case "clear-complaint-filter":
      state.complaintFilters = { q: "", status: "all", role: "all" };
      try {
        await loadComplaints();
        render();
      } catch (error) {
        toast(error.message, "error");
      }
      return;
    case "open-reply-complaint":
      openReplyComplaint(id);
      return;
    case "toggle-complaint-status": {
      const status = button.dataset.status;
      await api(`/complaints/${id}/status`, { method: "PATCH", body: { status } });
      await loadComplaints();
      render();
      toast(status === "closed" ? "Complaint closed." : "Complaint reopened.", "success");
      return;
    }
    case "open-ai-drawer":
      toggleAiDrawer(true);
      return;
    case "close-ai-drawer":
      toggleAiDrawer(false);
      return;
    case "toggle-discussion-thread":
      state.discussionOpenId = state.discussionOpenId === id ? null : id;
      render();
      return;
    case "report-discussion-post":
      openReportDiscussion(id, button.dataset.target || "thread");
      return;
    case "toggle-discussion-hidden": {
      const target = button.dataset.target || "thread";
      const hidden = button.dataset.status !== "hidden";
      const path = target === "reply"
        ? `/discussion/replies/${id}/visibility`
        : `/discussion/threads/${id}/visibility`;
      await api(path, { method: "PATCH", body: { hidden } });
      await loadDiscussion();
      render();
      toast(hidden ? "Post hidden from students." : "Post visible again.", "success");
      return;
    }
    case "resolve-discussion-report":
      await api(`/discussion/reports/${id}`, { method: "PATCH", body: { status: "resolved" } });
      await loadDiscussion();
      render();
      toast("Report resolved.", "success");
      return;
    case "clear-discussion-filter":
      state.discussionFilters = { q: "", classId: "all" };
      await loadDiscussion();
      render();
      return;
    case "open-rename-user":
      openRenameUser(id);
      return;
    case "open-move-user":
      openMoveUser(id);
      return;
    case "open-create-subject":
      openCreateSubject();
      return;
    case "open-rename-subject":
      openRenameSubject(id);
      return;
    case "open-assign-classes":
      openAssignClasses(id);
      return;
    case "open-assign-subjects":
      openAssignSubjects(id);
      return;
    case "open-move-student":
      openMoveStudent(id);
      return;
    case "delete-subject": {
      const target = availableSubjects().find(subject => Number(subject.id) === Number(id));
      if (!target) return;
      if (!window.confirm(`Delete the subject "${target.name}"? Subjects with questions or quizzes cannot be deleted.`)) return;
      await api(`/admin/subjects/${id}`, { method: "DELETE" });
      await refresh();
      toast("Subject deleted.", "success");
      return;
    }
    case "approve-quiz":
    case "unapprove-quiz": {
      const approved = action === "approve-quiz";
      await api(`/admin/quizzes/${id}`, { method: "PATCH", body: { approved } });
      await refresh();
      toast(approved ? "Quiz approved." : "Quiz returned to the teacher.", "success");
      return;
    }
    case "admin-toggle-quiz": {
      const target = (d.quizzes || []).find(quiz => Number(quiz.id) === Number(id));
      if (!target) return;
      await api(`/admin/quizzes/${id}`, { method: "PATCH", body: { isOpen: !target.isOpen } });
      await refresh();
      toast(`Quiz ${target.isOpen ? "closed" : "opened"}.`, "success");
      return;
    }
    case "admin-toggle-practice": {
      const target = (d.quizzes || []).find(quiz => Number(quiz.id) === Number(id));
      if (!target) return;
      const allowPractice = target.allowPractice === false;
      await api(`/admin/quizzes/${id}`, { method: "PATCH", body: { allowPractice } });
      await refresh();
      toast(`Practice ${allowPractice ? "enabled" : "disabled"}.`, "success");
      return;
    }
    case "admin-delete-quiz": {
      const target = (d.quizzes || []).find(quiz => Number(quiz.id) === Number(id));
      if (!target) return;
      if (!canDeleteQuiz(target)) {
        toast("Close the quiz before deleting it.", "error");
        return;
      }
      if (!window.confirm(`Delete "${target.title}"? Students will no longer see it, but submissions and results are kept.`)) return;
      await api(`/admin/quizzes/${id}`, { method: "DELETE" });
      await refresh();
      toast("Quiz deleted. Submissions and results are preserved.", "success");
      return;
    }
    case "delete-class": {
      const target = d.classes.find(cls => cls.id === id);
      if (!target) return;
      if (!window.confirm(`Delete the class "${target.name}"? This is blocked if students or quizzes remain.`)) return;
      await api(`/admin/classes/${id}`, { method: "DELETE" });
      await refresh();
      toast("Class deleted.", "success");
      return;
    }
    case "reset-password": {
      const target = d.users.find(user => user.id === id);
      if (!target) return;
      if (!window.confirm(`Reset the password for ${target.name}? Their current sessions will end.`)) return;
      const result = await api(`/admin/users/${id}/reset-password`, { method: "POST", body: {} });
      await refresh();
      openTempPassword(target, result.temporaryPassword, "Password reset");
      return;
    }
    case "toggle-user": {
      const target = d.users.find(user => user.id === id);
      if (!target) return;
      const nextActive = !target.active;
      if (!window.confirm(`${nextActive ? "Activate" : "Suspend"} ${target.name}?`)) return;
      await api(`/admin/users/${id}`, { method: "PATCH", body: { active: nextActive } });
      await refresh();
      toast(`Account ${nextActive ? "activated" : "suspended"}.`, "success");
      return;
    }
    case "delete-user": {
      const target = d.users.find(user => user.id === id);
      if (!target) return;
      if (!window.confirm(`Permanently delete ${target.name} (${target.username})? Accounts with attempts, questions or quizzes cannot be deleted.`)) return;
      await api(`/admin/users/${id}`, { method: "DELETE" });
      await refresh();
      toast("Account deleted.", "success");
      return;
    }
    case "toggle-question-selection": {
      const boxes = [...document.querySelectorAll("[data-question-select]")];
      if (!boxes.length) return;
      const selectAll = boxes.some(box => !box.checked);
      for (const box of boxes) box.checked = selectAll;
      updateQuestionSelectionUi();
      return;
    }
    case "move-selected-questions": {
      const ids = selectedQuestionIds();
      if (!ids.length) return;
      openMoveQuestionsDialog(ids);
      return;
    }
    case "clear-question-bank":
      openClearQuestionBankDialog();
      return;
    case "delete-selected-questions": {
      const ids = selectedQuestionIds();
      if (!ids.length) return;
      const label = `${ids.length} question${ids.length === 1 ? "" : "s"}`;
      const bank = state.user.role === "admin" ? "the question banks" : "your bank";
      if (!window.confirm(`Delete ${label} from ${bank}? Quizzes already created keep their own copy.`)) return;
      await api(questionBankPath(), { method: "DELETE", body: { ids } });
      await refresh();
      toast(`${label} deleted. Old results and quizzes were kept.`, "success");
      return;
    }
    case "delete-question": {
      if (!window.confirm("Delete this question from the bank? Quizzes already created keep their own copy.")) return;
      if (state.user.role === "admin") {
        await api(questionBankPath(), { method: "DELETE", body: { ids: [id] } });
      } else {
        await api(`${questionBankPath()}/${id}`, { method: "DELETE" });
      }
      await refresh();
      toast("Question deleted. Old results and quizzes were kept.", "success");
      return;
    }
    case "toggle-quiz": {
      const target = d.quizzes.find(quiz => quiz.id === id);
      if (!target) return;
      await api(`/teacher/quizzes/${id}`, { method: "PATCH", body: { isOpen: !target.isOpen } });
      await refresh();
      toast(`Quiz ${target.isOpen ? "closed" : "opened"}.`, "success");
      return;
    }
    case "toggle-shuffle": {
      const target = d.quizzes.find(quiz => quiz.id === id);
      if (!target) return;
      await api(`/teacher/quizzes/${id}`, {
        method: "PATCH",
        body: { shuffleQuestions: !target.shuffleQuestions }
      });
      await refresh();
      toast(`Question shuffling ${target.shuffleQuestions ? "disabled" : "enabled"}.`, "success");
      return;
    }
    case "toggle-practice": {
      const target = d.quizzes.find(quiz => quiz.id === id);
      if (!target) return;
      const allowPractice = target.allowPractice === false;
      await api(`/teacher/quizzes/${id}`, {
        method: "PATCH",
        body: { allowPractice }
      });
      await refresh();
      toast(`Practice ${allowPractice ? "enabled" : "disabled"}.`, "success");
      return;
    }
    case "edit-schedule":
      openQuizSchedule(id);
      return;
    case "delete-quiz": {
      const target = d.quizzes.find(quiz => quiz.id === id);
      if (!target) return;
      if (!canDeleteQuiz(target)) {
        toast("Close the quiz before deleting it.", "error");
        return;
      }
      if (!window.confirm(`Delete "${target.title}"? Students will no longer see it, but submissions and results are kept.`)) return;
      await api(`/teacher/quizzes/${id}`, { method: "DELETE" });
      await refresh();
      toast("Quiz deleted. Submissions and results are preserved.", "success");
      return;
    }
    case "view-quiz-results": {
      const results = await api(`/teacher/quizzes/${id}/results`);
      state.results = results;
      state.resultsQuizId = id;
      state.view = "results";
      state.screen = "app";
      render();
      focusMainContent();
      scrollToTop();
      return;
    }
    case "delete-announcement": {
      if (!window.confirm("Delete this announcement?")) return;
      await api(`/teacher/announcements/${id}`, { method: "DELETE" });
      await refresh();
      toast("Announcement deleted.", "success");
      return;
    }
    case "inspect-submission":
      await openSubmission(id);
      return;
    case "start-quiz":
      await startQuiz(id, button.dataset.mode);
      return;
    case "goto-question":
      state.currentIndex = Number(button.dataset.index);
      renderAttempt();
      return;
    case "prev-question":
      if (state.currentIndex > 0) state.currentIndex -= 1;
      renderAttempt();
      return;
    case "next-question":
      if (state.attempt && state.currentIndex < state.attempt.questions.length - 1) state.currentIndex += 1;
      renderAttempt();
      return;
    case "answer":
      await answerQuestion(Number(button.dataset.position), Number(button.dataset.index));
      return;
    case "submit-attempt":
      await submitAttempt(false);
      return;
    case "exit-attempt":
      await exitAttempt();
      return;
    case "close-modal":
      closeModal();
      return;
    case "copy-text": {
      const text = button.dataset.text || "";
      try {
        await navigator.clipboard.writeText(text);
        toast("Copied to clipboard.", "success");
      } catch {
        toast("Could not copy automatically. Select the password and copy it manually.", "warn");
      }
      return;
    }
    default:
      return;
  }
}

async function logout() {
  closeModal();
  toggleAiDrawer(false);
  clearTimer();
  stopBrainTimer();
  try {
    await api("/auth/logout", { method: "POST", ignoreAuth: true });
  } catch {
    // The local session is cleared even if the server request fails.
  }
  showLogin("You have signed out.");
  toast("Signed out.", "success");
}

/* Forms */

function clearFormError(form) {
  const slot = form.querySelector("[data-form-error]");
  if (slot) slot.textContent = "";
}

function showFormError(form, message) {
  const slot = form.querySelector("[data-form-error]");
  if (slot) slot.textContent = message;
  else toast(message, "error");
}

async function runForm(form, task) {
  const button = form.querySelector('button[type="submit"]');
  const label = button ? button.textContent : "";
  clearFormError(form);
  if (button) {
    button.disabled = true;
    button.textContent = "Working…";
  }
  try {
    await task();
  } catch (error) {
    showFormError(form, error.message);
  } finally {
    if (button && document.body.contains(button)) {
      button.disabled = false;
      button.textContent = label;
    }
  }
}

async function handleSubmit(form) {
  const formType = form.dataset.form;

  if (formType === "login") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const result = await api("/auth/login", {
        method: "POST",
        ignoreAuth: true,
        body: {
          username: String(data.get("username") || "").trim(),
          password: String(data.get("password") || "")
        }
      });
      await afterLogin(result.user);
      toast(`Signed in as ${result.user.name}.`, "success");
    });
    return;
  }

  if (formType === "change-password") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const currentPassword = String(data.get("currentPassword") || "");
      const newPassword = String(data.get("newPassword") || "");
      const confirmation = String(data.get("confirmPassword") || "");
      if (newPassword !== confirmation) throw new Error("The new passwords do not match.");

      const result = await api("/auth/change-password", {
        method: "POST",
        body: { currentPassword, newPassword }
      });
      state.user = result.user;
      state.user.mustChangePassword = false;
      state.passwordForced = false;
      state.screen = "app";
      state.view = defaultView(state.user.role);
      await loadData();
      render();
      toast("Password updated.", "success");
    });
    return;
  }

  if (formType === "create-class") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api("/admin/classes", {
        method: "POST",
        body: { name: String(data.get("name") || "").trim() }
      });
      await refresh();
      toast("Class created.", "success");
    });
    return;
  }

  if (formType === "rename-class") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const id = Number(data.get("id"));
      await api(`/admin/classes/${id}`, {
        method: "PATCH",
        body: { name: String(data.get("name") || "").trim() }
      });
      closeModal();
      await refresh();
      toast("Class renamed.", "success");
    });
    return;
  }

  if (formType === "import-students") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const file = data.get("file");
      if (!(file instanceof File) || !file.size) throw new Error("Choose an Excel file to upload.");
      const upload = new FormData();
      upload.append("file", file, file.name);
      const result = await api("/admin/students/import", { method: "POST", formData: upload });
      await refresh();
      openImportResult(result);
    });
    return;
  }

  if (formType === "create-user") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const role = String(data.get("role") || "");
      const body = {
        name: String(data.get("name") || "").trim(),
        username: String(data.get("username") || "").trim(),
        role
      };
      if (role === "student") {
        const classId = Number(data.get("classId"));
        if (!classId) throw new Error("Select a class for the student.");
        body.classId = classId;
      } else {
        const classIds = data.getAll("classIds").map(value => Number(value));
        if (!classIds.length) throw new Error("Assign at least one class to the teacher.");
        body.classIds = classIds;
        const subjectIds = data.getAll("subjectIds").map(value => Number(value));
        if (!subjectIds.length) throw new Error("Assign at least one subject to the teacher.");
        body.subjectIds = subjectIds;
      }
      const result = await api("/admin/users", { method: "POST", body });
      closeModal();
      await refresh();
      openTempPassword(result.user, result.temporaryPassword, "Account created");
    });
    return;
  }

  if (formType === "rename-user") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const id = Number(data.get("id"));
      const name = String(data.get("name") || "").trim();
      if (name.length < 2) throw new Error("Enter a name of at least 2 characters.");
      await api(`/admin/users/${id}`, { method: "PATCH", body: { name } });
      closeModal();
      await refresh();
      toast("Name updated.", "success");
    });
    return;
  }

  if (formType === "move-user") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const id = Number(data.get("id"));
      const classId = Number(data.get("classId"));
      if (!classId) throw new Error("Select a class.");
      await api(`/admin/users/${id}`, { method: "PATCH", body: { classId } });
      closeModal();
      await refresh();
      toast("Student moved.", "success");
    });
    return;
  }

  if (formType === "search-users") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const q = String(data.get("q") || "").trim();
      const classId = String(data.get("classId") || "");
      const query = new URLSearchParams();
      if (q) query.set("q", q);
      if (classId) query.set("classId", classId);
      const result = await api(`/admin/search${query.toString() ? `?${query.toString()}` : ""}`);
      state.userSearch = { q, classId, results: result.users };
      render();
      toast(`${result.users.length} account${result.users.length === 1 ? "" : "s"} found.`, "success");
    });
    return;
  }

  if (formType === "search-classes") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const q = String(data.get("q") || "").trim();
      const query = new URLSearchParams();
      if (q) query.set("q", q);
      const result = await api(`/admin/search${query.toString() ? `?${query.toString()}` : ""}`);
      state.classSearch = { q, results: result.classes };
      render();
      toast(`${result.classes.length} class${result.classes.length === 1 ? "" : "es"} found.`, "success");
    });
    return;
  }

  if (formType === "add-class-members") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const classId = Number(data.get("classId"));
      const userIds = data.getAll("userIds").map(value => Number(value));
      if (!userIds.length) throw new Error("Select at least one student.");
      await api(`/admin/classes/${classId}/members`, { method: "POST", body: { userIds } });
      closeModal();
      await refresh();
      toast(`${userIds.length} student${userIds.length === 1 ? "" : "s"} added to the class.`, "success");
    });
    return;
  }

  if (formType === "create-complaint") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api("/complaints", {
        method: "POST",
        body: {
          subject: String(data.get("subject") || "").trim(),
          category: String(data.get("category") || "other"),
          message: String(data.get("message") || "").trim()
        }
      });
      form.reset();
      await loadComplaints();
      render();
      toast("Complaint submitted. Your administrator can now reply.", "success");
    });
    return;
  }

  if (formType === "filter-complaints") {
    await runForm(form, async () => {
      const data = new FormData(form);
      state.complaintFilters = {
        q: String(data.get("q") || "").trim(),
        status: String(data.get("status") || "all"),
        role: String(data.get("role") || "all")
      };
      await loadComplaints();
      render();
    });
    return;
  }

  if (formType === "save-attendance") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const classId = Number(form.dataset.classId);
      const date = String(data.get("date") || "");
      const report = state.earlyWarning;
      const students = (report && report.students) || [];
      const records = students.map(student => ({
        studentId: student.studentId,
        status: String(data.get("attendance-" + student.studentId) || "present")
      }));
      const result = await api("/early-warning/attendance", { method: "POST", body: { classId, date, records } });
      await loadEarlyWarning();
      render();
      toast(`Attendance saved for ${result.saved} student${result.saved === 1 ? "" : "s"}.`, "success");
    });
    return;
  }

  if (formType === "reply-complaint") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api(`/complaints/${Number(data.get("id"))}/replies`, {
        method: "POST",
        body: { message: String(data.get("message") || "").trim() }
      });
      closeModal();
      await loadComplaints();
      render();
      toast("Reply sent.", "success");
    });
    return;
  }

  if (formType === "create-discussion-thread") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const payload = {
        title: String(data.get("title") || "").trim(),
        body: String(data.get("body") || "").trim()
      };
      if (data.get("classId")) payload.classId = Number(data.get("classId"));
      await api("/discussion/threads", { method: "POST", body: payload });
      form.reset();
      await loadDiscussion();
      render();
      toast("Your post is live in your class.", "success");
    });
    return;
  }

  if (formType === "filter-discussion") {
    await runForm(form, async () => {
      const data = new FormData(form);
      state.discussionFilters = {
        q: String(data.get("q") || "").trim(),
        classId: String(data.get("classId") || "all")
      };
      state.discussionOpenId = null;
      await loadDiscussion();
      render();
    });
    return;
  }

  if (formType === "create-discussion-reply") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const threadId = Number(data.get("threadId"));
      await api(`/discussion/threads/${threadId}/replies`, {
        method: "POST",
        body: { body: String(data.get("body") || "").trim() }
      });
      state.discussionOpenId = threadId;
      await loadDiscussion();
      render();
      toast("Reply posted.", "success");
    });
    return;
  }

  if (formType === "report-discussion-post") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const id = Number(data.get("id"));
      const target = String(data.get("target") || "thread");
      const path = target === "reply"
        ? `/discussion/replies/${id}/report`
        : `/discussion/threads/${id}/report`;
      await api(path, { method: "POST", body: { reason: String(data.get("reason") || "other") } });
      closeModal();
      await loadDiscussion();
      render();
      toast("Thanks. A teacher will review the report.", "success");
    });
    return;
  }

  if (formType === "ai-ask") {
    await sendAiMessage(form);
    return;
  }

  if (formType === "create-subject") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api("/admin/subjects", {
        method: "POST",
        body: { name: String(data.get("name") || "").trim() }
      });
      closeModal();
      await refresh();
      toast("Subject added.", "success");
    });
    return;
  }

  if (formType === "rename-subject") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api(`/admin/subjects/${Number(data.get("id"))}`, {
        method: "PATCH",
        body: { name: String(data.get("name") || "").trim() }
      });
      closeModal();
      await refresh();
      toast("Subject renamed.", "success");
    });
    return;
  }

  if (formType === "assign-classes") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const classIds = data.getAll("classIds").map(value => Number(value));
      if (!classIds.length) throw new Error("Assign at least one class.");
      await api(`/admin/users/${Number(data.get("id"))}`, {
        method: "PATCH",
        body: { classIds }
      });
      closeModal();
      await refresh();
      toast("Teacher classes updated.", "success");
    });
    return;
  }

  if (formType === "assign-subjects") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const subjectIds = data.getAll("subjectIds").map(value => Number(value));
      if (!subjectIds.length) throw new Error("Assign at least one subject.");
      await api(`/admin/users/${Number(data.get("id"))}`, {
        method: "PATCH",
        body: { subjectIds }
      });
      closeModal();
      await refresh();
      toast("Teacher subjects updated.", "success");
    });
    return;
  }

  if (formType === "move-student") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const classId = Number(data.get("classId"));
      if (!classId) throw new Error("Select a class.");
      await api(`/teacher/students/${Number(data.get("id"))}`, {
        method: "PATCH",
        body: { classId }
      });
      closeModal();
      await refresh();
      toast("Student moved.", "success");
    });
    return;
  }

  if (formType === "settings") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api("/admin/settings", {
        method: "PUT",
        body: {
          defaultQuizMinutes: Number(data.get("defaultQuizMinutes")),
          minQuizMinutes: Number(data.get("minQuizMinutes")),
          maxQuizMinutes: Number(data.get("maxQuizMinutes")),
          minQuestions: Number(data.get("minQuestions")),
          maxQuestions: Number(data.get("maxQuestions")),
          passMark: Number(data.get("passMark")),
          maxAttempts: Number(data.get("maxAttempts")),
          requireApproval: data.has("requireApproval"),
          showSolutions: data.has("showSolutions"),
          allowRetakes: data.has("allowRetakes"),
          atRiskDropPoints: Number(data.get("atRiskDropPoints")),
          atRiskMinAssessments: Number(data.get("atRiskMinAssessments")),
          atRiskAttendancePercent: Number(data.get("atRiskAttendancePercent"))
        }
      });
      await refresh();
      toast("Settings saved.", "success");
    });
    return;
  }

  if (formType === "clear-question-bank") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const confirmation = String(data.get("confirmation") || "").trim().toUpperCase();
      if (confirmation !== "CLEAR") throw new Error("Type CLEAR to confirm.");
      const result = await api(`${questionBankPath()}/all`, {
        method: "DELETE",
        body: { confirmation }
      });
      closeModal();
      await refresh();
      toast(
        `${result.deleted} question${result.deleted === 1 ? "" : "s"} cleared. Quizzes and past results were kept.`,
        "success"
      );
    });
    return;
  }

  if (formType === "move-questions") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const ids = data.getAll("ids").map(value => Number(value));
      const classId = Number(data.get("classId"));
      if (!ids.length) throw new Error("Select at least one question.");
      if (!classId) throw new Error("Choose a class.");
      await api("/teacher/questions/move", { method: "POST", body: { ids, classId } });
      closeModal();
      await refresh();
      toast(`${ids.length} question${ids.length === 1 ? "" : "s"} moved.`, "success");
    });
    return;
  }

  if (formType === "import-questions") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const file = data.get("file");
      if (!(file instanceof File) || !file.size) throw new Error("Choose a question file to upload.");
      const upload = new FormData();
      upload.append("file", file, file.name);
      upload.append("classId", String(data.get("classId") || ""));
      upload.append("subjectId", String(data.get("subjectId") || ""));
      const result = await api("/teacher/questions/import", { method: "POST", formData: upload });
      form.reset();
      await refresh();
      openQuestionImportResult(result);
    });
    return;
  }

  if (formType === "add-question") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const options = [0, 1, 2, 3].map(index => String(data.get(`option${index}`) || "").trim());
      const body = {
        questionText: String(data.get("questionText") || "").trim(),
        classId: Number(data.get("classId")),
        subjectId: Number(data.get("subjectId")),
        options,
        correctIndex: Number(data.get("correctIndex")),
        solution: String(data.get("solution") || "").trim()
      };
      await api("/teacher/questions", { method: "POST", body });
      await refresh();
      toast("Question added.", "success");
    });
    return;
  }

  if (formType === "create-quiz") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const questionIds = data.getAll("questionIds").map(value => Number(value));
      if (!questionIds.length) throw new Error("Select at least one question.");
      const startAt = datetimeLocalToIso(data.get("startAt"));
      const endAt = datetimeLocalToIso(data.get("endAt"));
      if (startAt && endAt && new Date(endAt) <= new Date(startAt)) {
        throw new Error("End time must be after the begin time.");
      }
      await api("/teacher/quizzes", {
        method: "POST",
        body: {
          title: String(data.get("title") || "").trim(),
          classId: Number(data.get("classId")),
          subjectId: Number(data.get("subjectId")),
          minutes: Number(data.get("minutes")),
          shuffleQuestions: Boolean(data.get("shuffleQuestions")),
          allowPractice: Boolean(data.get("allowPractice")),
          startAt,
          endAt,
          questionIds
        }
      });
      await refresh();
      toast(state.data.settings.requireApproval
        ? "Quiz created and sent for approval."
        : "Quiz created and opened.", "success");
    });
    return;
  }

  if (formType === "update-quiz-schedule") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const startAt = datetimeLocalToIso(data.get("startAt"));
      const endAt = datetimeLocalToIso(data.get("endAt"));
      if (startAt && endAt && new Date(endAt) <= new Date(startAt)) {
        throw new Error("End time must be after the begin time.");
      }
      await api(`/teacher/quizzes/${Number(data.get("id"))}`, {
        method: "PATCH",
        body: { startAt, endAt }
      });
      closeModal();
      await refresh();
      toast("Quiz schedule updated.", "success");
    });
    return;
  }

  if (formType === "filter-questions") {
    await runForm(form, async () => {
      const data = new FormData(form);
      state.questionFilters = {
        q: String(data.get("q") || "").trim(),
        classId: String(data.get("classId") || "all"),
        subjectId: String(data.get("subjectId") || "all")
      };
      render();
      focusAfterRender("#question-bank-search");
    });
    return;
  }

  if (formType === "filter-materials") {
    await runForm(form, async () => {
      const data = new FormData(form);
      state.materialFilters = {
        q: String(data.get("q") || "").trim(),
        subjectId: String(data.get("subjectId") || "all"),
        classId: String(data.get("classId") || "all"),
        type: String(data.get("type") || "all")
      };
      await loadMaterials();
      render();
    });
    return;
  }

  if (formType === "create-material") {
    await runForm(form, async () => {
      const data = new FormData(form);
      const kind = String(data.get("kind") || "file");
      const title = String(data.get("title") || "").trim();
      const description = String(data.get("description") || "").trim();
      const fileType = String(data.get("fileType") || (kind === "file" ? "pdf" : "link"));
      const subjectValue = String(data.get("subjectId") || "");
      const subjectId = subjectValue ? Number(subjectValue) : null;
      const classIds = data.getAll("classIds").map(Number).filter(Number.isInteger);
      if (!classIds.length) throw new Error("Select at least one class.");

      const payload = { title, description, kind, fileType, subjectId, classIds };
      if (kind === "file") {
        const file = data.get("file");
        if (!(file instanceof File) || !file.size) throw new Error("Choose a file to upload.");
        const contentType = file.type || "application/octet-stream";
        const upload = await api("/materials/upload-url", {
          method: "POST",
          body: {
            fileName: file.name,
            contentType,
            sizeBytes: file.size,
            subjectId,
            classIds
          }
        });
        if (upload.mode === "firestore") {
          await uploadMaterialChunks(upload, file);
        } else {
          await uploadMaterialFile(upload, file);
        }
        payload.uploadId = upload.uploadId;
        payload.fileType = upload.fileType;
      } else {
        payload.linkUrl = String(data.get("linkUrl") || "").trim();
      }

      await api("/materials", { method: "POST", body: payload });
      closeModal();
      await loadMaterials();
      render();
      toast("Learning material added.", "success");
    });
    return;
  }

  if (formType === "post-announcement") {
    await runForm(form, async () => {
      const data = new FormData(form);
      await api("/teacher/announcements", {
        method: "POST",
        body: { text: String(data.get("text") || "").trim() }
      });
      await refresh();
      toast("Announcement posted.", "success");
    });
  }
}

/* AI guide drawer */

function renderAiDrawer() {
  if (!aiDrawerEl) return;
  aiDrawerEl.hidden = !ai.open;
  aiDrawerEl.setAttribute("aria-hidden", String(!ai.open));
  if (!ai.open) return;

  const messages = ai.messages.length ? ai.messages.map(message => `
    <div class="ai-message ${message.role === "user" ? "from-user" : "from-guide"} ${message.blocked ? "is-safe-reply" : ""}">
      <p class="ai-message-label">${message.role === "user" ? "You" : "AI Guide"}</p>
      <p class="small pre-line">${esc(message.text)}</p>
    </div>`).join("") : `
    <div class="ai-welcome">
      <p class="small">Ask about navigation, study concepts, Brain Sprint strategy or a general topic. I never give exam answers.</p>
      <p class="form-note">Try: “How do I find my results?” or “Give me a strategy for number puzzles.”</p>
    </div>`;

  aiDrawerEl.innerHTML = `
    <div class="ai-drawer-head">
      <div>
        <span class="eyebrow">Help when you need it</span>
        <h2 class="page-title-sm">AI Guide</h2>
      </div>
      <button type="button" class="icon-btn" data-action="close-ai-drawer" aria-label="Close AI Guide">×</button>
    </div>
    <div class="ai-drawer-body">
      <div class="field">
        <label for="ai-mode">What do you need?</label>
        <select id="ai-mode" data-ai-mode>
          ${AI_MODES.map(([value, label]) => `<option value="${value}" ${ai.mode === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </div>
      <div class="notice ai-notice">
        <p class="small">Exams stay protected. Practice questions get hints and strategies, never exact answers.</p>
      </div>
      <div class="ai-messages" aria-live="polite">${messages}</div>
    </div>
    <form class="ai-form" data-form="ai-ask">
      <label class="sr-only" for="ai-prompt">Ask the AI Guide</label>
      <textarea id="ai-prompt" name="prompt" rows="2" maxlength="1200" required placeholder="Type your question…" ${ai.busy ? "disabled" : ""}></textarea>
      <p class="form-error" data-form-error role="alert"></p>
      <button type="submit" class="btn btn-primary btn-sm" ${ai.busy ? "disabled" : ""}>${ai.busy ? "Thinking…" : "Send"}</button>
    </form>`;

  const stream = aiDrawerEl.querySelector(".ai-messages");
  if (stream) stream.scrollTop = stream.scrollHeight;
  const prompt = aiDrawerEl.querySelector("#ai-prompt");
  if (prompt && !ai.busy) prompt.focus({ preventScroll: true });
}

function toggleAiDrawer(open) {
  ai.open = typeof open === "boolean" ? open : !ai.open;
  renderAiDrawer();
}

async function sendAiMessage(form) {
  const input = form.querySelector('[name="prompt"]');
  const prompt = input ? String(input.value || "").trim() : "";
  if (!prompt) {
    showFormError(form, "Enter a question first.");
    return;
  }

  ai.messages.push({ role: "user", text: prompt });
  ai.busy = true;
  renderAiDrawer();

  try {
    const result = await api("/ai-guide/ask", {
      method: "POST",
      body: { mode: ai.mode, prompt }
    });
    ai.messages.push({
      role: "guide",
      text: result.reply,
      blocked: Boolean(result.blocked)
    });
  } catch (error) {
    ai.messages.push({ role: "guide", text: error.message, error: true });
  } finally {
    ai.busy = false;
    renderAiDrawer();
  }
}

function openReportDiscussion(id, target) {
  openModal(`
    <div class="modal-head">
      <div>
        <h2 id="modal-title">Report this post</h2>
        <p>Your teacher will see the report. Your name stays attached for follow-up.</p>
      </div>
      <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">×</button>
    </div>
    <div class="modal-body">
      <form class="form" data-form="report-discussion-post">
        <input type="hidden" name="id" value="${id}">
        <input type="hidden" name="target" value="${esc(target)}">
        <div class="field">
          <label for="discussion-report-reason">Reason</label>
          <select id="discussion-report-reason" name="reason">
            <option value="spam">Spam</option>
            <option value="bullying">Bullying or unkind</option>
            <option value="incorrect">Incorrect information</option>
            <option value="other">Something else</option>
          </select>
        </div>
        <p class="form-error" data-form-error role="alert"></p>
        <div class="modal-actions modal-actions-flat">
          <button type="button" class="btn" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Send report</button>
        </div>
      </form>
    </div>`);
}

/* Events */

// Pointer spotlight follows the cursor across cards (skipped for touch and reduced motion).
let spotlightCard = null;
let spotlightFrame = null;
let spotlightX = 0;
let spotlightY = 0;
document.addEventListener("pointermove", event => {
  if (event.pointerType === "touch" || prefersReducedMotion()) return;
  const target = event.target instanceof Element ? event.target.closest(SPOTLIGHT_SELECTOR) : null;
  if (!target) {
    spotlightCard = null;
    return;
  }
  spotlightCard = target;
  spotlightX = event.clientX;
  spotlightY = event.clientY;
  if (spotlightFrame !== null) return;
  spotlightFrame = requestAnimationFrame(() => {
    spotlightFrame = null;
    if (!spotlightCard || !spotlightCard.isConnected) return;
    const rect = spotlightCard.getBoundingClientRect();
    spotlightCard.style.setProperty("--mx", `${spotlightX - rect.left}px`);
    spotlightCard.style.setProperty("--my", `${spotlightY - rect.top}px`);
  });
}, { passive: true });

document.addEventListener("click", async event => {
  addRipple(event);
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (!appEl.contains(button) && !modalEl.contains(button) && !(aiDrawerEl && aiDrawerEl.contains(button))) return;
  event.preventDefault();

  try {
    await runAction(button);
  } catch (error) {
    toast(error.message, "error");
  }
});

document.addEventListener("change", async event => {
  const aiMode = event.target.closest("[data-ai-mode]");
  if (aiMode) {
    ai.mode = aiMode.value;
    return;
  }
  if (event.target.closest("[data-question-select]")) {
    updateQuestionSelectionUi();
    return;
  }
  if (event.target.closest("[data-material-kind], [data-material-type]")) {
    applyMaterialKind();
    return;
  }

  const periodSelect = event.target.closest("[data-leaderboard-period]");
  if (periodSelect) {
    state.leaderboardPeriod = periodSelect.value;
    try {
      await loadLeaderboard();
      render();
      focusAfterRender("[data-leaderboard-period]");
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  const brainPeriodSelect = event.target.closest("[data-brain-period]");
  if (brainPeriodSelect) {
    state.brainPeriod = brainPeriodSelect.value;
    try {
      await loadBrainLeaderboard();
      render();
      focusAfterRender("[data-brain-period]");
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  const wordPeriodSelect = event.target.closest("[data-word-period]");
  if (wordPeriodSelect) {
    state.wordPeriod = wordPeriodSelect.value;
    try {
      await loadWordLeaderboard();
      render();
      focusAfterRender("[data-word-period]");
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  const classSelect = event.target.closest("[data-leaderboard-class]");
  if (classSelect) {
    state.leaderboardClassId = Number(classSelect.value) || null;
    try {
      await loadLeaderboard();
      render();
      focusAfterRender("[data-leaderboard-class]");
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  const ewSelect = event.target.closest("[data-early-warning-class]");
  if (ewSelect) {
    state.earlyWarningClassId = Number(ewSelect.value) || null;
    state.earlyWarningAttendanceClassId = null;
    state.earlyWarningAttendanceDate = null;
    try {
      await loadEarlyWarning();
      render();
      focusAfterRender("[data-early-warning-class]");
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  const attendanceDateInput = event.target.closest('form[data-form="save-attendance"] input[name="date"]');
  if (attendanceDateInput) {
    const form = attendanceDateInput.closest("form");
    const classId = Number(form.dataset.classId);
    try {
      await loadAttendanceForDate(classId, attendanceDateInput.value);
      render();
      focusAfterRender('form[data-form="save-attendance"] input[name="date"]');
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }

  if (event.target.closest('form[data-form="create-quiz"] select[name="classId"]')) {
    applyFormVisibility();
    return;
  }

  const select = event.target.closest('select[name="subjectId"], select[name="role"]');
  if (!select) return;
  applyFormVisibility();
});

document.addEventListener("input", event => {
  const input = event.target.closest("[data-member-search]");
  if (!input) return;
  const term = input.value.trim().toLowerCase();
  const body = input.closest(".modal-body");
  if (!body) return;
  body.querySelectorAll("[data-member-option]").forEach(option => {
    option.hidden = Boolean(term) && !option.textContent.toLowerCase().includes(term);
  });
});

document.addEventListener("submit", async event => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  await handleSubmit(form);
});

modalEl.addEventListener("click", event => {
  if (event.target === modalEl) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && ai.open && !modalEl.open) {
    toggleAiDrawer(false);
  }
});

for (const type of ["pointerdown", "keydown", "wheel", "touchstart"]) {
  document.addEventListener(type, () => noteIdleActivity(), { passive: true });
}
window.addEventListener("focus", () => noteIdleActivity(true));

window.addEventListener("storage", event => {
  if (event.key !== IDLE_STORAGE_KEY || !event.newValue) return;
  const activity = Number(event.newValue);
  if (!Number.isFinite(activity) || activity <= idle.lastActivity) return;
  idle.lastActivity = activity;
  idle.expiresAt = activity + idle.timeoutMs;
  hideIdleWarning();
});

window.addEventListener("beforeunload", event => {
  if (!state.attempt && !(state.view === "brain" && state.brainSession)) return;
  event.preventDefault();
  event.returnValue = "";
});

async function init() {
  try {
    const data = await api("/auth/me", { ignoreAuth: true });
    state.user = data.user;
    await syncIdleSession();
    if (data.user.mustChangePassword) {
      showPassword(true);
      return;
    }
    state.screen = "app";
    state.view = defaultView(data.user.role);
    await loadData();
    render();
  } catch (error) {
    showLogin(error.status === 401 ? "" : error.message);
  }
}

init();
