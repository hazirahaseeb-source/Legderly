const PRODUCTION_REDIRECT_URL = "https://legderly-main.vercel.app/";
let storageKey = "ledgerly-transactions";
let transactions = [];
let currency = localStorage.getItem("ledgerly-currency") || "UGX";
let editingId = null;
let currentUser = null;
let recoveryActive = false;
let authAttemptInProgress = false;
let authEventVersion = 0;

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

const today = localDate();
let currentMonth = new Date(today.slice(0, 7) + "-01T12:00:00");
const supabaseReady = Boolean(
  window.supabase &&
  window.SUPABASE_URL &&
  window.SUPABASE_ANON_KEY &&
  !window.SUPABASE_URL.includes("YOUR_PROJECT_ID") &&
  !window.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
);
const supabaseClient = supabaseReady
  ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY)
  : null;


const ICONS = {
  "layout-dashboard": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  "book-open": '<path d="M12 7v14"/><path d="M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13"/><path d="M3 18a2 2 0 0 0 2 2h3a4 4 0 0 1 4 2 4 4 0 0 1 4-2h3a2 2 0 0 0 2-2"/>',
  "chart-no-axes-combined": '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/><path d="M15 9h4v4"/>',
  "bell": '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
  "clipboard-list": '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M9 9h6M9 13h6M9 17h3"/>',
  "moon": '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
  "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  "upload": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  "wallet": '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h.01"/><path d="M6 5V3h12v2"/>',
  "trending-up": '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  "trending-down": '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
  "percent": '<path d="m19 5-14 14"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  "sparkles": '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z"/>',
  "receipt-text": '<path d="M4 2v20l3-2 3 2 2-2 3 2 3-2 2 2V2l-3 2-3-2-2 2-3-2-3 2-3-2Z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  "menu": '<path d="M4 6h16M4 12h16M4 18h16"/>',
  "x": '<path d="m18 6-12 12M6 6l12 12"/>',
  "plus": '<path d="M12 5v14M5 12h14"/>',
  "chevron-left": '<path d="m15 18-6-6 6-6"/>',
  "chevron-right": '<path d="m9 18 6-6-6-6"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
};
function iconSvg(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = ICONS[name] || ICONS["receipt-text"];
  return svg;
}
function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((node) => {
    const name = node.dataset.icon;
    node.replaceChildren(iconSvg(name));
  });
}

const byId = (id) => document.getElementById(id);
const authShell = byId("auth-shell");
const appShell = byId("app-shell");
const authMessage = byId("auth-message");
const authTitle = byId("auth-title");
const authEyebrow = byId("auth-eyebrow");
const authDescription = byId("auth-description");
const authSwitch = byId("auth-switch");
const authResend = byId("auth-resend");
const authForms = {
  "sign-in": byId("sign-in-form"),
  "sign-up": byId("sign-up-form"),
  "forgot-password": byId("forgot-password-form"),
  recovery: byId("recovery-form")
};
const authCopy = {
  "sign-in": ["WELCOME BACK", "Sign in to your books", "Use your account to keep your financial records private and available wherever you work."],
  "sign-up": ["GET STARTED", "Create your Ledgerly account", "Your financial records are private to your account."],
  "forgot-password": ["PASSWORD RESET", "Reset your password", "Enter the email address for your Ledgerly account. We will send a secure reset link."],
  recovery: ["PASSWORD RESET", "Choose a new password", "Set a new password for your Ledgerly account."]
};

function money(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function monthKey(date) {
  return String(date || "").slice(0, 7);
}

function currentMonthKey() {
  return currentMonth.getFullYear() + "-" + String(currentMonth.getMonth() + 1).padStart(2, "0");
}

function monthName(date) {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function formatDate(date) {
  return new Date(date + "T12:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

const OFFLINE_DB_NAME = "ledgerly-offline";
const OFFLINE_DB_VERSION = 1;
let offlineDbPromise = null;
let syncInProgress = false;
let syncRequested = false;
let queueFlushInProgress = false;
let queueFlushPromise = null;
let queueFlushRequested = false;
let syncRetryTimer = null;
let syncRetryAttempt = 0;
const SYNC_RETRY_BASE_MS = 5000;
const SYNC_RETRY_MAX_MS = 5 * 60 * 1000;

function openOfflineDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (offlineDbPromise) return offlineDbPromise;
  offlineDbPromise = new Promise((resolve) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("workspaces")) db.createObjectStore("workspaces", { keyPath: "userId" });
      if (!db.objectStoreNames.contains("pending")) db.createObjectStore("pending", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      console.warn("Ledgerly could not open IndexedDB:", request.error);
      resolve(null);
    };
    request.onblocked = () => resolve(null);
  });
  return offlineDbPromise;
}

function idbRequest(storeName, mode, action) {
  return openOfflineDb().then((db) => {
    if (!db) return null;
    return new Promise((resolve) => {
      let result = null;
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      try {
        const tx = db.transaction(storeName, mode);
        const request = action(tx.objectStore(storeName));
        request.onsuccess = () => { result = request.result ?? null; };
        request.onerror = () => {
          console.warn("Ledgerly local database request failed:", request.error);
          finish(null);
        };
        tx.oncomplete = () => finish(result ?? (mode === "readwrite" ? true : null));
        tx.onerror = () => {
          console.warn("Ledgerly local database transaction failed:", tx.error);
          finish(null);
        };
        tx.onabort = () => finish(null);
      } catch (error) {
        console.warn("Ledgerly local database operation failed:", error);
        finish(null);
      }
    });
  });
}

function setSyncStatus(state, detail) {
  const dot = byId("sync-dot");
  if (!dot) return;
  dot.classList.toggle("is-offline", state === "offline");
  dot.classList.toggle("is-pending", state === "pending");
  dot.classList.toggle("is-error", state === "error");
  const labels = {
    synced: "Ledgerly is synced",
    pending: detail || "Changes waiting to sync",
    offline: "Offline. Changes will sync when connection returns.",
    error: detail || "Sync needs attention"
  };
  dot.title = labels[state] || "Ledgerly sync status";
  dot.setAttribute("aria-label", dot.title);
}

async function persistOfflineWorkspace() {
  if (!currentUser) return;
  await idbRequest("workspaces", "readwrite", (store) =>
    store.put({ userId: currentUser.id, transactions, savedAt: new Date().toISOString() })
  );
}

async function restoreOfflineWorkspace(userId) {
  const snapshot = await idbRequest("workspaces", "readonly", (store) => store.get(userId));
  if (!snapshot || !Array.isArray(snapshot.transactions)) return false;
  if (!currentUser || currentUser.id !== userId) return false;

  // Reconcile by transaction ID. Keep the current local version when an ID
  // already exists, and recover only records missing from localStorage.
  const knownIds = new Set(transactions.map((entry) => String(entry.id)));
  const recovered = snapshot.transactions.filter((entry) =>
    entry && entry.id != null && !knownIds.has(String(entry.id))
  );
  if (!recovered.length) return false;

  transactions = [...transactions, ...recovered];
  try {
    localStorage.setItem(storageKey, JSON.stringify(transactions));
  } catch (error) {
    console.warn("Ledgerly could not persist recovered transactions:", error);
    setSyncStatus("error", "Recovered records are visible but device storage needs attention.");
  }
  render();
  return true;
}

function pendingKey(userId, id) {
  return String(userId) + ":" + String(id);
}

async function getPendingChanges(userId) {
  const db = await openOfflineDb();
  let indexedItems = [];
  if (db) {
    const items = await idbRequest("pending", "readonly", (store) => store.getAll());
    if (Array.isArray(items)) indexedItems = items.filter((item) => item.userId === userId);
  }
  let fallbackItems = [];
  try {
    const all = JSON.parse(localStorage.getItem("ledgerly-pending-" + userId) || "[]");
    if (Array.isArray(all)) fallbackItems = all;
  } catch {}
  const merged = new Map();
  [...fallbackItems, ...indexedItems].forEach((item) => {
    if (!item || !item.key) return;
    const existing = merged.get(item.key);
    const existingTime = Date.parse(existing?.queuedAt || "") || 0;
    const incomingTime = Date.parse(item.queuedAt || "") || 0;
    if (!existing || incomingTime >= existingTime) merged.set(item.key, item);
  });
  return [...merged.values()];
}

async function storePendingChange(change) {
  // Keep two local copies. IndexedDB is the primary queue; localStorage is a
  // second recovery copy so a browser storage failure cannot silently strand it.
  const key = "ledgerly-pending-" + change.userId;
  let localCopySaved = false;
  try {
    let items = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(items)) items = [];
    const index = items.findIndex((item) => item.key === change.key);
    if (index >= 0) items[index] = change;
    else items.push(change);
    localStorage.setItem(key, JSON.stringify(items));
    localCopySaved = true;
  } catch (error) {
    console.warn("Ledgerly localStorage queue copy failed:", error);
  }

  const db = await openOfflineDb();
  let indexedCopySaved = false;
  if (db) {
    const stored = await idbRequest("pending", "readwrite", (store) => store.put(change));
    indexedCopySaved = stored !== null;
  }
  if (!localCopySaved && !indexedCopySaved) {
    setSyncStatus("error", "This change could not be saved on this device. Free up storage and try again.");
    throw new Error("Ledgerly could not save this change locally. Your transaction has not been confirmed as saved.");
  }
  setSyncStatus("pending", "Saved on this device. Waiting for cloud sync.");
  return true;
}

async function removePendingChange(change) {
  const db = await openOfflineDb();
  if (db) await idbRequest("pending", "readwrite", (store) => store.delete(change.key));
  const key = "ledgerly-pending-" + change.userId;
  try {
    const items = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify(items.filter((item) => item.key !== change.key)));
  } catch (error) {
    console.warn("Ledgerly could not clear the local queue mirror:", error);
  }
}

