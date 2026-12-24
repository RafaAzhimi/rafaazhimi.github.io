import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyA3pgUsvYHHqyWP9Zy7GIUvi0UWTeHV6dA",
  authDomain: "rafaazhimi-github-io.firebaseapp.com",
  projectId: "rafaazhimi-github-io",
  storageBucket: "rafaazhimi-github-io.firebasestorage.app",
  messagingSenderId: "943032630083",
  appId: "1:943032630083:web:ffc1cfb4f4a67102ff8df6",
  measurementId: "G-35E0DPLQZ2"
};

const COLLECTION_NAME = "pointer_trainer_score_name";
const TARGET_ID = null;
const MAX_RESULTS = 100;
const THEME_STORAGE_KEY = "rafaazhimi_theme";
const USE_LOCAL_DEBUG_DATA = false;

const DEBUG_ENTRIES = [
  {
    name: "NoobMaster69",
    score: 51,
    createdAt: new Date("2026-12-25T06:42:14+11:00"),
    targetId: "pointer_trainer_score_name"
  },
  {
    name: "rafa.azhimi",
    score: 84,
    createdAt: new Date("2026-12-24T19:15:00+11:00"),
    targetId: "pointer_trainer_score_name"
  },
  {
    name: "CursorSprint",
    score: 39,
    createdAt: new Date("2026-12-23T14:05:30+11:00"),
    targetId: "pointer_trainer_score_name"
  }
];

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const dom = {
  list: document.getElementById("score-list"),
  status: document.getElementById("leaderboard-status"),
  countChip: document.getElementById("scores-count"),
  sideCount: document.getElementById("side-score-count"),
  refreshBtn: document.getElementById("refresh-button"),
  themeToggle: document.getElementById("theme-toggle"),
  themeLabel: document.getElementById("theme-label"),
  tabButtons: Array.from(document.querySelectorAll("[data-tab-target]")),
  views: Array.from(document.querySelectorAll(".view"))
};

const dateFormatter = new Intl.DateTimeFormat("en-AU", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Australia/Sydney"
});

function toScore(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function toTimestamp(value) {
  if (!value) return 0;
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  const ms = date.getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function formatDate(value) {
  const ms = toTimestamp(value);
  return ms === 0 ? "—" : dateFormatter.format(new Date(ms));
}

function rankSubmissions(entries) {
  return [...entries].sort((a, b) => {
    const scoreDelta = toScore(b.score) - toScore(a.score);
    if (scoreDelta !== 0) return scoreDelta;

    const timeDelta = toTimestamp(b.createdAt) - toTimestamp(a.createdAt);
    if (timeDelta !== 0) return timeDelta;

    return String(a.name ?? "").localeCompare(String(b.name ?? ""));
  });
}

function setActiveTab(targetView) {
  dom.tabButtons.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.tabTarget === targetView);
  });
  dom.views.forEach((view) => {
    view.classList.toggle("is-active", view.dataset.view === targetView);
  });
}

function applyTheme(isDark) {
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  if (dom.themeToggle) dom.themeToggle.checked = isDark;
  if (dom.themeLabel) dom.themeLabel.textContent = isDark ? "Dark" : "Light";

  try {
    localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function readSavedTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setStatus(message, isError = false) {
  if (!dom.status) return;
  dom.status.textContent = message;
  dom.status.classList.toggle("is-error", isError);
}

function updateCounts(total) {
  const label = total === 1 ? "submission" : "submissions";
  if (dom.countChip) dom.countChip.textContent = `${total} ${label}`;
  if (dom.sideCount) dom.sideCount.textContent = String(total);
}

function renderSubmissions(submissions) {
  if (!dom.list) return;
  dom.list.replaceChildren();

  if (submissions.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No submissions found.";
    dom.list.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  submissions.forEach((entry, index) => {
    const row = document.createElement("li");
    row.className = "score-row";

    const nameEl = document.createElement("span");
    nameEl.className = "score-name";
    nameEl.textContent = `${index + 1}. ${entry.name ?? "Anonymous"}`;

    const scoreEl = document.createElement("span");
    scoreEl.className = "score-value";
    scoreEl.textContent = String(toScore(entry.score));

    const dateEl = document.createElement("span");
    dateEl.className = "score-date";
    dateEl.textContent = formatDate(entry.createdAt);

    row.append(nameEl, scoreEl, dateEl);
    fragment.appendChild(row);
  });

  dom.list.appendChild(fragment);
}

async function fetchSubmissions() {
  if (USE_LOCAL_DEBUG_DATA) {
    return TARGET_ID
      ? DEBUG_ENTRIES.filter((entry) => entry.targetId === TARGET_ID)
      : DEBUG_ENTRIES;
  }

  const colRef = collection(db, COLLECTION_NAME);
  const constraints = [];

  if (TARGET_ID) {
    constraints.push(where("targetId", "==", TARGET_ID));
  }

  try {
    const ordered = query(colRef, ...constraints, orderBy("score", "desc"), limit(MAX_RESULTS));
    const snap = await getDocs(ordered);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    const fallback = query(colRef, ...constraints, limit(MAX_RESULTS));
    const snap = await getDocs(fallback);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
}

async function refreshLeaderboard() {
  setStatus("Loading submissions…", false);
  if (dom.refreshBtn) dom.refreshBtn.disabled = true;

  try {
    const raw = await fetchSubmissions();
    const ranked = rankSubmissions(raw);

    renderSubmissions(ranked);
    updateCounts(ranked.length);

    const label = ranked.length === 1 ? "submission" : "submissions";
    setStatus(`Ranked from highest score.`);
  } catch (error) {
    console.error("Failed to load submissions:", error);
    setStatus(`Failed to load submissions: ${error.message}`, true);
  } finally {
    if (dom.refreshBtn) dom.refreshBtn.disabled = false;
  }
}

function initEvents() {
  dom.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => setActiveTab(btn.dataset.tabTarget));
  });

  if (dom.themeToggle) {
    dom.themeToggle.addEventListener("change", () => applyTheme(dom.themeToggle.checked));
  }

  if (dom.refreshBtn) {
    dom.refreshBtn.addEventListener("click", refreshLeaderboard);
  }
}

export const firebaseServices = {
  app,
  auth,
  db,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  addDoc,
  doc,
  updateDoc,
  deleteDoc
};

applyTheme(readSavedTheme() !== "light");
initEvents();
refreshLeaderboard();