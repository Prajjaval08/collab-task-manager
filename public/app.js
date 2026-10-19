/* ============ Collab Task Manager SPA ============ */
"use strict";

const API_BASE = window.location.origin + "/api/v1";

const STATUS_ORDER = ["TODO", "IN_PROGRESS", "DONE"];
const STATUS_LABEL = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" };
const PRIORITY_ORDER = ["LOW", "MEDIUM", "HIGH"];

const state = {
  token: null,
  user: null,
  projects: [],
  activeProjectId: null,
  tasks: [],
  priorityFilter: "ALL",
};

const $ = (sel) => document.querySelector(sel);

/* Escape user content before injecting into HTML. */
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg, kind = "error") {
  const el = $("#toast");
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => { el.hidden = true; }, 300);
  }, 3400);
}

/* ---------- api helper ---------- */
async function api(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && state.token) headers["Authorization"] = `Bearer ${state.token}`;

  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    logout(false);
    throw new Error("Session expired — please log in again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    throw new Error((data && data.message) || `Request failed (${res.status})`);
  }
  return data;
}

/* ---------- auth ---------- */
function showAuth() {
  $("#auth-view").hidden = false;
  $("#dash-view").hidden = true;
}

function showDash() {
  $("#auth-view").hidden = true;
  $("#dash-view").hidden = false;
}

function setAuthMode(mode) {
  const isLogin = mode === "login";
  $("#tab-login").classList.toggle("active", isLogin);
  $("#tab-register").classList.toggle("active", !isLogin);
  $("#login-form").hidden = !isLogin;
  $("#register-form").hidden = isLogin;
  $("#auth-error").hidden = true;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  try {
    localStorage.setItem("ctm_token", token);
    localStorage.setItem("ctm_user", JSON.stringify(user));
  } catch {
    /* storage unavailable — session lasts for this tab only */
  }
}

function logout(showMsg = true) {
  state.token = null;
  state.user = null;
  state.projects = [];
  state.activeProjectId = null;
  state.tasks = [];
  try {
    localStorage.removeItem("ctm_token");
    localStorage.removeItem("ctm_user");
  } catch {
    /* ignore */
  }
  setAuthMode("login");
  showAuth();
  if (showMsg) toast("Logged out. See you soon.", "success");
}

