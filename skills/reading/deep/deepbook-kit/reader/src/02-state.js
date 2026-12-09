// ============================================================================
// 02-state.js — Book Bootstrap, Smart Local Persistence & Shared UI State
// ============================================================================
const RUNTIME_EL = document.getElementById("deepbook-runtime");
const RUNTIME_VERSION = (RUNTIME_EL && RUNTIME_EL.getAttribute("data-runtime-version")) || "1.0.0";

const BOOK = readJsonScript(["deepbook-source", "archbook-source"]);
if (!BOOK || !Array.isArray(BOOK.chapters) || BOOK.chapters.length === 0) {
  const rootEl = document.getElementById("app-root");
  if (rootEl) {
    rootEl.innerHTML =
      '<div style="padding:36px;max-width:640px;margin:0 auto;"><h2>书籍数据缺失或损坏</h2><p>未找到有效的 <code>#deepbook-source</code> 数据块。</p></div>';
  }
  return;
}

const SOURCE_META = normalizeSourceMeta(BOOK);
const COPY = getDomainCopy(BOOK);
const STORAGE_KEY = "deepbook:v1:" + (BOOK.bookId || "default");
const LEGACY_STORAGE_KEY = "archbook:v1:" + (BOOK.bookId || "default");

function createEmptyUserState() {
  return {
    schemaVersion: 1,
    bookId: BOOK.bookId || "default",
    updatedAt: null,
    annotations: [],
    deletedIds: [],
    readChapters: [],
    prefs: {
      theme: "light",
      fontSize: 15,
      drawerWidth: 392
    }
  };
}

function normalizeUserState(raw) {
  const base = createEmptyUserState();
  if (!raw || typeof raw !== "object") return base;
  if (raw.bookId && BOOK.bookId && raw.bookId !== BOOK.bookId) return null;
  return {
    schemaVersion: 1,
    bookId: BOOK.bookId || raw.bookId || "default",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
    annotations: Array.isArray(raw.annotations)
      ? raw.annotations
          .filter(function (a) { return a && typeof a === "object" && typeof a.id === "string" && typeof a.body === "string"; })
          .map(function (a) {
            return {
              id: a.id,
              kind: a.kind === "comment" || a.kind === "revision" ? a.kind : "question",
              status: a.status === "resolved" ? "resolved" : "open",
              chapterId: String(a.chapterId || ""),
              chapterTitle: String(a.chapterTitle || ""),
              targetType: String(a.targetType || "chapter"),
              targetId: String(a.targetId || ""),
              targetLabel: String(a.targetLabel || ""),
              quote: a.quote ? String(a.quote) : "",
              body: String(a.body),
              createdAt: typeof a.createdAt === "string" ? a.createdAt : nowIso(),
              updatedAt: typeof a.updatedAt === "string" ? a.updatedAt : (typeof a.createdAt === "string" ? a.createdAt : nowIso()),
              aiReply: a.aiReply ? String(a.aiReply) : null,
              resolvedInVersion: a.resolvedInVersion != null ? Number(a.resolvedInVersion) : null
            };
          })
      : [],
    deletedIds: Array.isArray(raw.deletedIds)
      ? Array.from(new Set(raw.deletedIds.filter(function (x) { return typeof x === "string" && x.length > 0; })))
      : [],
    readChapters: Array.isArray(raw.readChapters)
      ? Array.from(new Set(raw.readChapters.filter(function (x) { return typeof x === "string"; })))
      : [],
    prefs: {
      theme: raw.prefs && raw.prefs.theme === "dark" ? "dark" : "light",
      fontSize: raw.prefs && Number.isFinite(Number(raw.prefs.fontSize)) ? clamp(Number(raw.prefs.fontSize), 12, 20) : 15,
      drawerWidth: raw.prefs && Number.isFinite(Number(raw.prefs.drawerWidth)) ? clamp(Number(raw.prefs.drawerWidth), 300, 640) : 392
    }
  };
}