async function persistChangeForSync(operation, entryOrId) {
  if (!currentUser) return;
  const id = operation === "upsert" ? entryOrId.id : entryOrId;
  await storePendingChange({
    key: pendingKey(currentUser.id, id),
    userId: currentUser.id,
    id,
    operation,
    payload: operation === "upsert" ? { ...entryOrId, user_id: currentUser.id } : null,
    queuedAt: new Date().toISOString()
  });
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(transactions));
  } catch (error) {
    console.error("Ledgerly could not update its local snapshot:", error);
    setSyncStatus("error", "Device storage is full. Export a backup and free storage.");
  }
  persistOfflineWorkspace().catch((error) => {
    console.warn("Ledgerly workspace recovery copy could not be updated:", error);
    setSyncStatus("error", "The device recovery copy could not be updated.");
  });
}

function totals(list) {
  return list.reduce((result, entry) => {
    const amount = Number(entry.amount) || 0;
    if (entry.type === "sale") result.sales += amount;
    if (entry.type === "expense") result.expenses += amount;
    return result;
  }, { sales: 0, expenses: 0 });
}

function setAuthMessage(message, type) {
  authMessage.hidden = !message;
  authMessage.textContent = message || "";
  authMessage.className = "auth-message " + (type || "");
}

function showAuthView(view) {
  // Fail closed: the private app must never remain visible on an auth screen.
  appShell.hidden = true;
  authShell.hidden = false;
  transactions = [];
  Object.entries(authForms).forEach(([name, form]) => {
    form.hidden = name !== view;
  });
  const copy = authCopy[view];
  authEyebrow.textContent = copy[0];
  authTitle.textContent = copy[1];
  authDescription.textContent = copy[2];
  authSwitch.hidden = view === "forgot-password" || view === "recovery";
  authResend.hidden = view !== "sign-in";
  setAuthMessage();
  authShell.hidden = false;
  appShell.hidden = true;
  const input = authForms[view].querySelector("input");
  if (input) input.focus();
}

function showDashboard(user) {
  if (!user || !user.id) {
    showAuthView("sign-in");
    return;
  }
  recoveryActive = false;
  currentUser = user;
  storageKey = "ledgerly-transactions-" + user.id;
  try {
    transactions = JSON.parse(localStorage.getItem(storageKey) || "[]");
  } catch {
    transactions = [];
  }
  authShell.hidden = true;
  appShell.hidden = false;
  byId("account-email").textContent = user.email || "Secure account";
  render();
  // Auth state listeners run while Supabase is processing an auth event.
  // Defer database requests until that callback has fully returned.
  window.setTimeout(async () => {
    if (currentUser && currentUser.id === user.id && !appShell.hidden) {
      await restoreOfflineWorkspace(user.id);
      if (navigator.onLine) await syncFromSupabase();
      else setSyncStatus("offline");
    }
  }, 0);
}

function readableAuthError(error, fallback) {
  if (!error) return fallback;
  if (error.code === "over_email_send_rate_limit") return "Too many emails were requested. Please wait before trying again.";
  if (error.code === "email_not_confirmed") return "Please confirm your email before signing in.";
  return error.message || fallback;
}

async function handleRecovery(session) {
  if (!session) {
    showAuthView("sign-in");
    setAuthMessage("This reset link is invalid or has expired. Request a new one and try again.", "error");
    return;
  }
  recoveryActive = true;
  currentUser = session.user;
  showAuthView("recovery");
  window.history.replaceState({}, document.title, window.location.pathname);
}

function scheduleSyncRetry() {
  if (syncRetryTimer || !currentUser || !navigator.onLine) return;
  const delay = Math.min(SYNC_RETRY_BASE_MS * (2 ** syncRetryAttempt), SYNC_RETRY_MAX_MS);
  syncRetryAttempt = Math.min(syncRetryAttempt + 1, 10);
  syncRetryTimer = window.setTimeout(() => {
    syncRetryTimer = null;
    if (currentUser && navigator.onLine) syncFromSupabase();
  }, delay);
}

function cancelSyncRetry(resetAttempts = false) {
  if (syncRetryTimer) window.clearTimeout(syncRetryTimer);
  syncRetryTimer = null;
  if (resetAttempts) syncRetryAttempt = 0;
}

function flushPendingChanges() {
  if (!supabaseClient || !currentUser || !navigator.onLine) return Promise.resolve();
  if (queueFlushPromise) {
    queueFlushRequested = true;
    return queueFlushPromise.then(() => {
      if (queueFlushRequested && navigator.onLine && currentUser) return flushPendingChanges();
    });
  }

  queueFlushInProgress = true;
  queueFlushPromise = (async () => {
    do {
      queueFlushRequested = false;
      const userId = currentUser && currentUser.id;
      if (!userId || !navigator.onLine) break;
      const pending = await getPendingChanges(userId);
      for (const change of pending.sort((a, b) => String(a.queuedAt).localeCompare(String(b.queuedAt)))) {
        if (!currentUser || currentUser.id !== userId) return;
        const result = change.operation === "delete"
          ? await supabaseClient.from("transactions").delete().eq("id", change.id).eq("user_id", userId)
          : await supabaseClient.from("transactions").upsert(change.payload);
        if (result.error) {
          console.warn("Ledgerly sync is waiting:", result.error.message);
          setSyncStatus("error", "Sync paused: " + result.error.message);
          const status = Number(result.error.status) || 0;
          const retryable = !status || status === 408 || status === 429 || status >= 500;
          if (retryable) scheduleSyncRetry();
          return;
        }
        await removePendingChange(change);
        cancelSyncRetry(true);
      }
      const remaining = await getPendingChanges(userId);
      if (!remaining.length) {
        cancelSyncRetry(true);
        setSyncStatus("synced");
      } else {
        setSyncStatus("pending", remaining.length + " change(s) waiting to sync");
      }
    } while (queueFlushRequested && navigator.onLine && currentUser);
  })().finally(() => {
    queueFlushInProgress = false;
    queueFlushPromise = null;
    if (queueFlushRequested && navigator.onLine && currentUser) {
      queueFlushRequested = false;
      window.setTimeout(() => flushPendingChanges(), 0);
    }
  });
  return queueFlushPromise;
}
async function syncFromSupabase() {
  if (!supabaseClient || !currentUser) return;
  if (!navigator.onLine) {
    setSyncStatus("offline");
    return;
  }
  if (syncInProgress) {
    syncRequested = true;
    return;
  }
  syncInProgress = true;
  const userId = currentUser.id;
  try {
    await flushPendingChanges();
    if (!currentUser || currentUser.id !== userId) return;
    const result = await supabaseClient.from("transactions").select("*").order("date", { ascending: false });
    if (result.error) {
      console.error("Could not load Supabase transactions:", result.error.message);
      setSyncStatus("error", "Unable to refresh records. Ledgerly will retry automatically.");
      const status = Number(result.error.status) || 0;
      if (!status || status === 408 || status === 429 || status >= 500) scheduleSyncRetry();
      return;
    }
    let latest = result.data || [];
    const pending = await getPendingChanges(userId);
    pending.forEach((change) => {
      latest = latest.filter((entry) => String(entry.id) !== String(change.id));
      if (change.operation === "upsert" && change.payload) latest.push(change.payload);
    });
    transactions = latest;
    save();
    render();
    if (!pending.length) setSyncStatus("synced");
    else setSyncStatus("pending", pending.length + " change(s) waiting to sync");
    initialiseReminders();
    loadContactsLedger();
  } catch (error) {
    console.warn("Ledgerly sync failed:", error);
    setSyncStatus("error", "Sync will retry automatically when connected.");
    scheduleSyncRetry();
  } finally {
    syncInProgress = false;
    if (syncRequested && navigator.onLine && currentUser) {
      syncRequested = false;
      window.setTimeout(() => syncFromSupabase(), 0);
    }
  }
}

async function upsertSupabase(entry) {
  if (!supabaseClient || !currentUser) return false;
  // Queue first, even while online, so a refresh or network drop cannot lose a write.
  await persistChangeForSync("upsert", entry);
  if (navigator.onLine) await flushPendingChanges();
  return true;
}

async function deleteSupabase(id) {
  if (!supabaseClient || !currentUser) return false;
  await persistChangeForSync("delete", id);
  if (navigator.onLine) await flushPendingChanges();
  return true;
}

