const PRODUCTION_REDIRECT_URL = "https://arzan-ledgers.netlify.app/";
let storageKey = "ledgerly-transactions";
let transactions = [];
let currency = localStorage.getItem("ledgerly-currency") || "UGX";
let editingId = null;
let currentUser = null;
let recoveryActive = false;
let chartFrame = null;
let toastTimer = null;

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

function save() {
  localStorage.setItem(storageKey, JSON.stringify(transactions));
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

function showToast(message, type) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.className = "toast" + (type ? " " + type : "");
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 5000);
}

function showAuthView(view) {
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
  syncFromSupabase();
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

async function syncFromSupabase() {
  if (!supabaseClient || !currentUser) return;
  const userId = currentUser.id;
  const result = await supabaseClient.from("transactions").select("*").eq("user_id", userId).order("date", { ascending: false });
  if (result.error) {
    console.error("Could not load Supabase transactions:", result.error.message);
    showToast("Couldn’t refresh your ledger. Showing the latest saved copy.", "error");
    return;
  }
  if (!currentUser || currentUser.id !== userId) return;
  transactions = result.data || [];
  save();
  render();
}

async function upsertSupabase(entry) {
  if (!supabaseClient || !currentUser) return true;
  const result = await supabaseClient.from("transactions").upsert(entry);
  if (result.error) {
    console.error("Could not save transaction to Supabase:", result.error.message);
    showToast("Couldn’t save this entry. Check your connection and try again.", "error");
    return false;
  }
  return true;
}

async function deleteSupabase(id) {
  if (!supabaseClient || !currentUser) return true;
  const result = await supabaseClient.from("transactions").delete().eq("id", id);
  if (result.error) {
    console.error("Could not delete transaction from Supabase:", result.error.message);
    showToast("Couldn’t delete this entry. Please try again.", "error");
    return false;
  }
  return true;
}

function drawChart() {
  const canvas = byId("cashflow-chart");
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(rect.width, 1);
  const height = 246;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const days = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const list = transactions.filter((entry) => monthKey(entry.date) === currentMonthKey());
  const bucketCount = 8;
  const sales = [];
  const expenses = [];
  for (let index = 0; index < bucketCount; index += 1) {
    const start = Math.floor(index * days / bucketCount) + 1;
    const end = Math.floor((index + 1) * days / bucketCount);
    const range = list.filter((entry) => {
      const day = Number(String(entry.date).slice(8));
      return day >= start && day <= end;
    });
    sales.push(totals(range).sales);
    expenses.push(totals(range).expenses);
  }
  const ceiling = Math.max(...sales, ...expenses, 1) * 1.15;
  const computed = getComputedStyle(document.body);
  const grid = computed.getPropertyValue("--line").trim();
  const blue = computed.getPropertyValue("--blue").trim();
  const red = computed.getPropertyValue("--red").trim();
  context.clearRect(0, 0, width, height);
  context.lineWidth = 1;
  context.strokeStyle = grid;
  for (let index = 0; index < 4; index += 1) {
    const y = Math.round(index * height / 3) + .5;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  function pointsFor(values) {
    return values.map((value, index) => {
      const x = 5 + index * (width - 10) / (values.length - 1);
      const y = height - value / ceiling * (height - 8) - 4;
      return [x, y];
    });
  }
  function plot(values, color, fill) {
    const points = pointsFor(values);
    if (fill) {
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, color + "2b");
      gradient.addColorStop(1, color + "00");
      context.beginPath();
      points.forEach((point, index) => index ? context.lineTo(point[0], point[1]) : context.moveTo(point[0], point[1]));
      context.lineTo(width, height);
      context.lineTo(0, height);
      context.closePath();
      context.fillStyle = gradient;
      context.fill();
    }
    context.beginPath();
    points.forEach((point, index) => index ? context.lineTo(point[0], point[1]) : context.moveTo(point[0], point[1]));
    context.strokeStyle = color;
    context.lineWidth = 2.25;
    context.stroke();
    const last = points[points.length - 1];
    context.fillStyle = color;
    context.beginPath();
    context.arc(last[0], last[1], 3.5, 0, Math.PI * 2);
    context.fill();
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

function scheduleChart() {
  if (chartFrame) cancelAnimationFrame(chartFrame);
  chartFrame = requestAnimationFrame(() => {
    chartFrame = null;
    if (!appShell.hidden) drawChart();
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
    icon.textContent = entry.type === "sale" ? "↗" : "↘";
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

  renderCategories(list, period.expenses);
  renderTable(list);
  renderHistory(list);
  drawChart();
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
  const existing = transactions.find((entry) => entry.date === today && entry.type === "sale" && entry.description === "Closing sales");
  const expenses = currentDayExpenses();
  byId("closing-sales").value = existing ? existing.amount : "";
  byId("closing-expenses").textContent = money(expenses);
  byId("closing-profit").textContent = money((existing ? Number(existing.amount) : 0) - expenses);
  byId("close-day-backdrop").hidden = false;
  byId("closing-sales").focus();
}

async function removeEntry(id) {
  if (!confirm("Delete this entry? This cannot be undone.")) return;
  if (!await deleteSupabase(id)) return;
  transactions = transactions.filter((entry) => String(entry.id) !== String(id));
  save();
  render();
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
  if (!await upsertSupabase(entry)) return;
  const index = transactions.findIndex((item) => String(item.id) === String(editingId));
  if (index >= 0) transactions[index] = entry;
  else transactions.push(entry);
  save();
  event.target.reset();
  editingId = null;
  byId("modal-backdrop").hidden = true;
  render();
});

byId("closing-sales").addEventListener("input", (event) => {
  const sales = Number(event.target.value || 0);
  byId("closing-profit").textContent = money(sales - currentDayExpenses());
});

byId("save-closing-sales").addEventListener("click", async () => {
  const amount = Number(byId("closing-sales").value);
  if (!Number.isFinite(amount) || amount < 0) return;
  const existing = transactions.find((entry) => entry.date === today && entry.type === "sale" && entry.description === "Closing sales");
  const entry = {
    ...(existing || {
    id: Date.now(),
    user_id: currentUser ? currentUser.id : undefined,
    description: "Closing sales",
    type: "sale",
    date: today,
    category: "Sales"
    }),
    amount: amount
  };
  if (!await upsertSupabase(entry)) return;
  if (existing) Object.assign(existing, entry);
  if (!existing) transactions.push(entry);
  save();
  byId("close-day-backdrop").hidden = true;
  render();
});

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
  reader.onload = () => {
    const rows = parseCsv(String(reader.result)).slice(1);
    const imported = rows.filter((row) => row.length >= 5).map((row, index) => ({
      id: Date.now() + index,
      user_id: currentUser ? currentUser.id : undefined,
      description: row[0],
      date: row[1],
      type: row[2] === "sale" ? "sale" : "expense",
      category: row[3],
      amount: Number(row[4])
    })).filter((entry) => entry.description && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && Number.isFinite(entry.amount) && entry.amount >= 0);
    if (!imported.length) {
      alert("No valid entries were found in this backup.");
      return;
    }
    if (confirm("Restore " + imported.length + " entries? Existing local entries will be replaced.")) {
      transactions = imported;
      save();
      render();
    }
    event.target.value = "";
  };
  reader.readAsText(file);
});

byId("close-modal").addEventListener("click", () => { byId("modal-backdrop").hidden = true; });
byId("close-day-modal").addEventListener("click", () => { byId("close-day-backdrop").hidden = true; });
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

byId("menu-toggle").addEventListener("click", () => {
  const sidebar = byId("sidebar");
  const open = sidebar.classList.toggle("open");
  byId("menu-toggle").setAttribute("aria-expanded", String(open));
});
document.querySelectorAll("[data-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = byId(button.dataset.scroll);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelectorAll("[data-scroll]").forEach((item) => item.classList.toggle("active", item === button));
    byId("sidebar").classList.remove("open");
    byId("menu-toggle").setAttribute("aria-expanded", "false");
  });
});
window.addEventListener("resize", () => {
  if (!appShell.hidden) scheduleChart();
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
  if (!supabaseClient) {
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  const result = await supabaseClient.auth.signInWithPassword({
    email: byId("sign-in-email").value.trim(),
    password: byId("sign-in-password").value
  });
  if (result.error) setAuthMessage(readableAuthError(result.error, "Unable to sign in."), "error");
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

async function initialiseAuth() {
  if (!supabaseClient) {
    showAuthView("sign-in");
    setAuthMessage("Ledgerly is missing its Supabase configuration.", "error");
    return;
  }
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      handleRecovery(session);
      return;
    }
    if (event === "SIGNED_IN" && !recoveryActive && session && session.user) showDashboard(session.user);
    if (event === "SIGNED_OUT") {
      currentUser = null;
      transactions = [];
      showAuthView("sign-in");
    }
  });
  const result = await supabaseClient.auth.getSession();
  if (window.location.hash.includes("type=recovery")) handleRecovery(result.data.session);
  else if (result.data.session && result.data.session.user) showDashboard(result.data.session.user);
  else showAuthView("sign-in");
}

initialiseAuth();

