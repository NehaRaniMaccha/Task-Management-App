const authSection = document.getElementById("authSection");
const appSection = document.getElementById("appSection");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authMessage = document.getElementById("authMessage");

// Check whether a user is already logged in
async function checkLogin() {
  const res = await fetch("/api/me");

  if (res.ok) {
    authSection.classList.add("hidden");
    appSection.classList.remove("hidden");
    loadTasks();
  } else {
    authSection.classList.remove("hidden");
    appSection.classList.add("hidden");
  }
}

// Register
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    name: document.getElementById("registerName").value,
    email: document.getElementById("registerEmail").value,
    password: document.getElementById("registerPassword").value
  };

  const res = await fetch("/api/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  const result = await res.json();

  if (!res.ok) {
    authMessage.textContent = result.message;
    return;
  }

  authMessage.textContent = "Registration successful!";
  authSection.classList.add("hidden");
  appSection.classList.remove("hidden");

  loadTasks();
});

// Login
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    email: document.getElementById("loginEmail").value,
    password: document.getElementById("loginPassword").value
  };

  const res = await fetch("/api/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  const result = await res.json();

  if (!res.ok) {
    authMessage.textContent = result.message;
    return;
  }

  authMessage.textContent = "";
  authSection.classList.add("hidden");
  appSection.classList.remove("hidden");

  loadTasks();
});


const form = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const filter = document.getElementById("filter");
const cancelEdit = document.getElementById("cancelEdit");

async function loadTasks() {
  const res = await fetch("/api/tasks");
  const tasks = await res.json();
  render(tasks);
}

function render(tasks) {
  const mode = filter.value;
  const visible = tasks.filter(t =>
    mode === "all" ||
    (mode === "pending" && !t.completed) ||
    (mode === "completed" && t.completed)
  );

  document.getElementById("totalCount").textContent = tasks.length;
  document.getElementById("pendingCount").textContent = tasks.filter(t => !t.completed).length;
  document.getElementById("completedCount").textContent = tasks.filter(t => t.completed).length;

  taskList.innerHTML = visible.length ? visible.map(task => `
    <article class="task ${task.completed ? "done" : ""}">
      <div>
        <h3>${escapeHtml(task.title)}</h3>
        <p>${escapeHtml(task.description || "No description")}</p>
        <p><strong>Priority:</strong> ${escapeHtml(task.priority)}
          ${task.dueDate ? ` | <strong>Due:</strong> ${escapeHtml(task.dueDate)}` : ""}
        </p>
      </div>
      <div class="actions">
        <button onclick="toggleTask(${task.id}, ${!task.completed})">
          ${task.completed ? "Mark Pending" : "Complete"}
        </button>
        <button onclick="editTask(${task.id})">Edit</button>
        <button onclick="deleteTask(${task.id})">Delete</button>
      </div>
    </article>
  `).join("") : '<div class="empty">No tasks found.</div>';
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;"
  }[c]));
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  const id = document.getElementById("taskId").value;
  const data = {
    title: document.getElementById("title").value,
    description: document.getElementById("description").value,
    priority: document.getElementById("priority").value,
    dueDate: document.getElementById("dueDate").value
  };

  const url = id ? `/api/tasks/${id}` : "/api/tasks";
  const method = id ? "PUT" : "POST";
  await fetch(url, {
    method,
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data)
  });

  resetForm();
  loadTasks();
});

async function editTask(id) {
  const res = await fetch("/api/tasks");
  const tasks = await res.json();
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  document.getElementById("taskId").value = task.id;
  document.getElementById("title").value = task.title;
  document.getElementById("description").value = task.description;
  document.getElementById("priority").value = task.priority;
  document.getElementById("dueDate").value = task.dueDate;
  document.getElementById("formTitle").textContent = "Edit Task";
  document.getElementById("submitBtn").textContent = "Update Task";
  cancelEdit.classList.remove("hidden");
  window.scrollTo({top: 0, behavior: "smooth"});
}

async function toggleTask(id, completed) {
  await fetch(`/api/tasks/${id}`, {
    method: "PUT",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({completed})
  });
  loadTasks();
}

async function deleteTask(id) {
  if (!confirm("Delete this task?")) return;
  await fetch(`/api/tasks/${id}`, {method: "DELETE"});
  loadTasks();
}

function resetForm() {
  form.reset();
  document.getElementById("taskId").value = "";
  document.getElementById("formTitle").textContent = "Add New Task";
  document.getElementById("submitBtn").textContent = "Add Task";
  cancelEdit.classList.add("hidden");
}

cancelEdit.addEventListener("click", resetForm);
filter.addEventListener("change", loadTasks);
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await fetch("/api/logout", {
    method: "POST"
  });

  appSection.classList.add("hidden");
  authSection.classList.remove("hidden");

  loginForm.reset();
  registerForm.reset();
});

loadTasks();