function drawChart() {
  const canvas = byId("cashflow-chart");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(rect.width, 1);
  const height = 246;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = height + "px";
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const days = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const bucketCount = 8;
  const sales = Array(bucketCount).fill(0);
  const expenses = Array(bucketCount).fill(0);
  const monthKeyForChart = currentMonthKey();
  // Aggregate once rather than filtering the full transaction list eight times.
  // This keeps chart redraws quick as a business builds its history.
  transactions.forEach((entry) => {
    if (monthKey(entry.date) !== monthKeyForChart) return;
    const day = Number(String(entry.date).slice(8, 10));
    if (!Number.isFinite(day) || day < 1 || day > days) return;
    const bucket = Math.min(bucketCount - 1, Math.floor((day - 1) * bucketCount / days));
    const amount = Number(entry.amount) || 0;
    if (entry.type === "sale") sales[bucket] += amount;
    else if (entry.type === "expense") expenses[bucket] += amount;
  });

  const ceiling = Math.max(...sales, ...expenses, 1) * 1.18;
  const computed = getComputedStyle(document.body);
  const grid = computed.getPropertyValue("--line").trim() || "rgba(120,140,160,.18)";
  const blue = computed.getPropertyValue("--green").trim() || "#168568";
  const red = computed.getPropertyValue("--red").trim() || "#d87970";
  const muted = computed.getPropertyValue("--muted").trim() || "#8994a5";
  const left = 5, right = width - 5, top = 10, bottom = height - 10;
  context.clearRect(0, 0, width, height);

  context.save();
  context.strokeStyle = grid;
  context.lineWidth = 1;
  context.setLineDash([3, 5]);
  for (let index = 0; index < 4; index += 1) {
    const y = Math.round(top + index * (bottom - top) / 3) + .5;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(right, y);
    context.stroke();
  }
  context.restore();

  function pointsFor(values) {
    return values.map((value, index) => {
      const x = left + index * (right - left) / (values.length - 1);
      const y = bottom - value / ceiling * (bottom - top);
      return [x, y];
    });
  }
  function trace(points) {
    context.beginPath();
    points.forEach((point, index) => {
      if (!index) context.moveTo(point[0], point[1]);
      else {
        const previous = points[index - 1];
        const mid = (previous[0] + point[0]) / 2;
        context.bezierCurveTo(mid, previous[1], mid, point[1], point[0], point[1]);
      }
    });
  }
  function plot(values, color, fill) {
    const points = pointsFor(values);
    if (fill) {
      const gradient = context.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, color + "30");
      gradient.addColorStop(1, color + "00");
      trace(points);
      context.lineTo(right, bottom);
      context.lineTo(left, bottom);
      context.closePath();
      context.fillStyle = gradient;
      context.fill();
    }
    trace(points);
    context.strokeStyle = color;
    context.lineWidth = 2.6;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.stroke();
    points.forEach((point, index) => {
      if (index !== points.length - 1 && values[index] === 0) return;
      context.beginPath();
      context.arc(point[0], point[1], index === points.length - 1 ? 4 : 2.5, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
      context.beginPath();
      context.arc(point[0], point[1], index === points.length - 1 ? 7 : 4.5, 0, Math.PI * 2);
      context.strokeStyle = color + "38";
      context.lineWidth = 1.5;
      context.stroke();
    });
  }
  plot(sales, blue, true);
  plot(expenses, red, false);

  byId("axis-top").textContent = money(ceiling);
  byId("axis-mid").textContent = money(ceiling * .66);
  byId("axis-low").textContent = money(ceiling * .33);
  byId("axis-zero").textContent = money(0);
  const labels = [1, Math.ceil(days / 4), Math.ceil(days / 2), Math.ceil(days * .75), days];
  const labelContainer = byId("chart-labels");
  labelContainer.replaceChildren();
  labels.forEach((day) => {
    const label = document.createElement("span");
    label.textContent = day + " " + currentMonth.toLocaleDateString(undefined, { month: "short" });
    labelContainer.append(label);
  });
}
function renderCategories(list, expenses) {
  const container = byId("category-list");
  const data = new Map();
  list.filter((entry) => entry.type === "expense").forEach((entry) => {
    const category = entry.category || "Other";
    data.set(category, (data.get(category) || 0) + (Number(entry.amount) || 0));
  });
  container.replaceChildren();
  if (!data.size) {
    const empty = document.createElement("p");
    empty.className = "category-empty";
    empty.textContent = "No expense categories have been recorded for this period.";
    container.append(empty);
    return;
  }
  const colors = ["#2d63db", "#138169", "#a765d8", "#cf7548", "#c35e52"];
  [...data.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([category, amount], index) => {
    const row = document.createElement("div");
    row.className = "category-row";
    const name = document.createElement("span");
    name.textContent = category;
    const bar = document.createElement("span");
    bar.className = "category-bar";
    const fill = document.createElement("i");
    fill.style.width = Math.max(3, amount / Math.max(expenses, 1) * 100) + "%";
    fill.style.background = colors[index];
    bar.append(fill);
    const value = document.createElement("span");
    value.textContent = money(amount);
    row.append(name, bar, value);
    container.append(row);
  });
}

function textCell(value, className) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = value;
  return cell;
}

function renderTable(list) {
  const body = byId("transaction-list");
  body.replaceChildren();
  list.forEach((entry) => {
    const row = document.createElement("tr");
    const entryCell = document.createElement("td");
    entryCell.className = "entry-cell";
    const icon = document.createElement("span");
    icon.className = "type-icon " + entry.type;
    icon.append(iconSvg(entry.type === "sale" ? "trending-up" : "trending-down"));
    const description = document.createElement("span");
    description.textContent = entry.description;
    entryCell.append(icon, description);
    const category = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "category";
    badge.textContent = entry.category;
    category.append(badge);
    const sign = entry.type === "sale" ? "+" : "−";
    const amount = textCell(sign + money(entry.amount), "amount-cell amount-" + entry.type);
    const actions = document.createElement("td");
    const edit = document.createElement("button");
    edit.className = "edit-button";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openEntryModal("edit", entry.id));
    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => removeEntry(entry.id));
    actions.append(edit, remove);
    row.append(entryCell, textCell(formatDate(entry.date)), category, amount, actions);
    body.append(row);
  });
  byId("empty-state").hidden = list.length > 0;
}

function renderHistory(list) {
  const container = byId("daily-history-list");
  const days = [...new Set(list.map((entry) => entry.date))];
  container.replaceChildren();
  if (!days.length) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Daily results will appear here once activity is recorded.";
    container.append(empty);
    return;
  }
  days.forEach((date) => {
    const result = totals(list.filter((entry) => entry.date === date));
    const profit = result.sales - result.expenses;
    const row = document.createElement("div");
    row.className = "history-row";
    const formatted = new Date(date + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const dateColumn = document.createElement("span");
    dateColumn.textContent = formatted;
    const sales = document.createElement("span");
    sales.textContent = "Sales ";
    const salesValue = document.createElement("strong");
    salesValue.textContent = money(result.sales);
    sales.append(salesValue);
    const expenses = document.createElement("span");
    expenses.textContent = "Expenses ";
    const expensesValue = document.createElement("strong");
    expensesValue.textContent = money(result.expenses);
    expenses.append(expensesValue);
    const net = document.createElement("strong");
    net.className = profit < 0 ? "loss" : "profit";
    net.textContent = money(profit);
    row.append(dateColumn, sales, expenses, net);
    container.append(row);
  });
}


function dateRangeTransactions() {
  const start = byId("report-start").value;
  const end = byId("report-end").value;
  return transactions.filter((entry) => (!start || entry.date >= start) && (!end || entry.date <= end));
}
function renderReport() {
  if (!byId("report-start")) return;
  const list = dateRangeTransactions();
  const result = totals(list);
  const net = result.sales - result.expenses;
  byId("report-revenue").textContent = money(result.sales);
  byId("report-expenses").textContent = money(result.expenses);
  byId("report-net").textContent = money(net);
  byId("report-margin").textContent = result.sales ? (net / result.sales * 100).toFixed(1) + "%" : "—";
  const categories = new Map();
  const days = new Map();
  list.forEach((entry) => {
    if (entry.type === "expense") categories.set(entry.category || "Other", (categories.get(entry.category || "Other") || 0) + Number(entry.amount || 0));
    if (!days.has(entry.date)) days.set(entry.date, []);
    days.get(entry.date).push(entry);
  });
  const categoryBox = byId("report-categories");
  categoryBox.replaceChildren();
  if (!categories.size) categoryBox.textContent = "No expenses in this date range.";
  [...categories.entries()].sort((a,b)=>b[1]-a[1]).forEach(([name,amount])=>{
    const row=document.createElement("div"); row.className="report-line";
    const label=document.createElement("span"); label.textContent=name;
    const value=document.createElement("strong"); value.textContent=money(amount);
    row.append(label,value); categoryBox.append(row);
  });
  const dayBox = byId("report-days");
  dayBox.replaceChildren();
  if (!days.size) dayBox.textContent = "No entries in this date range.";
  [...days.entries()].sort((a,b)=>b[0].localeCompare(a[0])).forEach(([date,entries])=>{
    const dayTotals=totals(entries); const row=document.createElement("div"); row.className="report-line";
    const label=document.createElement("span"); label.textContent=formatDate(date);
    const value=document.createElement("strong"); value.textContent=money(dayTotals.sales-dayTotals.expenses);
    row.append(label,value); dayBox.append(row);
  });
}
async function loadAuditTrail() {
  const box=byId("audit-list");
  if (!supabaseClient || !currentUser) { box.textContent="Sign in to view audit activity."; return; }
  box.innerHTML='<p class="history-empty">Loading audit activity…</p>';
  const [ledgerResult,paymentResult]=await Promise.all([
    supabaseClient.from("transaction_audit").select("id,transaction_id,action,old_data,new_data,changed_at").order("changed_at",{ascending:false}).limit(100),
    supabaseClient.from("payment_audit_log").select("id,entity_table,entity_id,operation,old_data,new_data,actor_id,changed_at").order("changed_at",{ascending:false}).limit(200)
  ]);
  if(ledgerResult.error||paymentResult.error){
    box.textContent="Could not load the full audit trail. Please refresh.";
    console.error("Audit trail:",ledgerResult.error||paymentResult.error);return;
  }
  const items=[
    ...(ledgerResult.data||[]).map(x=>({...x,source:"ledger"})),
    ...(paymentResult.data||[]).map(x=>({...x,action:x.operation,source:"account",transaction_id:x.entity_id}))
  ].sort((a,b)=>new Date(b.changed_at)-new Date(a.changed_at)).slice(0,200);
  box.replaceChildren();
  if(!items.length){box.innerHTML='<p class="history-empty">No changes recorded yet. New account credits, payments and ledger entries will appear here.</p>';return;}
  items.forEach(item=>{
    const snapshot=item.new_data||item.old_data||{};
    const previous=item.old_data||{};
    const row=document.createElement("article");row.className="audit-row";
    const mark=document.createElement("span");mark.className="audit-mark "+item.action.toLowerCase();
    mark.append(iconSvg(item.action==="DELETE"?"x":item.action==="INSERT"?"plus":"receipt-text"));
    const details=document.createElement("div");details.className="audit-copy";
    const title=document.createElement("strong");
    const verb=item.action==="INSERT"?"Created":item.action==="UPDATE"?"Updated":"Deleted";
    if(item.source==="account"){
      const isPayment=item.entity_table==="payment_records";
      const entity=isPayment?"Payment":"Account credit";
      const who=snapshot.contact_name||"Account transaction";
      const amount=snapshot.amount??snapshot.amount_total;
      title.textContent=verb+" · "+entity+" · "+who;
      const summary=isPayment
        ? "Payment "+(amount!==undefined?money(amount):"")+" · "+(snapshot.note||"Payment recorded")
        : (snapshot.description||"Credit transaction")+" · "+(amount!==undefined?money(amount):"");
      const sub=document.createElement("p");sub.textContent=summary;
      const time=document.createElement("time");time.dateTime=item.changed_at;time.textContent=new Date(item.changed_at).toLocaleString();
      const actor=document.createElement("small");actor.textContent=item.actor_id?"Recorded by account user":"System-recorded action";
      details.append(title,sub,actor);row.append(mark,details,time);
    }else{
      title.textContent=verb+" · "+(snapshot.description||"Ledger entry");
      const sub=document.createElement("p");const changeNote=item.action==="UPDATE"&&previous.amount!==undefined&&snapshot.amount!==undefined&&Number(previous.amount)!==Number(snapshot.amount)?" · "+money(previous.amount)+" → "+money(snapshot.amount):"";
      sub.textContent=(snapshot.type||"entry")+" · "+(snapshot.category||"Uncategorised")+" · "+(snapshot.amount!==undefined?money(snapshot.amount):"")+changeNote;
      const time=document.createElement("time");time.dateTime=item.changed_at;time.textContent=new Date(item.changed_at).toLocaleString();
      details.append(title,sub);row.append(mark,details,time);
    }
    box.append(row);
  });
  hydrateIcons(box);
}