function mergeUserState(embeddedRaw, localRaw) {
  const emb = normalizeUserState(embeddedRaw);
  const loc = normalizeUserState(localRaw);
  if (!emb && !loc) return createEmptyUserState();
  if (!emb) return loc;
  if (!loc) return emb;

  const deletedSet = new Set([].concat(emb.deletedIds, loc.deletedIds));
  const byId = new Map();

  function upsert(item, source) {
    if (deletedSet.has(item.id)) return;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, Object.assign({}, item));
      return;
    }
    const prevT = Date.parse(prev.updatedAt || prev.createdAt || "") || 0;
    const curT = Date.parse(item.updatedAt || item.createdAt || "") || 0;
    const winner = curT > prevT ? Object.assign({}, item) : Object.assign({}, prev);
    const other = curT > prevT ? prev : item;
    if (!winner.aiReply && other.aiReply) {
      winner.aiReply = other.aiReply;
      winner.resolvedInVersion = other.resolvedInVersion;
      if (other.status === "resolved" && source === "embedded") {
        winner.status = "resolved";
      }
    }
    byId.set(item.id, winner);
  }

  emb.annotations.forEach(function (a) { upsert(a, "embedded"); });
  loc.annotations.forEach(function (a) { upsert(a, "local"); });

  const mergedAnns = Array.from(byId.values()).sort(function (a, b) {
    return (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0);
  });

  const embT = Date.parse(emb.updatedAt || "") || 0;
  const locT = Date.parse(loc.updatedAt || "") || 0;

  return {
    schemaVersion: 1,
    bookId: BOOK.bookId || "default",
    updatedAt: locT >= embT ? (loc.updatedAt || emb.updatedAt) : emb.updatedAt,
    annotations: mergedAnns,
    deletedIds: Array.from(deletedSet),
    readChapters: Array.from(new Set([].concat(emb.readChapters, loc.readChapters))),
    prefs: loc.updatedAt ? loc.prefs : emb.prefs
  };
}

let storageStatus = { ok: true, msg: "本地已就绪" };

function loadInitialState() {
  const embedded = readJsonScript(["deepbook-user-state", "archbook-user-state"]);
  let local = null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) local = JSON.parse(raw);
  } catch (err) {
    storageStatus = { ok: false, msg: "本地存储不可用，请用导出保存" };
  }
  return mergeUserState(embedded, local);
}

let userState = loadInitialState();

function persistState() {
  userState.updatedAt = nowIso();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    storageStatus = { ok: true, msg: "已存本地 " + formatShortTime(userState.updatedAt).slice(6) };
  } catch (err) {
    storageStatus = { ok: false, msg: "本地存储受限，请导出保存" };
  }
  updateSaveIndicator();
}

function updateSaveIndicator() {
  const el = document.getElementById("db-save-pill");
  if (!el) return;
  el.textContent = storageStatus.msg;
  el.className = "db-save-pill" + (storageStatus.ok ? "" : " err");
}

// Lookup indexes & shared UI state
const chapterById = new Map();
BOOK.chapters.forEach(function (ch) { chapterById.set(ch.id, ch); });
const layerChapters = BOOK.chapters.filter(function (ch) { return ch.type === "layer"; });

const ui = {
  currentChapterId: BOOK.chapters[0].id,
  sidebarCollapsed: window.innerWidth <= 960,
  drawerOpen: false,
  drawerTab: "all",
  drawerScope: "chapter",
  dataMenuOpen: false,
  modal: null,
  fullscreenDiag: null,
  searchQuery: "",
  diagZoom: {},
  diagSelected: {},
  flowStepIdx: {},
  composer: {
    kind: "question",
    chapterId: BOOK.chapters[0].id,
    chapterTitle: BOOK.chapters[0].title,
    targetType: "chapter",
    targetId: BOOK.chapters[0].id,
    targetLabel: BOOK.chapters[0].title,
    quote: "",
    draftText: ""
  },
  aiOpt: {
    mode: "revision",
    includeQuestions: true,
    includeRevisions: true,
    includeComments: false,
    onlyCurrentChapter: false,
    extraNote: ""
  }
};

function applyPrefs() {
  document.documentElement.setAttribute("data-theme", userState.prefs.theme || "light");
  document.documentElement.style.setProperty("--reading-font-size", (userState.prefs.fontSize || 15) + "px");
  document.documentElement.style.setProperty("--drawer-w", (userState.prefs.drawerWidth || 392) + "px");
}

function showToast(msg) {
  let el = document.getElementById("db-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "db-toast";
    el.className = "db-toast hidden";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(function () {
    el.classList.add("hidden");
  }, 2200);
}

function getToneStyle(tone) {
  const valid = ["teal", "blue", "indigo", "amber", "rose", "emerald", "slate"];
  const t = valid.indexOf(tone) >= 0 ? tone : "slate";
  return {
    fg: "var(--tone-" + t + "-fg)",
    bg: "var(--tone-" + t + "-bg)",
    bd: "var(--tone-" + t + "-bd)"
  };
}

function countAnns(filterFn) {
  let n = 0;
  for (let i = 0; i < userState.annotations.length; i++) {
    if (filterFn(userState.annotations[i])) n++;
  }
  return n;
}

function countOpenForChapter(chId) {
  return countAnns(function (a) { return a.chapterId === chId && a.status === "open"; });
}

function countTotalForTarget(targetType, targetId) {
  return countAnns(function (a) { return a.targetType === targetType && a.targetId === targetId; });
}

function syncComposerDefaultAnchor(ch) {
  if (!ch) return;
  ui.composer.chapterId = ch.id;
  ui.composer.chapterTitle = (ch.badge ? ch.badge + " · " : "") + ch.title;
  ui.composer.targetType = "chapter";
  ui.composer.targetId = ch.id;
  ui.composer.targetLabel = ch.title;
  ui.composer.quote = "";
}
