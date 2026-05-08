import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const loginBtn = document.querySelector('#login');
const registerBtn = document.querySelector('#register');
const logoutBtn = document.querySelector('#logout');
const authState = document.querySelector('#auth-state');
const emailInput = document.querySelector('#auth-email');
const passwordInput = document.querySelector('#auth-password');
const useLocalBtn = document.querySelector('#use-local');
const saveCloudConfigBtn = document.querySelector('#save-cloud-config');
const cloudConfigInput = document.querySelector('#cloud-config');

const list = document.querySelector('#todo-list');
const form = document.querySelector('#todo-form');
const input = document.querySelector('#todo-input');
const prio = document.querySelector('#todo-priority');
const filterButtons = [...document.querySelectorAll('.chip')];
const openCount = document.querySelector('#open-count');
const doneCount = document.querySelector('#done-count');
const priorityCount = document.querySelector('#priority-count');

const STORAGE_KEY = 'flowtodos_local';
const CLOUD_CONFIG_KEY = 'flowtodos_supabase_config';

let currentFilter = 'all';
let todos = [];
let activeUser = null;
let supabase = null;
let useLocalMode = false;

function getSavedCloudConfig() {
  const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function initCloudIfConfigured() {
  const config = getSavedCloudConfig();
  if (!config?.url || !config?.anonKey) return false;
  supabase = createClient(config.url, config.anonKey);
  return true;
}

function priorityLabel(level) {
  return `P${level}`;
}

function loadLocalTodos() {
  try {
    todos = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    todos = [];
  }
}

function saveLocalTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function draw() {
  const filtered = todos.filter((todo) => {
    if (currentFilter === 'open') return !todo.done;
    if (currentFilter === 'done') return todo.done;
    if (currentFilter === 'priority') return Number(todo.priority) <= 2;
    return true;
  });

  list.innerHTML = filtered
    .map(
      (todo) => `
      <li class="todo-item ${todo.done ? 'done' : ''}">
        <input type="checkbox" ${todo.done ? 'checked' : ''} data-action="toggle" data-id="${todo.id}" aria-label="Todo togglen" />
        <div>
          <strong class="title">${todo.title}</strong>
          <div><span class="badge">${priorityLabel(todo.priority)}</span></div>
        </div>
        <div class="row-actions">
          <button class="icon-btn" data-action="delete" data-id="${todo.id}" aria-label="Todo löschen">🗑</button>
        </div>
      </li>`
    )
    .join('');

  openCount.textContent = todos.filter((t) => !t.done).length;
  doneCount.textContent = todos.filter((t) => t.done).length;
  priorityCount.textContent = todos.filter((t) => Number(t.priority) <= 2).length;
}

function setFilter(filter) {
  currentFilter = filter;
  filterButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.filter === filter));
  draw();
}

async function refreshCloudTodos() {
  if (!supabase || !activeUser) return;
  const { data, error } = await supabase
    .from('todos')
    .select('id,title,priority,done,created_at')
    .order('created_at', { ascending: false });
  if (error) {
    authState.textContent = `Cloud Sync Fehler: ${error.message}`;
    return;
  }
  todos = (data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    priority: row.priority,
    done: row.done,
    createdAt: row.created_at,
  }));
  draw();
}

async function createTodo(title, priority) {
  if (useLocalMode) {
    todos.unshift({ id: crypto.randomUUID(), title, priority, done: false, createdAt: Date.now() });
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !supabase) return;
  const { error } = await supabase.from('todos').insert({ title, priority, done: false, user_id: activeUser.id });
  if (error) {
    authState.textContent = `Erstellen fehlgeschlagen: ${error.message}`;
    return;
  }
  await refreshCloudTodos();
}

async function toggleTodo(id, done) {
  if (useLocalMode) {
    todos = todos.map((todo) => (todo.id === id ? { ...todo, done } : todo));
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !supabase) return;
  const { error } = await supabase.from('todos').update({ done }).eq('id', id);
  if (error) {
    authState.textContent = `Update fehlgeschlagen: ${error.message}`;
    return;
  }
  await refreshCloudTodos();
}