function render() {
  const key = currentMonthKey();
  const list = transactions.filter((entry) => monthKey(entry.date) === key)
    .sort((first, second) => String(second.date).localeCompare(String(first.date)) || Number(second.id) - Number(first.id));
  const period = totals(list);
  const net = period.sales - period.expenses;
  const todayEntries = transactions.filter((entry) => entry.date === today);
  const todayTotal = totals(todayEntries);
  const todayNet = todayTotal.sales - todayTotal.expenses;
  const margin = period.sales ? net / period.sales * 100 : null;
  const dates = new Date(today + "T12:00:00");

  byId("month-label").textContent = monthName(currentMonth);
  byId("book-period").textContent = monthName(currentMonth);
  if (byId("report-start") && !byId("report-start").dataset.custom) { byId("report-start").value = key + "-01"; byId("report-end").value = key === today.slice(0,7) ? today : new Date(currentMonth.getFullYear(), currentMonth.getMonth()+1, 0).toISOString().slice(0,10); }
  byId("period-description").textContent = "A clear view of the money recorded in " + monthName(currentMonth) + ".";
  byId("record-count").textContent = list.length + " " + (list.length === 1 ? "entry" : "entries") + " recorded";
  byId("total-sales").textContent = money(period.sales);
  byId("total-expenses").textContent = money(period.expenses);
  byId("net-profit").textContent = money(net);
  byId("net-profit-note").textContent = net < 0 ? "Expenses exceed recorded sales" : "Revenue less expenses";
  byId("profit-margin").textContent = margin === null ? "—" : Math.round(margin) + "%";
  byId("margin-note").textContent = margin === null ? "Available when sales are recorded" : "Net result as a share of sales";
  byId("summary-sales").textContent = money(todayTotal.sales);
  byId("summary-expenses").textContent = money(todayTotal.expenses);
  byId("summary-profit").textContent = money(todayNet);
  byId("today-date").textContent = dates.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
  byId("daily-status").textContent = todayEntries.length ? todayEntries.length + " " + (todayEntries.length === 1 ? "entry" : "entries") + " recorded today" : "No activity recorded today";
  byId("snapshot-sales").textContent = money(period.sales);
  byId("snapshot-expenses").textContent = money(period.expenses);
  byId("snapshot-profit").textContent = money(net);

  if (!list.length) {
    byId("insight-title").textContent = "Start with the first entry.";
    byId("insight-copy").textContent = "Record an expense or post sales to turn this period into a useful financial picture.";
  } else if (net < 0) {
    byId("insight-title").textContent = "Review this period’s outflows.";
    byId("insight-copy").textContent = "Recorded expenses are higher than sales so far. Category detail below shows where the costs sit.";
  } else {
    byId("insight-title").textContent = "The books are up to date.";
    byId("insight-copy").textContent = "Keep adding entries as they happen for an accurate period result.";
  }

  updateDailyCashFigures();
  renderCategories(list, period.expenses);
  renderTable(list);
  renderHistory(list);
  renderReport();
  drawChart();
  hydrateIcons();
}

function openEntryModal(type, id) {
  editingId = id || null;
  const entry = id ? transactions.find((item) => String(item.id) === String(id)) : null;
  byId("modal-backdrop").hidden = false;
  byId("modal-title").textContent = type === "edit" ? "Edit ledger entry" : type === "sale" ? "Post sales" : "Add expense";
  byId("save-entry").textContent = type === "edit" ? "Update entry" : type === "sale" ? "Save sales" : "Save expense";
  document.querySelector('[name="description"]').value = entry ? entry.description : (type === "sale" ? "Sales total" : "");
  document.querySelector('[name="type"]').value = entry ? entry.type : type;
  document.querySelector('[name="amount"]').value = entry ? entry.amount : "";
  document.querySelector('[name="date"]').value = entry ? entry.date : today;
  document.querySelector('[name="category"]').value = entry ? entry.category : (type === "sale" ? "Sales" : "Supplies");
  document.querySelector('[name="description"]').focus();
}

function currentDayExpenses() {
  return totals(transactions.filter((entry) => entry.date === today)).expenses;
}

function openClosingModal() {
  // The old closing-day modal was removed from the page. Reuse the current
  // ledger-entry form for sales instead of targeting elements that no longer exist.
  openEntryModal("sale");
}

async function removeEntry(id) {
  if (!confirm("Delete this entry? This cannot be undone.")) return;
  const previousTransactions = transactions.map((entry) => ({ ...entry }));
  transactions = transactions.filter((entry) => String(entry.id) !== String(id));
  try {
    save();
    await deleteSupabase(id);
    render();
  } catch (error) {
    transactions = previousTransactions;
    try { save(); } catch (restoreError) { console.error("Could not restore the deleted local entry:", restoreError); }
    console.error("Ledgerly could not safely queue this deletion:", error);
    alert(error.message || "The entry could not be deleted safely. Please try again.");
    render();
  }
}

function parseCsv(text) {
  const rows = [];
  let field = "";
  let row = [];
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  row.push(field);
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

byId("add-transaction").addEventListener("click", () => openEntryModal("expense"));
byId("ledger-add-entry").addEventListener("click", () => openEntryModal("expense"));
byId("empty-add-entry").addEventListener("click", () => openEntryModal("expense"));
byId("record-sale").addEventListener("click", openClosingModal);
byId("record-sales").addEventListener("click", openClosingModal);
byId("insight-action").addEventListener("click", () => openEntryModal("expense"));

byId("transaction-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  const entry = {
    id: editingId || Date.now(),
    user_id: currentUser ? currentUser.id : undefined,
    description: String(data.get("description") || "").trim(),
    type: data.get("type"),
    amount: Number(data.get("amount")),
    date: data.get("date"),
    category: data.get("category")
  };
  if (!entry.description || !Number.isFinite(entry.amount) || entry.amount <= 0 || !entry.date) return;

  const previousTransactions = transactions.map((item) => ({ ...item }));
  const index = transactions.findIndex((item) => String(item.id) === String(editingId));
  if (index >= 0) transactions[index] = entry;
  else transactions.push(entry);

  try {
    save();
    await upsertSupabase(entry);
    event.target.reset();
    editingId = null;
    byId("modal-backdrop").hidden = true;
    render();
  } catch (error) {
    transactions = previousTransactions;
    try { save(); } catch (restoreError) { console.error("Could not restore the previous local ledger:", restoreError); }
    console.error("Ledgerly could not safely save this transaction:", error);
    alert(error.message || "This transaction could not be saved safely. Please try again.");
    render();
  }
});

// Sales entry now uses the shared transaction form above.

byId("report-start").value = currentMonthKey() + "-01";
byId("report-end").value = today;
byId("run-report").addEventListener("click", renderReport);
byId("report-start").addEventListener("change", () => { byId("report-start").dataset.custom = "true"; renderReport(); });
byId("report-end").addEventListener("change", () => { byId("report-start").dataset.custom = "true"; renderReport(); });
byId("print-report").addEventListener("click", () => { document.body.classList.add("printing-report"); window.print(); });
window.addEventListener("afterprint", () => document.body.classList.remove("printing-report"));
byId("export-report").addEventListener("click", () => {
  const list = dateRangeTransactions();
  const rows = [["Date","Description","Type","Category","Amount"], ...list.map(e=>[e.date,e.description,e.type,e.category,e.amount])];
  const csv = rows.map(row=>row.map(value=>'"' + String(value ?? "").replaceAll('"','""') + '"' ).join(",")).join("\n");
  const link=document.createElement("a"); link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"})); link.download="ledgerly-report-"+(byId("report-start").value||"start")+"-to-"+(byId("report-end").value||"end")+".csv"; link.click(); URL.revokeObjectURL(link.href);
});
byId("refresh-audit").addEventListener("click", loadAuditTrail);
byId("prev-month").addEventListener("click", () => {
  currentMonth.setMonth(currentMonth.getMonth() - 1);
  render();
});
byId("next-month").addEventListener("click", () => {
  currentMonth.setMonth(currentMonth.getMonth() + 1);
  render();
});
byId("currency-select").value = currency;
byId("currency-select").addEventListener("change", (event) => {
  currency = event.target.value;
  localStorage.setItem("ledgerly-currency", currency);
  render();
});

