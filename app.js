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
  signInAnonymously,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'REPLACE_ME',
  authDomain: 'REPLACE_ME.firebaseapp.com',
  projectId: 'REPLACE_ME',
};

const loginBtn = document.querySelector('#anonymous-login');
const logoutBtn = document.querySelector('#logout');
const authState = document.querySelector('#auth-state');
const list = document.querySelector('#todo-list');
const form = document.querySelector('#todo-form');
const input = document.querySelector('#todo-input');
const prio = document.querySelector('#todo-priority');
const filterButtons = [...document.querySelectorAll('.chip')];
const openCount = document.querySelector('#open-count');
const doneCount = document.querySelector('#done-count');
const priorityCount = document.querySelector('#priority-count');

let currentFilter = 'all';
let todos = [];
let activeUser = null;
let unsubTodos = null;

const isConfigured = firebaseConfig.apiKey !== 'REPLACE_ME';
let auth = null;
let db = null;

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

function priorityLabel(level) {
  return `P${level}`;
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
  if (!activeUser || !db) return;
  await addDoc(collection(db, `users/${activeUser.uid}/todos`), {
    title,
    priority,
    done: false,
    createdAt: serverTimestamp(),
  });
}

async function toggleTodo(id, done) {
  if (!activeUser || !db) return;
  await updateDoc(doc(db, `users/${activeUser.uid}/todos/${id}`), { done });
}

async function removeTodo(id) {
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

loginBtn.addEventListener('click', async () => {
  if (!auth) return;
  await signInAnonymously(auth);
});
logoutBtn.addEventListener('click', async () => {
  if (!auth) return;
  await signOut(auth);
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

if (!isConfigured) {
  authState.textContent = 'Firebase ist noch nicht konfiguriert. Trage in app.js deine Projektwerte ein.';
  loginBtn.disabled = true;
} else {
  onAuthStateChanged(auth, (user) => {
    activeUser = user;
    if (user) {
      authState.textContent = 'Sync aktiv. Deine Todos werden cloudbasiert gespeichert.';
      logoutBtn.classList.remove('hidden');
      subscribeTodos();
    } else {
      authState.textContent = 'Nicht angemeldet.';
      logoutBtn.classList.add('hidden');
      todos = [];
      draw();
      if (unsubTodos) unsubTodos();
    }
  });
}
