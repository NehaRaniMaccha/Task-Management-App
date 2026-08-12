const express = require("express");
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const bcrypt = require("bcryptjs");

const app = express();
const PORT = process.env.PORT || 3001;

const DATA_FILE = path.join(__dirname, "data.json");

// =========================
// MIDDLEWARE
// =========================

app.use(express.json());

app.use(
  session({
    secret: "thiranex-task-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000
    }
  })
);

app.use(express.static(path.join(__dirname, "public")));

// =========================
// DATA STORAGE
// =========================

let data = {
  users: [],
  tasks: [],
  nextUserId: 1,
  nextTaskId: 1
};

// Load existing data
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const fileData = fs.readFileSync(DATA_FILE, "utf8");

      if (fileData.trim()) {
        data = JSON.parse(fileData);
      }
    }
  } catch (error) {
    console.error("Error reading data.json:", error);
  }

  // Safety checks
  if (!Array.isArray(data.users)) {
    data.users = [];
  }

  if (!Array.isArray(data.tasks)) {
    data.tasks = [];
  }

  if (!data.nextUserId) {
    data.nextUserId =
      data.users.length > 0
        ? Math.max(...data.users.map(user => user.id)) + 1
        : 1;
  }

  if (!data.nextTaskId) {
    data.nextTaskId =
      data.tasks.length > 0
        ? Math.max(...data.tasks.map(task => task.id)) + 1
        : 1;
  }
}

// Save data
function saveData() {
  try {
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(data, null, 2),
      "utf8"
    );
  } catch (error) {
    console.error("Error saving data.json:", error);
  }
}

loadData();

// =========================
// REGISTER
// =========================

app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required."
      });
    }

    const cleanName = name.trim();
    const cleanEmail = email.toLowerCase().trim();

    const existingUser = data.users.find(
      user => user.email === cleanEmail
    );

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = {
      id: data.nextUserId++,
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword
    };

    data.users.push(user);

    saveData();

    req.session.userId = user.id;

    res.status(201).json({
      message: "Registration successful.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      message: "Registration failed."
    });
  }
});

// =========================
// LOGIN
// =========================

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required."
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    const user = data.users.find(
      user => user.email === cleanEmail
    );

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    req.session.userId = user.id;

    res.json({
      message: "Login successful.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Login failed."
    });
  }
});

// =========================
// CURRENT USER
// =========================

app.get("/api/me", (req, res) => {
  const user = data.users.find(
    user => user.id === req.session.userId
  );

  if (!user) {
    return res.status(401).json({
      message: "Not logged in."
    });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email
  });
});

// =========================
// LOGOUT
// =========================

app.post("/api/logout", (req, res) => {
  req.session.destroy(error => {
    if (error) {
      console.error("Logout error:", error);

      return res.status(500).json({
        message: "Logout failed."
      });
    }

    res.json({
      message: "Logged out successfully."
    });
  });
});

// =========================
// GET TASKS
// =========================

app.get("/api/tasks", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "Please login first."
    });
  }

  const userTasks = data.tasks.filter(
    task => task.userId === req.session.userId
  );

  res.json(userTasks);
});

// =========================
// CREATE TASK
// =========================

app.post("/api/tasks", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "Please login first."
    });
  }

  const {
    title,
    description,
    priority,
    dueDate
  } = req.body;

  if (!title || !title.trim()) {
    return res.status(400).json({
      message: "Task title is required."
    });
  }

  const task = {
    id: data.nextTaskId++,
    userId: req.session.userId,
    title: title.trim(),
    description: (description || "").trim(),
    priority: priority || "Medium",
    dueDate: dueDate || "",
    completed: false
  };

  data.tasks.push(task);

  saveData();

  res.status(201).json(task);
});

// =========================
// UPDATE TASK
// =========================

app.put("/api/tasks/:id", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "Please login first."
    });
  }

  const id = Number(req.params.id);

  const task = data.tasks.find(
    task =>
      task.id === id &&
      task.userId === req.session.userId
  );

  if (!task) {
    return res.status(404).json({
      message: "Task not found."
    });
  }

  if (req.body.title !== undefined) {
    task.title =
      req.body.title.trim() || task.title;
  }

  if (req.body.description !== undefined) {
    task.description =
      req.body.description.trim();
  }

  if (req.body.priority !== undefined) {
    task.priority = req.body.priority;
  }

  if (req.body.dueDate !== undefined) {
    task.dueDate = req.body.dueDate;
  }

  if (typeof req.body.completed === "boolean") {
    task.completed = req.body.completed;
  }

  saveData();

  res.json(task);
});

// =========================
// DELETE TASK
// =========================

app.delete("/api/tasks/:id", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      message: "Please login first."
    });
  }

  const id = Number(req.params.id);

  const taskIndex = data.tasks.findIndex(
    task =>
      task.id === id &&
      task.userId === req.session.userId
  );

  if (taskIndex === -1) {
    return res.status(404).json({
      message: "Task not found."
    });
  }

  data.tasks.splice(taskIndex, 1);

  saveData();

  res.json({
    message: "Task deleted."
  });
});

// =========================
// FRONTEND FALLBACK
// =========================

app.use((req, res) => {
  res.sendFile(
    path.join(__dirname, "public", "index.html")
  );
});

// =========================
// START SERVER
// =========================

app.listen(PORT, () => {
  console.log(
    `Task Management App running on port ${PORT}`
  );

  console.log(
    `Saved users: ${data.users.length}`
  );

  console.log(
    `Saved tasks: ${data.tasks.length}`
  );
});