byId("export-data").addEventListener("click", () => {
  const rows = [["Description", "Date", "Type", "Category", "Amount"]].concat(
    transactions.map((entry) => [entry.description, entry.date, entry.type, entry.category, entry.amount])
  );
  const csv = rows.map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "ledgerly-backup-" + today + ".csv";
  link.click();
  URL.revokeObjectURL(link.href);
});
byId("import-data").addEventListener("click", () => byId("import-file").click());
byId("import-file").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const rows = parseCsv(String(reader.result)).slice(1);
      const imported = rows.filter((row) => row.length >= 5).map((row, index) => ({
        id: Date.now() + index,
        user_id: currentUser ? currentUser.id : undefined,
        description: String(row[0] || "").trim(),
        date: row[1],
        type: row[2] === "sale" ? "sale" : "expense",
        category: String(row[3] || "").trim(),
        amount: Number(row[4])
      })).filter((entry) => entry.description && /^\\d{4}-\\d{2}-\\d{2}$/.test(entry.date) && Number.isFinite(entry.amount) && entry.amount >= 0);
      if (!imported.length) {
        alert("No valid entries were found in this backup.");
        return;
      }
      const signature = (entry) => [entry.description, entry.date, entry.type, entry.category, Number(entry.amount)].join("\\u001f");
      const existing = new Set(transactions.map(signature));
      const additions = imported.filter((entry) => {
        const key = signature(entry);
        if (existing.has(key)) return false;
        existing.add(key);
        return true;
      });
      if (!additions.length) {
        alert("All entries in this backup are already in this workspace.");
        return;
      }
      if (!confirm("Import " + additions.length + " new entries? Existing records will be kept. Imported entries will sync to your account when connected.")) return;
      const previous = transactions;
      transactions = [...transactions, ...additions];
      try {
        for (const entry of additions) {
          if (currentUser && supabaseClient) await persistChangeForSync("upsert", entry);
        }
        save();
        render();
        if (navigator.onLine) await flushPendingChanges();
        alert("Imported " + additions.length + " entries. Check the sync indicator for cloud status.");
      } catch (error) {
        for (const entry of additions) {
          if (currentUser) await removePendingChange({ key: pendingKey(currentUser.id, entry.id), userId: currentUser.id });
        }
        transactions = previous;
        save();
        render();
        alert(error.message || "The import could not be saved. Your previous records were restored.");
      }
    } catch (error) {
      console.error("Ledgerly could not read this backup:", error);
      alert("This backup could not be read. Please check the CSV file and try again.");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
});

byId("close-modal").addEventListener("click", () => { byId("modal-backdrop").hidden = true; });
document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) backdrop.hidden = true;
  });
});

function setTheme(theme) {
  const dark = theme === "dark";
  document.body.classList.toggle("dark-mode", dark);
  localStorage.setItem("ledgerly-theme", theme);
  byId("theme-copy").textContent = dark ? "Light appearance" : "Dark appearance";
  if (!appShell.hidden) drawChart();
}
byId("theme-toggle").addEventListener("click", () => {
  setTheme(document.body.classList.contains("dark-mode") ? "light" : "dark");
});
setTheme(localStorage.getItem("ledgerly-theme") || "light");

function setSidebarOpen(open) {
  const sidebar = byId("sidebar");
  const backdrop = byId("sidebar-backdrop");
  sidebar.classList.toggle("open", open);
  backdrop.hidden = !open;
  byId("menu-toggle").setAttribute("aria-expanded", String(open));
  byId("menu-toggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  document.body.classList.toggle("sidebar-open", open);
}

byId("menu-toggle").addEventListener("click", () => {
  setSidebarOpen(!byId("sidebar").classList.contains("open"));
});
byId("sidebar-close").addEventListener("click", () => setSidebarOpen(false));
byId("sidebar-backdrop").addEventListener("click", () => setSidebarOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && byId("sidebar").classList.contains("open")) setSidebarOpen(false);
});
function isMobileNavigation() {
  return window.matchMedia("(max-width: 760px), (pointer: coarse) and (hover: none)").matches;
}

function activateMobileView(view) {
  const validViews = ["home", "records", "reports", "audit", "more", "accounts"];
  if (!validViews.includes(view)) return;
  const sections = document.querySelectorAll("[data-mobile-view]");
  sections.forEach((section) => {
    const active = section.dataset.mobileView === view;
    section.classList.toggle("is-active", active);
    section.hidden = !active;
  });
  document.querySelectorAll("[data-mobile-nav]").forEach((button) => {
    const active = button.dataset.mobileNav === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const titles = {home:"Financial overview",records:"Records",reports:"Reports",audit:"Audit trail",more:"More",accounts:"Accounts"};
  const crumb = document.querySelector(".crumbs strong");
  if (crumb) crumb.textContent = titles[view];
  // Reset immediately. Avoid smooth-scroll animation delaying the next tap.
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  if (view === "reports") renderReport();
  if (view === "audit" && currentUser) loadAuditTrail();
  if (view === "accounts" && currentUser) loadContactsLedger();
}
document.querySelectorAll("[data-mobile-nav]").forEach((button) => {
  button.addEventListener("click", () => activateMobileView(button.dataset.mobileNav));
});
document.querySelectorAll("[data-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    const destination = button.dataset.scroll;
    if (isMobileNavigation()) {
      const view = destination === "overview" ? "home" : destination === "ledger" ? "records" : destination === "accounts" ? "accounts" : destination === "reports" ? "reports" : destination === "audit" ? "audit" : "more";
      activateMobileView(view);
      if (destination === "audit" && currentUser) loadAuditTrail();
      setSidebarOpen(false);
    } else {
      const view = destination === "overview" ? "home"
        : destination === "ledger" ? "records"
        : destination === "accounts" ? "accounts"
        : destination === "reports" ? "reports"
        : destination === "audit" ? "audit"
        : "more";
      document.querySelectorAll("[data-mobile-view]").forEach((section) => {
        const active = section.dataset.mobileView === view;
        section.classList.toggle("is-active", active);
        section.hidden = !active;
      });
      document.querySelectorAll("[data-scroll]").forEach((item) => {
        const active = item === button;
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      const titles = {home:"Financial overview",records:"Ledger",accounts:"Accounts",reports:"Reports",audit:"Audit trail",more:"Reminders"};
      const crumb = document.querySelector(".crumbs strong");
      if (crumb) crumb.textContent = titles[view];
      document.querySelector(".content")?.scrollTo({top:0,behavior:"auto"});
      setSidebarOpen(false);
      if (destination === "audit") loadAuditTrail();
      if (destination === "reports") renderReport();
      if (destination === "accounts") loadContactsLedger();
    }
  });
});
window.addEventListener("resize", () => {
  if (!isMobileNavigation()) {
    document.querySelectorAll("[data-mobile-view]").forEach((section) => { section.hidden = false; });
  } else {
    const active = document.querySelector("[data-mobile-view].is-active");
    document.querySelectorAll("[data-mobile-view]").forEach((section) => {
      section.hidden = section !== active;
    });
  }
  if (!appShell.hidden) drawChart();
});

document.querySelectorAll("[data-auth-view]").forEach((button) => {
  button.addEventListener("click", () => showAuthView(button.dataset.authView));
});
byId("forgot-password").addEventListener("click", () => {
  byId("reset-email").value = byId("sign-in-email").value.trim();
  showAuthView("forgot-password");
});
byId("sign-in-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = byId("sign-in-form").querySelector('button[type="submit"]');
  const originalLabel = submitButton ? submitButton.textContent : "";
  if (!supabaseClient) {
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Signing in…";
  }
  setAuthMessage("Checking your account…", "success");
  authAttemptInProgress = true;
  try {
    // Supabase's INITIAL_SESSION event owns startup state. Do not block a
    // fresh sign-in on a separate getSession() initialisation request.
    const result = await supabaseClient.auth.signInWithPassword({
      email: byId("sign-in-email").value.trim(),
      password: byId("sign-in-password").value
    });
    if (result.error) {
      setAuthMessage(readableAuthError(result.error, "Unable to sign in."), "error");
      return;
    }
    if (result.data && result.data.session && result.data.user) {
      // SIGNED_IN normally opens the dashboard. This is a safe fallback if the
      // auth event was not delivered before the password request resolved.
      if (!currentUser || currentUser.id !== result.data.user.id || appShell.hidden) {
        showDashboard(result.data.user);
      }
      return;
    }
    setAuthMessage("Supabase did not return an active session. Please try again.", "error");
  } catch (error) {
    setAuthMessage(readableAuthError(error, "We couldn't reach the sign-in service. Check your connection and try again."), "error");
  } finally {
    authAttemptInProgress = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = originalLabel || "Sign in";
    }
  }
});
byId("sign-up-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  const email = byId("sign-up-email").value.trim();
  const result = await supabaseClient.auth.signUp({
    email: email,
    password: byId("sign-up-password").value,
    options: { emailRedirectTo: PRODUCTION_REDIRECT_URL }
  });
  if (result.error) {
    setAuthMessage(readableAuthError(result.error, "Unable to create your account."), "error");
  } else if (!result.data.session) {
    showAuthView("sign-in");
    byId("sign-in-email").value = email;
    setAuthMessage("Account created. Check your email for the confirmation link before signing in.", "success");
  }
});
byId("forgot-password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  const result = await supabaseClient.auth.resetPasswordForEmail(byId("reset-email").value.trim(), { redirectTo: PRODUCTION_REDIRECT_URL });
  if (result.error) setAuthMessage(readableAuthError(result.error, "We could not send the reset link."), "error");
  else setAuthMessage("If an account exists for that email, a password-reset link is on its way. Check your inbox and spam folder.", "success");
});
byId("recovery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = byId("new-password").value;
  if (password !== byId("confirm-password").value) {
    setAuthMessage("The passwords do not match.", "error");
    return;
  }
  if (!supabaseClient || !recoveryActive) {
    setAuthMessage("Your reset session has expired. Request a new reset link.", "error");
    return;
  }
  const result = await supabaseClient.auth.updateUser({ password: password });
  if (result.error) {
    setAuthMessage(readableAuthError(result.error, "We could not update your password."), "error");
    return;
  }
  recoveryActive = false;
  showAuthView("sign-in");
  setAuthMessage("Your password has been updated. Sign in with your new password.", "success");
  byId("sign-in-email").value = currentUser ? currentUser.email : "";
});
byId("resend-confirmation").addEventListener("click", async () => {
  if (!supabaseClient) {
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  const email = byId("sign-in-email").value.trim();
  if (!email) {
    setAuthMessage("Enter your email address first, then resend the confirmation.", "error");
    return;
  }
  const result = await supabaseClient.auth.resend({
    type: "signup",
    email: email,
    options: { emailRedirectTo: PRODUCTION_REDIRECT_URL }
  });
  if (result.error) setAuthMessage(readableAuthError(result.error, "We could not resend the confirmation email."), "error");
  else setAuthMessage("A new confirmation email has been sent. Check your inbox and spam folder.", "success");
});
byId("sign-out").addEventListener("click", async () => {
  if (supabaseClient) await supabaseClient.auth.signOut();
  currentUser = null;
  transactions = [];
  showAuthView("sign-in");
});

function initialiseAuth() {
  // Supabase emits INITIAL_SESSION after loading its persisted session. Use
  // that event as the single source of truth for the initial screen.
  authShell.hidden = false;
  appShell.hidden = true;
  if (!supabaseClient) {
    showAuthView("sign-in");
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }

  supabaseClient.auth.onAuthStateChange((event, session) => {
    authEventVersion += 1;
    const eventVersion = authEventVersion;

    if (event === "INITIAL_SESSION") {
      // A user may submit the form before startup restoration finishes.
      // In that case, let the sign-in result and SIGNED_IN event decide.
      if (authAttemptInProgress) return;
      if (window.location.hash.includes("type=recovery")) handleRecovery(session);
      else if (session && session.user) showDashboard(session.user);
      else showAuthView("sign-in");
      return;
    }

    if (event === "PASSWORD_RECOVERY") {
      handleRecovery(session);
      return;
    }

    if (
      (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") &&
      !recoveryActive &&
      session &&
      session.user
    ) {
      showDashboard(session.user);
      return;
    }

    if (event === "SIGNED_OUT") {
      // Ignore a sign-out notification while a password sign-in is in flight.
      // Otherwise verify the current session outside the auth callback before
      // hiding the dashboard. This prevents an older SIGNED_OUT event from
      // overriding a newer successful sign-in.
      if (authAttemptInProgress) return;
      window.setTimeout(async () => {
        if (eventVersion !== authEventVersion || authAttemptInProgress) return;
        try {
          const result = await supabaseClient.auth.getSession();
          if (eventVersion !== authEventVersion || authAttemptInProgress) return;
          if (result.data && result.data.session && result.data.session.user) {
            showDashboard(result.data.session.user);
            return;
          }
        } catch (error) {
          console.warn("Could not verify the session after sign-out:", error);
        }
        if (eventVersion !== authEventVersion || authAttemptInProgress) return;
        currentUser = null;
        transactions = [];
        recoveryActive = false;
        showAuthView("sign-in");
      }, 0);
    }
  });
}

initialiseAuth();

function resumeLedgerlySync() {
  if (!currentUser || !navigator.onLine || appShell.hidden) return;
  // A tab may be closed while offline and reopened after connectivity returns.
  // Retry on every foreground/resume path, not only the one-time online event.
  syncFromSupabase();
}
window.addEventListener("online", resumeLedgerlySync);
window.addEventListener("pageshow", resumeLedgerlySync);
window.addEventListener("focus", resumeLedgerlySync);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") resumeLedgerlySync();
});
window.addEventListener("offline", () => {
  if (currentUser) setSyncStatus("offline");
});


