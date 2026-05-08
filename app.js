import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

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
const CLOUD_CONFIG_KEY = 'flowtodos_firebase_config';

let currentFilter = 'all';
let todos = [];
let activeUser = null;
let unsubTodos = null;
let auth = null;
let db = null;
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
  if (!config?.apiKey || !config?.authDomain || !config?.projectId) return false;
  const app = initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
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

async function createTodo(title, priority) {
  if (useLocalMode) {
    todos.unshift({ id: crypto.randomUUID(), title, priority, done: false, createdAt: Date.now() });
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !db) return;
  await addDoc(collection(db, `users/${activeUser.uid}/todos`), {
    title,
    priority,
    done: false,
    createdAt: serverTimestamp(),
  });
}

async function toggleTodo(id, done) {
  if (useLocalMode) {
    todos = todos.map((todo) => (todo.id === id ? { ...todo, done } : todo));
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !db) return;
  await updateDoc(doc(db, `users/${activeUser.uid}/todos/${id}`), { done });
}

async function removeTodo(id) {
  if (useLocalMode) {
    todos = todos.filter((todo) => todo.id !== id);
    saveLocalTodos();
    draw();
    return;
  }
  if (!activeUser || !db) return;
  await deleteDoc(doc(db, `users/${activeUser.uid}/todos/${id}`));
}

function subscribeTodos() {
  if (!activeUser || !db) return;
  if (unsubTodos) unsubTodos();
  const q = query(collection(db, `users/${activeUser.uid}/todos`), orderBy('createdAt', 'desc'));
  unsubTodos = onSnapshot(q, (snap) => {
    todos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    draw();
  });
}

async function handleLogin() {
  if (!auth) return;
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    authState.textContent = 'Bitte E-Mail und Passwort eingeben.';
    return;
  }
  await signInWithEmailAndPassword(auth, email, password);
}

async function handleRegister() {
  if (!auth) return;
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    authState.textContent = 'Bitte E-Mail und Passwort eingeben.';
    return;
  }
  await createUserWithEmailAndPassword(auth, email, password);
}

function activateLocalMode() {
  useLocalMode = true;
  activeUser = { uid: 'local-user' };
  if (unsubTodos) unsubTodos();
  loadLocalTodos();
  draw();
  authState.textContent = 'Lokaler Modus aktiv. Daten bleiben nur auf diesem Gerät.';
  logoutBtn.classList.add('hidden');
}

loginBtn.addEventListener('click', () => handleLogin().catch((e) => (authState.textContent = `Login fehlgeschlagen: ${e.message}`)));
registerBtn.addEventListener('click', () => handleRegister().catch((e) => (authState.textContent = `Registrierung fehlgeschlagen: ${e.message}`)));
logoutBtn.addEventListener('click', async () => {
  if (!auth) return;
  await signOut(auth);
});

useLocalBtn.addEventListener('click', activateLocalMode);

saveCloudConfigBtn.addEventListener('click', () => {
  try {
    const parsed = JSON.parse(cloudConfigInput.value);
    if (!parsed.apiKey || !parsed.authDomain || !parsed.projectId) {
      authState.textContent = 'Config unvollständig: apiKey, authDomain und projectId sind Pflicht.';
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
  authState.textContent = 'Keine Cloud-Config gefunden. Nutze lokalen Modus oder füge Cloud-Config ein.';
  activateLocalMode();
} else {
  onAuthStateChanged(auth, (user) => {
    if (useLocalMode) return;
    activeUser = user;
    if (user) {
      authState.textContent = `Angemeldet als ${user.email ?? 'Nutzer'} · Cloud Sync aktiv.`;
      logoutBtn.classList.remove('hidden');
      subscribeTodos();
    } else {
      authState.textContent = 'Nicht angemeldet. Bitte in der App anmelden.';
      logoutBtn.classList.add('hidden');
      todos = [];
      draw();
      if (unsubTodos) unsubTodos();
    }
  });
}