async function handleLogin(e) {
  e.preventDefault();
  const form = e.target;
  const email = form.email.value.trim();
  const password = form.password.value;
  const errEl = $("#auth-error");
  errEl.hidden = true;
  try {
    const data = await api("/auth/login", { method: "POST", body: { email, password }, auth: false });
    saveSession(data.data.token, data.data.user);
    form.reset();
    await enterDashboard();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const form = e.target;
  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;
  const errEl = $("#auth-error");
  errEl.hidden = true;
  try {
    await api("/auth/register", {
      method: "POST",
      body: { email, password, ...(name ? { name } : {}) },
      auth: false,
    });
    /* Auto-login right after registering. */
    const data = await api("/auth/login", { method: "POST", body: { email, password }, auth: false });
    saveSession(data.data.token, data.data.user);
    form.reset();
    await enterDashboard();
    toast("Account created — welcome aboard!", "success");
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
}

/* ---------- dashboard ---------- */
async function enterDashboard() {
  showDash();
  const chip = $("#user-chip");
  chip.textContent = state.user.email;
  chip.title = state.user.email;
  await loadProjects();
}

async function loadProjects() {
  try {
    const data = await api("/projects/");
    state.projects = data.data || [];
  } catch (err) {
    toast(err.message);
    state.projects = [];
  }
  renderProjects();
  if (state.projects.length > 0 && !state.projects.some((p) => p.id === state.activeProjectId)) {
    selectProject(state.projects[0].id);
  } else if (state.projects.length === 0) {
    state.activeProjectId = null;
    renderBoardShell();
  } else {
    renderBoardShell();
  }
}

function renderProjects() {
  const list = $("#project-list");
  $("#project-count").textContent = state.projects.length;
  list.innerHTML = state.projects
    .map(
      (p) => `
      <li class="project-item ${p.id === state.activeProjectId ? "active" : ""}" data-action="select-project" data-id="${esc(p.id)}">
        <span class="dot"></span>
        <span class="pname">${esc(p.name)}</span>
      </li>`
    )
    .join("");
}

async function handleCreateProject(e) {
  e.preventDefault();
  const input = $("#project-name");
  const errEl = $("#project-error");
  errEl.hidden = true;
  const name = input.value.trim();
  if (!name) return;
  try {
    const data = await api("/projects/", { method: "POST", body: { name } });
    input.value = "";
    await loadProjects();
    selectProject(data.data.id);
    toast("Project created.", "success");
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
}

async function selectProject(id) {
  state.activeProjectId = id;
  state.priorityFilter = "ALL";
  document.querySelectorAll("#priority-filter .pill").forEach((b) =>
    b.classList.toggle("active", b.dataset.priority === "ALL")
  );
  renderProjects();
  await loadTasks();
}

/* ---------- tasks ---------- */
async function loadTasks() {
  if (!state.activeProjectId) {
    state.tasks = [];
    renderBoardShell();
    return;
  }
  try {
    const data = await api(`/projects/${state.activeProjectId}/tasks?page=1&limit=100`);
    state.tasks = data.data || [];
  } catch (err) {
    toast(err.message);
    state.tasks = [];
  }
  renderBoardShell();
}

function activeProject() {
  return state.projects.find((p) => p.id === state.activeProjectId) || null;
}

function filteredTasks() {
  if (state.priorityFilter === "ALL") return state.tasks;
  return state.tasks.filter((t) => t.priority === state.priorityFilter);
}

function renderBoardShell() {
  const project = activeProject();
  const hasProject = !!project;
  $("#board-empty").hidden = hasProject;
  $("#board-wrap").hidden = !hasProject;
  if (!hasProject) return;

  const tasks = filteredTasks();
  $("#board-title").textContent = project.name;
  $("#board-sub").textContent =
    `${tasks.length} task${tasks.length === 1 ? "" : "s"}` +
    (state.priorityFilter !== "ALL" ? ` · filtered: ${state.priorityFilter.toLowerCase()}` : "");

  const board = $("#board");
  board.innerHTML = STATUS_ORDER.map((status) => {
    const colTasks = tasks.filter((t) => t.status === status);
    const colClass = status === "TODO" ? "col-todo" : status === "IN_PROGRESS" ? "col-progress" : "col-done";
    return `
      <section class="column ${colClass}">
        <div class="col-head">
          <span class="col-dot"></span>
          <h3>${STATUS_LABEL[status]}</h3>
          <span class="col-count">${colTasks.length}</span>
        </div>
        <div class="col-body">
          ${colTasks.length === 0
            ? `<div class="col-empty">Nothing here yet.</div>`
            : colTasks.map(taskCard).join("")}
        </div>
      </section>`;
  }).join("");
}

function taskCard(t) {
  const idx = STATUS_ORDER.indexOf(t.status);
  const canLeft = idx > 0;
  const canRight = idx < STATUS_ORDER.length - 1;
  const badgeClass = t.priority === "LOW" ? "badge-low" : t.priority === "HIGH" ? "badge-high" : "badge-medium";
  return `
    <article class="task-card" data-id="${esc(t.id)}">
      <div class="task-title">${esc(t.title)}</div>
      ${t.description ? `<div class="task-desc">${esc(t.description)}</div>` : ""}
      <div class="task-foot">
        <span class="badge ${badgeClass}" data-action="cycle-priority" data-id="${esc(t.id)}" title="Click to change priority">${esc(t.priority)}</span>
        <span class="task-spacer"></span>
        ${canLeft ? `<button type="button" class="icon-btn" data-action="move-left" data-id="${esc(t.id)}" title="Move back">←</button>` : ""}
        ${canRight ? `<button type="button" class="icon-btn" data-action="move-right" data-id="${esc(t.id)}" title="Move forward">→</button>` : ""}
        <button type="button" class="icon-btn danger" data-action="delete" data-id="${esc(t.id)}" title="Delete task">✕</button>
      </div>
    </article>`;
}

async function patchTask(taskId, patch) {
  const data = await api(`/projects/${state.activeProjectId}/tasks/${taskId}`, {
    method: "PATCH",
    body: patch,
  });
  return data.data;
}

async function moveTask(taskId, dir) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  const idx = STATUS_ORDER.indexOf(task.status) + dir;
  if (idx < 0 || idx >= STATUS_ORDER.length) return;
  try {
    const updated = await patchTask(taskId, { status: STATUS_ORDER[idx] });
    state.tasks = state.tasks.map((t) => (t.id === taskId ? updated : t));
    renderBoardShell();
  } catch (err) {
    toast(err.message);
  }
}

async function cyclePriority(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  const next = PRIORITY_ORDER[(PRIORITY_ORDER.indexOf(task.priority) + 1) % PRIORITY_ORDER.length];
  try {
    const updated = await patchTask(taskId, { priority: next });
    state.tasks = state.tasks.map((t) => (t.id === taskId ? updated : t));
    renderBoardShell();
  } catch (err) {
    toast(err.message);
  }
}

/* ---------- task modal ---------- */
function openTaskModal() {
  $("#task-modal").hidden = false;
  $("#task-error").hidden = true;
  $("#task-form").reset();
  setTimeout(() => $("#task-title").focus(), 50);
}
function closeTaskModal() {
  $("#task-modal").hidden = true;
}

async function handleCreateTask(e) {
  e.preventDefault();
  const errEl = $("#task-error");
  errEl.hidden = true;
  const title = $("#task-title").value.trim();
  const description = $("#task-desc").value.trim();
  if (!title) {
    errEl.textContent = "Give the task a title first.";
    errEl.hidden = false;
    return;
  }
  try {
    await api(`/projects/${state.activeProjectId}/tasks`, {
      method: "POST",
      body: { title, ...(description ? { description } : {}) },
    });
    closeTaskModal();
    await loadTasks();
    toast("Task created.", "success");
  } catch (err) {
    errEl.textContent = err.message;
    errEl.hidden = false;
  }
}

/* ---------- delete confirm ---------- */
let pendingDeleteId = null;
function askDelete(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  $("#confirm-text").textContent = task
    ? `Delete "${task.title}"? This can't be undone.`
    : "Delete this task? This can't be undone.";
  pendingDeleteId = taskId;
  $("#confirm-modal").hidden = false;
}
async function confirmDelete() {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  pendingDeleteId = null;
  $("#confirm-modal").hidden = true;
  try {
    await api(`/projects/${state.activeProjectId}/tasks/${id}`, { method: "DELETE" });
    state.tasks = state.tasks.filter((t) => t.id !== id);
    renderBoardShell();
    toast("Task deleted.", "success");
  } catch (err) {
    toast(err.message);
  }
}

/* ---------- events ---------- */
function wireEvents() {
  $("#tab-login").addEventListener("click", () => setAuthMode("login"));
  $("#tab-register").addEventListener("click", () => setAuthMode("register"));
  $("#login-form").addEventListener("submit", handleLogin);
  $("#register-form").addEventListener("submit", handleRegister);
  $("#logout-btn").addEventListener("click", () => logout());

  $("#project-form").addEventListener("submit", handleCreateProject);
  $("#project-list").addEventListener("click", (e) => {
    const item = e.target.closest("[data-action='select-project']");
    if (item) selectProject(item.dataset.id);
  });

  $("#new-task-btn").addEventListener("click", openTaskModal);
  $("#task-cancel").addEventListener("click", closeTaskModal);
  $("#task-form").addEventListener("submit", handleCreateTask);
  $("#task-modal").addEventListener("click", (e) => {
    if (e.target.id === "task-modal") closeTaskModal();
  });

  $("#confirm-cancel").addEventListener("click", () => {
    pendingDeleteId = null;
    $("#confirm-modal").hidden = true;
  });
  $("#confirm-yes").addEventListener("click", confirmDelete);

  $("#priority-filter").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    state.priorityFilter = btn.dataset.priority;
    document.querySelectorAll("#priority-filter .pill").forEach((b) =>
      b.classList.toggle("active", b === btn)
    );
    renderBoardShell();
  });

  /* Delegated actions for task cards (move / priority / delete). */
  $("#board").addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const { action, id } = el.dataset;
    if (action === "move-left") moveTask(id, -1);
    else if (action === "move-right") moveTask(id, 1);
    else if (action === "cycle-priority") cyclePriority(id);
    else if (action === "delete") askDelete(id);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeTaskModal();
      pendingDeleteId = null;
      $("#confirm-modal").hidden = true;
    }
  });
}

/* ---------- init ---------- */
async function init() {
  wireEvents();
  setAuthMode("login");

  let token = null;
  try {
    token = localStorage.getItem("ctm_token");
  } catch {
    /* ignore */
  }

  if (token) {
    state.token = token;
    try {
      const data = await api("/auth/me");
      state.user = { id: data.data.id, email: data.data.email };
      await enterDashboard();
      return;
    } catch {
      /* invalid/expired token — fall through to login */
      logout(false);
    }
  }
  showAuth();
}

document.addEventListener("DOMContentLoaded", init);