// Progressive Web App installation and lightweight shell caching.
let deferredInstallPrompt = null;
const installButton = byId("install-app");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (installButton) installButton.hidden = false;
});
if (installButton) {
  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.hidden = true;
  });
}
window.addEventListener("appinstalled", () => {
  if (installButton) installButton.hidden = true;
});
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.warn("Ledgerly service worker registration failed:", error);
    });
  });
}


const LEDGERLY_VAPID_PUBLIC_KEY="BP14KrzmJ49eZ9AMIx2ExiXPofZEaMW7ul9tyI9StFmOoQEx7PrI_Z2RIKW0TIf-GIcABaEM6HTcInphViMDco4";
function base64UrlToBytes(value){const pad="=".repeat((4-value.length%4)%4);const raw=atob((value+pad).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
function updatePushStatus(text){const el=byId("push-status");if(el)el.textContent=text;}
async function enableLedgerlyPush(){
 if(!("serviceWorker" in navigator)||!("PushManager" in window)){updatePushStatus("This browser does not support device notifications.");return;}
 if(!supabaseClient||!currentUser){updatePushStatus("Sign in to enable device notifications.");return;}
 if(!window.isSecureContext){updatePushStatus("Device notifications require HTTPS or localhost.");return;}
 const permission=await Notification.requestPermission();
 if(permission!=="granted"){updatePushStatus("Notifications are blocked in browser settings.");return;}
 try{
  const registration=await navigator.serviceWorker.ready;
  let subscription=await registration.pushManager.getSubscription();
  if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:base64UrlToBytes(LEDGERLY_VAPID_PUBLIC_KEY)});
  const json=subscription.toJSON();
  const {error}=await supabaseClient.from("push_subscriptions").upsert({user_id:currentUser.id,endpoint:json.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth,device_label:navigator.userAgent.slice(0,120),last_seen_at:new Date().toISOString()},{onConflict:"user_id,endpoint"});
  if(error)throw error;
  updatePushStatus("Device notifications are enabled on this device.");
  byId("enable-push").textContent="Disable on this device";
  byId("enable-push").dataset.enabled="true";
 }catch(error){console.error("Push setup failed:",error);updatePushStatus(error.message||"Could not enable device notifications.");}
}
async function disableLedgerlyPush(){
 try{
  const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();
  if(subscription)await subscription.unsubscribe();
  if(supabaseClient&&currentUser)await supabaseClient.from("push_subscriptions").delete().eq("user_id",currentUser.id).eq("endpoint",subscription?.endpoint||"");
  updatePushStatus("Device notifications are disabled on this device.");
  byId("enable-push").textContent="Enable device alerts";byId("enable-push").dataset.enabled="false";
 }catch(error){updatePushStatus("Could not disable notifications: "+error.message);}
}
byId("enable-push").addEventListener("click",()=>byId("enable-push").dataset.enabled==="true"?disableLedgerlyPush():enableLedgerlyPush());
async function refreshLedgerlyPushStatus(){
 if(!("serviceWorker" in navigator)||!currentUser)return;
 try{const registration=await navigator.serviceWorker.ready,sub=await registration.pushManager.getSubscription();if(sub){updatePushStatus("Device notifications are enabled on this device.");byId("enable-push").textContent="Disable on this device";byId("enable-push").dataset.enabled="true";}}
 catch(error){console.warn("Could not inspect push subscription",error);}
}

let reminderPrefs={daily_enabled:true,daily_time:"19:00",timezone:"Africa/Kampala",remind_sales:false,remind_expenses:false,remind_closing:false,payment_enabled:false};
let reminderNotifications=[],paymentObligations=[];
let reminderAudioContext=null;
const soundPreferenceKey="ledgerly-reminder-sound";
function playSignatureChime(){
 if(localStorage.getItem(soundPreferenceKey)==="false")return;
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;reminderAudioContext=reminderAudioContext||new AC();if(reminderAudioContext.state==="suspended")reminderAudioContext.resume();const start=reminderAudioContext.currentTime+.02;
 [[659.25,0],[783.99,.24]].forEach(([hz,offset])=>{const osc=reminderAudioContext.createOscillator(),gain=reminderAudioContext.createGain();osc.type="sine";osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,start+offset);gain.gain.exponentialRampToValueAtTime(.07,start+offset+.035);gain.gain.exponentialRampToValueAtTime(.0001,start+offset+.62);osc.connect(gain);gain.connect(reminderAudioContext.destination);osc.start(start+offset);osc.stop(start+offset+.66);});
 }catch(error){console.warn("Ledgerly chime could not play:",error);}
}
function openNotificationCentre(){byId("notification-centre-backdrop").hidden=false;document.body.classList.add("modal-open");renderReminderCentre();}
function closeNotificationCentre(){byId("notification-centre-backdrop").hidden=true;document.body.classList.remove("modal-open");}

