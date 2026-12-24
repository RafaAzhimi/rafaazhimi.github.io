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

const firebaseConfig = {
  apiKey: "AIzaSyA3pgUsvYHHqyWP9Zy7GIUvi0UWTeHV6dA",
  authDomain: "rafaazhimi-github-io.firebaseapp.com",
  projectId: "rafaazhimi-github-io",
  storageBucket: "rafaazhimi-github-io.firebasestorage.app",
  messagingSenderId: "943032630083",
  appId: "1:943032630083:web:ffc1cfb4f4a67102ff8df6",
  measurementId: "G-35E0DPLQZ2"
};

const COLLECTION_NAME = "scores";
const TARGET_ID = "pointer_trainer_score_name"; // Set to null to fetch all docs
const THEME_STORAGE_KEY = "rafaazhimi_theme";

// Keep false so live Firestore is always used; set true only for offline mock testing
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const listEl = document.getElementById("score-list");
const statusEl = document.getElementById("leaderboard-status");
const countChip = document.getElementById("scores-count");
const sideCount = document.getElementById("side-score-count");
const refreshBtn = document.getElementById("refresh-button");
const themeToggle = document.getElementById("theme-toggle");
const themeLabel = document.getElementById("theme-label");

const dateFormatter = new Intl.DateTimeFormat("en-AU", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Australia/Sydney"
});

function formatDate(value) {
  if (!value) return "—";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

// Tabs
document.querySelectorAll("[data-tab-target]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tabTarget;
    document.querySelectorAll(".tab-button").forEach((b) => b.classList.toggle("is-active", b === btn));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === target));
  });
});

// Theme toggle
function applyTheme(isDark) {
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  if (themeToggle) themeToggle.checked = isDark;
  if (themeLabel) themeLabel.textContent = isDark ? "Dark" : "Light";
  try {
    localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

const savedTheme = (() => {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
})();

if (themeToggle) {
  themeToggle.addEventListener("change", () => applyTheme(themeToggle.checked));
}
applyTheme(savedTheme !== "light");

function renderList(submissions) {
  listEl.innerHTML = "";

  if (submissions.length === 0) {
    const li = document.createElement("li");
    li.className = "empty-state";
    li.textContent = "No submissions found.";
    listEl.appendChild(li);
    return;
  }

  submissions.forEach((submission) => {
    const li = document.createElement("li");
    li.className = "score-row";

    const nameSpan = document.createElement("span");
    nameSpan.className = "score-name";
    nameSpan.textContent = submission.name ?? "Anonymous";

    const scoreSpan = document.createElement("span");
    scoreSpan.className = "score-value";
    scoreSpan.textContent = String(submission.score ?? 0);

    const dateSpan = document.createElement("span");
    dateSpan.className = "score-date";
    dateSpan.textContent = formatDate(submission.createdAt);

    li.append(nameSpan, scoreSpan, dateSpan);
    listEl.appendChild(li);
  });
}

async function fetchFirestoreSubmissions() {
  const colRef = collection(db, COLLECTION_NAME);

  // Try ordered query first; fall back to unordered query if a composite index isn't set yet
  try {
    const orderedQuery = TARGET_ID
      ? query(
          colRef,
          where("targetId", "==", TARGET_ID),
          orderBy("createdAt", "desc"),
          limit(100)
        )
      : query(colRef, orderBy("createdAt", "desc"), limit(100));

    const snap = await getDocs(orderedQuery);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (orderErr) {
    const fallbackQuery = TARGET_ID
      ? query(colRef, where("targetId", "==", TARGET_ID), limit(100))
      : query(colRef, limit(100));

    const snap = await getDocs(fallbackQuery);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
}

async function loadScores() {
  statusEl.classList.remove("is-error");
  statusEl.textContent = "Loading submissions…";
  refreshBtn.disabled = true;

  try {
    const submissions = USE_LOCAL_DEBUG_DATA
      ? (TARGET_ID
          ? DEBUG_ENTRIES.filter((entry) => entry.targetId === TARGET_ID)
          : DEBUG_ENTRIES)
      : await fetchFirestoreSubmissions();

    renderList(submissions);

    const label = submissions.length === 1 ? "submission" : "submissions";
    countChip.textContent = `${submissions.length} ${label}`;
    sideCount.textContent = String(submissions.length);
    statusEl.textContent = `Showing ${submissions.length} ${label}.`;
  } catch (err) {
    console.error("Failed to load submissions:", err);
    statusEl.classList.add("is-error");
    statusEl.textContent = `Failed to load submissions: ${err.message}`;
  } finally {
    refreshBtn.disabled = false;
  }
}

// Optional helpers if you later wire admin/auth actions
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

refreshBtn.addEventListener("click", loadScores);
loadScores();