async function removeTodo(id) {
  if (useLocalMode) {
    todos = todos.filter((todo) => todo.id !== id);
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !supabase) return;
  const { error } = await supabase.from('todos').delete().eq('id', id);
  if (error) {
    authState.textContent = `Löschen fehlgeschlagen: ${error.message}`;
    return;
  }
  await refreshCloudTodos();
}

async function handleLogin() {
  if (!supabase) return;
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    authState.textContent = 'Bitte E-Mail und Passwort eingeben.';
    return;
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

async function handleRegister() {
  if (!supabase) return;
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    authState.textContent = 'Bitte E-Mail und Passwort eingeben.';
    return;
  }
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  authState.textContent = 'Registrierung gestartet. Bitte E-Mail bestätigen, falls aktiviert.';
}

function activateLocalMode() {
  useLocalMode = true;
  activeUser = { id: 'local-user' };
  loadLocalTodos();
  draw();
  authState.textContent = 'Lokaler Modus aktiv. Daten bleiben nur auf diesem Gerät.';
  logoutBtn.classList.add('hidden');
}

loginBtn.addEventListener('click', () => handleLogin().catch((e) => (authState.textContent = `Login fehlgeschlagen: ${e.message}`)));
registerBtn.addEventListener('click', () => handleRegister().catch((e) => (authState.textContent = `Registrierung fehlgeschlagen: ${e.message}`)));
logoutBtn.addEventListener('click', async () => {
  if (!supabase) return;
  await supabase.auth.signOut();
});

useLocalBtn.addEventListener('click', activateLocalMode);

saveCloudConfigBtn.addEventListener('click', () => {
  try {
    const parsed = JSON.parse(cloudConfigInput.value);
    if (!parsed.url || !parsed.anonKey) {
      authState.textContent = 'Config unvollständig: url und anonKey sind Pflicht.';
      return;
    }
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(parsed));
    authState.textContent = 'Cloud-Config gespeichert. Bitte Seite neu laden.';
  } catch {
    authState.textContent = 'Ungültiges JSON in Cloud-Config.';
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) return;
  await createTodo(title, Number(prio.value));
  form.reset();
});

list.addEventListener('click', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const { action, id } = target.dataset;
  if (!action || !id) return;
  if (action === 'delete') await removeTodo(id);
});

list.addEventListener('change', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  const { action, id } = target.dataset;
  if (action === 'toggle' && id) await toggleTodo(id, target.checked);
});

filterButtons.forEach((btn) => btn.addEventListener('click', () => setFilter(btn.dataset.filter)));

document.querySelector('#toggle-theme').addEventListener('click', () => {
  document.documentElement.classList.toggle('dark');
});

const cloudReady = initCloudIfConfigured();
if (!cloudReady) {
  authState.textContent = 'Keine Cloud-Config gefunden. Nutze lokalen Modus oder füge Supabase-Config ein.';
  activateLocalMode();
} else {
  supabase.auth.getSession().then(({ data }) => {
    activeUser = data.session?.user ?? null;
    if (activeUser) {
      authState.textContent = `Angemeldet als ${activeUser.email ?? 'Nutzer'} · Cloud Sync aktiv.`;
      logoutBtn.classList.remove('hidden');
      refreshCloudTodos();
    } else {
      authState.textContent = 'Nicht angemeldet. Bitte in der App anmelden.';
      logoutBtn.classList.add('hidden');
      todos = [];
      draw();
    }
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    if (useLocalMode) return;
    activeUser = session?.user ?? null;
    if (activeUser) {
      authState.textContent = `Angemeldet als ${activeUser.email ?? 'Nutzer'} · Cloud Sync aktiv.`;
      logoutBtn.classList.remove('hidden');
      refreshCloudTodos();
    } else {
      authState.textContent = 'Nicht angemeldet. Bitte in der App anmelden.';
      logoutBtn.classList.add('hidden');
      todos = [];
      draw();
    }
  });
}