const safeReminderText=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function reminderToday(){return new Intl.DateTimeFormat("en-CA",{timeZone:reminderPrefs.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
async function initialiseReminders(){
 if(!supabaseClient||!currentUser)return;
 const [p,o,n]=await Promise.all([
  supabaseClient.from("reminder_preferences").select("*").eq("user_id",currentUser.id).maybeSingle(),
  supabaseClient.from("payment_obligations").select("*").eq("user_id",currentUser.id).order("due_date"),
  supabaseClient.from("notifications").select("*").eq("user_id",currentUser.id).is("dismissed_at",null).order("created_at",{ascending:false}).limit(30)
 ]);
 if(p.data)reminderPrefs={...reminderPrefs,...p.data};
 else await supabaseClient.from("reminder_preferences").upsert({user_id:currentUser.id,...reminderPrefs});
 paymentObligations=o.data||[];reminderNotifications=(n.data||[]).filter(x=>!String(x.notification_type||"").startsWith("payment_"));await refreshLedgerlyPushStatus();
 byId("daily-reminders-enabled").checked=reminderPrefs.daily_enabled;
 const paymentRemindersToggle=byId("payment-reminders-enabled");
 if(paymentRemindersToggle)paymentRemindersToggle.checked=reminderPrefs.payment_enabled;
 byId("daily-reminder-time").value=String(reminderPrefs.daily_time||"19:00").slice(0,5);
 await generateDueReminders();renderReminderCentre();
}
async function addInAppNotification(type,title,body,key,obligationId=null){
 const {data,error}=await supabaseClient.from("notifications").upsert({user_id:currentUser.id,notification_type:type,title,body,dedupe_key:key,scheduled_for:reminderToday(),obligation_id:obligationId},{onConflict:"dedupe_key",ignoreDuplicates:true}).select().maybeSingle();
 if(error){console.error(error.message);return;}
 if(data&&!reminderNotifications.some(x=>x.id===data.id)){reminderNotifications.unshift(data);if(type==="daily_bookkeeping")playSignatureChime();}
}

async function generateDueReminders(){
 if(!currentUser||!reminderPrefs.daily_enabled)return;
 const now=new Intl.DateTimeFormat("en-GB",{timeZone:reminderPrefs.timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date()).split(":").map(Number);
 const [h,m]=String(reminderPrefs.daily_time||"19:00").slice(0,5).split(":").map(Number),day=reminderToday();
 if(now[0]*60+now[1]<h*60+m)return;
 const key="daily_bookkeeping:"+currentUser.id+":"+day;if(reminderNotifications.some(n=>n.dedupe_key===key))return;
 await addInAppNotification("daily_bookkeeping","Time to update your books","Record today’s sales, expenses, purchases, customer payments received and amounts still owed.","daily_bookkeeping:"+currentUser.id+":"+day);
}

function renderReminderCentre(){
 const list=reminderNotifications.filter(n=>!n.dismissed_at&&!String(n.notification_type||"").startsWith("payment_")).sort((x,y)=>String(y.created_at||"").localeCompare(String(x.created_at||""))).slice(0,20);
 const unread=list.filter(n=>!n.read_at&&!n.completed_at).length;
 byId("notification-count").textContent=unread>9?"9+":String(unread);byId("notification-bell").setAttribute("aria-label",unread+" unread reminders");byId("notification-summary").textContent=unread?unread+" unread reminder"+(unread===1?"":"s"):"You’re all caught up";
 byId("notification-list").innerHTML=list.length?list.map(n=>'<article class="notification-card '+(!n.read_at&&!n.completed_at?"unread":"")+'" data-notification-card="'+n.id+'"><div class="notification-card-top"><strong>'+safeReminderText(n.title)+'</strong><span class="obligation-meta">'+safeReminderText(n.scheduled_for)+'</span></div><p>'+safeReminderText(n.body)+'</p><div class="notification-actions">'+(!n.read_at?'<button data-notification-read="'+n.id+'">Mark read</button>':'')+'<button data-notification-snooze="'+n.id+'">Snooze 1 day</button><button data-notification-dismiss="'+n.id+'">Dismiss</button></div></article>').join(""):'<p class="history-empty">No reminders yet. Your daily bookkeeping prompt will appear here.</p>';
}

byId("save-reminder-settings").addEventListener("click",async()=>{
 reminderPrefs.daily_enabled=byId("daily-reminders-enabled").checked;reminderPrefs.daily_time=byId("daily-reminder-time").value||"19:00";reminderPrefs.timezone="Africa/Kampala";reminderPrefs.remind_sales=false;reminderPrefs.remind_expenses=false;reminderPrefs.remind_closing=false;reminderPrefs.payment_enabled=false;
 localStorage.setItem(soundPreferenceKey,byId("reminder-sound-enabled").checked?"true":"false");
 const {error}=await supabaseClient.from("reminder_preferences").upsert({user_id:currentUser.id,...reminderPrefs});if(error){alert(error.message);return;}await generateDueReminders();renderReminderCentre();alert("Daily reminder preferences saved.");
});
byId("test-reminder-sound").addEventListener("click",()=>{if(byId("reminder-sound-enabled").checked)playSignatureChime();else alert("Turn on Signature Chime first.");});
byId("reminder-sound-enabled").addEventListener("change",e=>localStorage.setItem(soundPreferenceKey,e.target.checked?"true":"false"));
byId("open-notification-centre").addEventListener("click",openNotificationCentre);byId("notification-bell").addEventListener("click",openNotificationCentre);
byId("close-notification-centre").addEventListener("click",closeNotificationCentre);
byId("notification-centre-backdrop").addEventListener("click",e=>{if(e.target===e.currentTarget)closeNotificationCentre();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!byId("notification-centre-backdrop").hidden)closeNotificationCentre();});
byId("mark-notifications-read").addEventListener("click",async()=>{const ids=reminderNotifications.filter(n=>!n.read_at&&!n.dismissed_at).map(n=>n.id);if(!ids.length)return;const stamp=new Date().toISOString();const {error}=await supabaseClient.from("notifications").update({read_at:stamp}).in("id",ids).eq("user_id",currentUser.id);if(error){alert(error.message);return;}reminderNotifications=reminderNotifications.map(n=>ids.includes(n.id)?{...n,read_at:stamp}:n);renderReminderCentre();});


let ledgerContacts=[], ledgerBusinessId=null, selectedLedgerContactId=null, ledgerPayments=[];
const ledgerEsc=safeReminderText;
function updateDailyCashFigures(){
 const businessDay=reminderToday();
 const todayPayments=ledgerPayments.filter(p=>p.paid_at===businessDay);
 const collected=todayPayments.reduce((sum,p)=>{const o=paymentObligations.find(x=>x.id===p.obligation_id);return sum+(o&&o.direction==="receivable"?Number(p.amount):0);},0);
 const supplierPaid=todayPayments.reduce((sum,p)=>{const o=paymentObligations.find(x=>x.id===p.obligation_id);return sum+(o&&o.direction==="payable"?Number(p.amount):0);},0);
 const sales=totals(transactions.filter(x=>x.date===today)).sales;
 if(byId("summary-credit-collected"))byId("summary-credit-collected").textContent=money(collected);
 if(byId("summary-cash-received"))byId("summary-cash-received").textContent=money(sales+collected);
 if(byId("summary-supplier-paid"))byId("summary-supplier-paid").textContent=money(supplierPaid);
}
function ledgerBalance(contactId){
 return paymentObligations.filter(o=>o.contact_id===contactId&&o.status!=="cancelled").reduce((sum,o)=>sum+(o.direction==="receivable"?1:-1)*(Number(o.amount_total)-Number(o.amount_paid)),0);
}
function renderContactsLedger(){
 const search=(byId("contact-search")?.value||"").trim().toLowerCase(),filter=byId("contact-filter")?.value||"active";
 const shown=ledgerContacts.filter(c=>(filter==="all"||(filter==="archived"?!!c.archived_at:!c.archived_at))&&c.name.toLowerCase().includes(search));
 byId("contacts-list").innerHTML=shown.length?shown.map(c=>'<button type="button" class="contact-list-item '+(c.id===selectedLedgerContactId?'selected':'')+'" data-contact-select="'+c.id+'"><span><strong>'+ledgerEsc(c.name)+'</strong><small>'+ledgerEsc(c.kind)+' · '+(c.archived_at?'Archived':'Active')+'</small></span><b>'+money(Math.abs(ledgerBalance(c.id)))+'</b></button>').join(""):'<p class="history-empty">No matching accounts. Add one below.</p>';
 const c=ledgerContacts.find(x=>x.id===selectedLedgerContactId);
 if(!c){byId("contacts-layout").classList.remove("account-selected");byId("contact-detail").innerHTML='<div class="account-empty"><span data-icon="users"></span><strong>Select an account</strong><p>Choose a customer or supplier to view its balance and activity.</p></div>';hydrateIcons(byId("contact-detail"));return;}
 const entries=paymentObligations.filter(o=>o.contact_id===c.id&&o.status!=="cancelled").sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 const balance=ledgerBalance(c.id),openEntries=entries.filter(o=>Number(o.amount_total)>Number(o.amount_paid));
 const entryRows=entries.length?entries.map(o=>{
  const paid=Number(o.amount_paid),due=Number(o.amount_total)-paid,payments=ledgerPayments.filter(p=>p.obligation_id===o.id);
  return '<details class="account-activity-row"><summary><span><strong>'+ledgerEsc(o.description||"Credit transaction")+'</strong><small>'+ledgerEsc(o.created_at?.slice(0,10)||o.due_date||"")+' · '+(o.direction==="receivable"?"Customer credit":"Supplier payable")+'</small></span><span class="account-activity-value"><b>'+money(due)+'</b><small>'+(due<=0?"Settled":o.status==="partially_paid"?"Part-paid":"Open")+'</small></span></summary><div class="account-activity-more"><span>Total '+money(Number(o.amount_total))+' · Paid '+money(paid)+'</span>'+(payments.length?payments.map(p=>'<small>Payment '+money(Number(p.amount))+' · '+ledgerEsc(p.paid_at)+'</small>').join(""):'<small>No payments recorded yet.</small>')+(due>0?'<button type="button" class="text-button" data-ledger-payment="'+o.id+'">Record payment against this credit</button>':'')+'</div></details>';
 }).join(""):'<p class="history-empty">No activity yet. Use Add credit to record the first transaction.</p>';
 const directions=c.kind==="supplier"?'<option value="payable">I owe supplier</option>':c.kind==="customer"?'<option value="receivable">Customer owes me</option>':'<option value="receivable">Customer owes me</option><option value="payable">I owe supplier</option>';
 const paymentOptions=openEntries.map(o=>'<option value="'+o.id+'">'+ledgerEsc(o.description||"Credit")+' · '+money(Number(o.amount_total)-Number(o.amount_paid))+' remaining</option>').join("");
 byId("contacts-layout").classList.add("account-selected");
 byId("contact-detail").innerHTML='<div class="contact-detail-heading"><div><button type="button" class="account-back-button" data-account-back>‹ All accounts</button><p class="panel-kicker">'+ledgerEsc(c.kind.toUpperCase())+'</p><h3>'+ledgerEsc(c.name)+'</h3><p class="muted">'+(c.archived_at?'Archived account':'Account overview')+'</p></div><button type="button" class="secondary-button compact-action" data-contact-archive="'+c.id+'">'+(c.archived_at?'Reactivate':'Archive')+'</button></div><div class="contact-balance"><span>Outstanding balance</span><strong>'+money(Math.abs(balance))+'</strong><small>'+(balance>0?'Customer owes you':balance<0?'You owe supplier':'Settled')+'</small></div>'+(c.archived_at?'<p class="history-empty">This account is archived. Reactivate it to record new activity.</p>':'<div class="account-actions"><button type="button" class="primary-button" data-account-action="credit">+ Add credit</button><button type="button" class="secondary-button" data-account-action="payment" '+(!openEntries.length?'disabled':'')+'>Record payment</button></div><div class="account-action-panel" id="account-action-panel" hidden></div>')+'<div class="account-activity-heading"><h4>Recent activity</h4><span>'+entries.length+'</span></div><div class="account-activity-list">'+entryRows+'</div><button type="button" class="text-button contact-delete-button" data-contact-delete="'+c.id+'">Delete empty account</button>';
}
async function loadContactsLedger(){
 if(!supabaseClient||!currentUser)return;
 const [b,c,o,p]=await Promise.all([
  supabaseClient.from("businesses").select("id").eq("owner_id",currentUser.id).maybeSingle(),
  supabaseClient.from("contacts").select("*").order("name"),
  supabaseClient.from("payment_obligations").select("*").eq("user_id",currentUser.id).order("due_date"),
  supabaseClient.from("payment_records").select("*").eq("user_id",currentUser.id).order("paid_at",{ascending:false})
 ]);
 if(b.error||c.error||o.error||p.error){console.error("Contacts & ledgers could not load:",b.error||c.error||o.error||p.error);byId("contacts-list").innerHTML='<p class="history-empty">Could not load contacts. Please refresh and try again.</p>';return;}
 ledgerBusinessId=b.data?.id||null;ledgerContacts=c.data||[];paymentObligations=o.data||[];ledgerPayments=p.data||[];
  renderContactsLedger();updateDailyCashFigures();
}
byId("contact-search").addEventListener("input",renderContactsLedger);
byId("contact-filter").addEventListener("change",renderContactsLedger);
byId("contacts-list").addEventListener("click",e=>{const b=e.target.closest("[data-contact-select]");if(!b)return;selectedLedgerContactId=b.dataset.contactSelect;renderContactsLedger();});
byId("contact-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ledgerBusinessId){alert("Your business profile could not be found.");return;}
 const d=new FormData(e.currentTarget),name=String(d.get("name")||"").trim().replace(/\s+/g," "),kind=String(d.get("kind"));
 if(!name)return;
 const normalized=name.toLocaleLowerCase();
 const existing=ledgerContacts.find(c=>c.name.trim().replace(/\s+/g," ").toLocaleLowerCase()===normalized);
 if(existing){
  let nextKind=existing.kind;
  if(existing.kind!==kind&&existing.kind!=="both")nextKind="both";
  if(nextKind!==existing.kind){
   const {data,error}=await supabaseClient.from("contacts").update({kind:nextKind}).eq("id",existing.id).eq("business_id",ledgerBusinessId).select().single();
   if(error){alert(error.message);return;}
   ledgerContacts=ledgerContacts.map(c=>c.id===existing.id?data:c);
  }
  selectedLedgerContactId=existing.id;e.currentTarget.reset();renderContactsLedger();
  alert(nextKind==="both"&&existing.kind!=="both"?"This account already existed. Its relationship has been updated to Customer & supplier.":"This account already exists. We opened the existing profile instead.");
  return;
 }
 const {data,error}=await supabaseClient.from("contacts").insert({business_id:ledgerBusinessId,name,kind}).select().single();
 if(error){alert(error.code==="23505"?"An account with this name already exists. Search for it and open the existing account.":error.message);return;}
 ledgerContacts.push(data);selectedLedgerContactId=data.id;e.currentTarget.reset();renderContactsLedger();
});
byId("contact-detail").addEventListener("submit",async e=>{
 const form=e.target;if(!form.matches("[data-account-form]"))return;e.preventDefault();
 const c=ledgerContacts.find(x=>x.id===selectedLedgerContactId);if(!c)return;
 const d=new FormData(form),kind=form.dataset.accountForm;
 if(kind==="credit"){
  const direction=String(d.get("direction")),amount=Number(d.get("amount_total"));
  if(!Number.isFinite(amount)||amount<=0)return;
  const row={user_id:currentUser.id,contact_id:c.id,direction,contact_name:c.name,description:String(d.get("description")||"").trim()||"Credit transaction",amount_total:amount,due_date:d.get("due_date")||reminderToday()};
  const {data,error}=await supabaseClient.from("payment_obligations").insert(row).select().single();
  if(error){alert(error.message);return;}paymentObligations.push(data);
 }else{
  const item=paymentObligations.find(x=>x.id===d.get("obligation_id")&&x.contact_id===c.id);
  const amount=Number(d.get("amount"));
  if(!item||!Number.isFinite(amount)||amount<=0){alert("Enter a valid payment amount.");return;}
  const outstanding=Number(item.amount_total)-Number(item.amount_paid);
  if(amount>outstanding){alert("The payment cannot exceed the remaining balance.");return;}
  const {error}=await supabaseClient.from("payment_records").insert({user_id:currentUser.id,obligation_id:item.id,amount,paid_at:reminderToday()});
  if(error){alert(error.message);return;}
 }
 await loadContactsLedger();render();
});
byId("contact-detail").addEventListener("click",async e=>{
 const action=e.target.closest("[data-account-action]"),pay=e.target.closest("[data-ledger-payment]"),archive=e.target.closest("[data-contact-archive]"),del=e.target.closest("[data-contact-delete]");
 if(e.target.closest("[data-account-back]")){selectedLedgerContactId=null;byId("contacts-layout").classList.remove("account-selected");renderContactsLedger();return;}
 if(action||pay){
  const c=ledgerContacts.find(x=>x.id===selectedLedgerContactId);if(!c)return;
  const type=pay?"payment":action.dataset.accountAction,panel=byId("account-action-panel");
  const open=paymentObligations.filter(o=>o.contact_id===c.id&&o.status!=="cancelled"&&Number(o.amount_total)>Number(o.amount_paid));
  if(type==="credit"){
   const directions=c.kind==="supplier"?'<option value="payable">I owe supplier</option>':c.kind==="customer"?'<option value="receivable">Customer owes me</option>':'<option value="receivable">Customer owes me</option><option value="payable">I owe supplier</option>';
   panel.innerHTML='<form data-account-form="credit" class="account-inline-form"><div class="account-inline-heading"><strong>Add credit</strong><button type="button" class="text-button" data-account-close>Cancel</button></div>'+ (c.kind==="both"?'<label>Type<select name="direction">'+directions+'</select></label>':'<input type="hidden" name="direction" value="'+(c.kind==="supplier"?"payable":"receivable")+'">')+'<label>Description<input name="description" maxlength="160" placeholder="What was supplied or sold?"></label><div class="form-row"><label>Amount<input name="amount_total" type="number" min="0.01" step="0.01" required placeholder="0"></label><label>Due date<input name="due_date" type="date"></label></div><button class="primary-button full" type="submit">Save credit</button></form>';
  }else{
   const selected=pay?.dataset.ledgerPayment||open[0]?.id||"";
   panel.innerHTML='<form data-account-form="payment" class="account-inline-form"><div class="account-inline-heading"><strong>Record payment</strong><button type="button" class="text-button" data-account-close>Cancel</button></div><label>Credit to settle<select name="obligation_id" required>'+open.map(o=>'<option value="'+o.id+'" '+(o.id===selected?'selected':'')+'>'+ledgerEsc(o.description||"Credit")+' · '+money(Number(o.amount_total)-Number(o.amount_paid))+' remaining</option>').join("")+'</select></label><label>Amount received/paid<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0"></label><button class="primary-button full" type="submit">Save payment</button></form>';
  }
  panel.hidden=false;panel.scrollIntoView({behavior:"smooth",block:"nearest"});return;
 }
 if(e.target.closest("[data-account-close]")){const panel=byId("account-action-panel");panel.hidden=true;panel.innerHTML="";return;}
 if(archive){const c=ledgerContacts.find(x=>x.id===archive.dataset.contactArchive),archived=!!c.archived_at,patch={archived_at:archived?null:new Date().toISOString()};const {error}=await supabaseClient.from("contacts").update(patch).eq("id",c.id).eq("business_id",ledgerBusinessId);if(error){alert(error.message);return;}ledgerContacts=ledgerContacts.map(x=>x.id===c.id?{...x,...patch}:x);renderContactsLedger();return;}
 if(del){const c=ledgerContacts.find(x=>x.id===del.dataset.contactDelete),hasHistory=paymentObligations.some(o=>o.contact_id===c.id);if(hasHistory){alert("This profile has financial history. Archive it instead so its records remain intact.");return;}if(!confirm("Permanently delete this empty contact profile?"))return;const {error}=await supabaseClient.from("contacts").delete().eq("id",c.id).eq("business_id",ledgerBusinessId);if(error){alert(error.message);return;}ledgerContacts=ledgerContacts.filter(x=>x.id!==c.id);selectedLedgerContactId=null;renderContactsLedger();}
});

async function dismissLedgerlyNotification(id){
 const dismissedAt=new Date().toISOString();
 const {error}=await supabaseClient.from("notifications").update({dismissed_at:dismissedAt}).eq("id",id).eq("user_id",currentUser.id);
 if(error){console.error("Could not dismiss notification:",error.message);return;}
 reminderNotifications=reminderNotifications.filter(x=>x.id!==id);
 renderReminderCentre();
}
byId("notification-list").addEventListener("click",async e=>{
 const dismiss=e.target.closest("[data-notification-dismiss]");
 if(dismiss){await dismissLedgerlyNotification(dismiss.dataset.notificationDismiss);return;}
 const t=e.target.closest("[data-notification-read],[data-notification-complete],[data-notification-snooze]");if(!t)return;
 const id=t.dataset.notificationRead||t.dataset.notificationComplete||t.dataset.notificationSnooze;
 const patch=t.dataset.notificationRead?{read_at:new Date().toISOString()}:t.dataset.notificationComplete?{completed_at:new Date().toISOString(),read_at:new Date().toISOString()}:{snoozed_until:new Date(Date.now()+86400000).toISOString()};
 const {error}=await supabaseClient.from("notifications").update(patch).eq("id",id).eq("user_id",currentUser.id);if(error){alert(error.message);return;}
 reminderNotifications=reminderNotifications.map(x=>x.id===id?{...x,...patch}:x);renderReminderCentre();
});
let notificationSwipeStartX=0;
byId("notification-list").addEventListener("touchstart",e=>{const card=e.target.closest("[data-notification-card]");if(card)notificationSwipeStartX=e.changedTouches[0].clientX;},{passive:true});
byId("notification-list").addEventListener("touchend",async e=>{const card=e.target.closest("[data-notification-card]");if(!card)return;const delta=e.changedTouches[0].clientX-notificationSwipeStartX;if(Math.abs(delta)>85)await dismissLedgerlyNotification(card.dataset.notificationCard);},{passive:true});

