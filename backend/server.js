const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Temporary in-memory database
let tasks = [
  {
    id: 1,
    title: "Design login page",
    status: "To Do"
  },
  {
    id: 2,
    title: "Build task API",
    status: "In Progress"
  },
  {
    id: 3,
    title: "Database design",
    status: "Done"
  }
];

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to WorkSphere Backend!");
});

// GET - Fetch all tasks
app.get("/api/tasks", (req, res) => {
  res.status(200).json(tasks);
});

// POST - Create a new task
app.post("/api/tasks", (req, res) => {
  const { title, status = "To Do" } = req.body || {};

  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({
      message: "Task title is required"
    });
  }

  const newTask = {
    id: tasks.length + 1,
    title: title.trim(),
    status
  };

  tasks.push(newTask);

  res.status(201).json({
    message: "Task created successfully",
    task: newTask
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`WorkSphere API running on http://localhost:${PORT}`);
});