
const db = require("./db");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
require("dotenv").config();

// Firebase Admin initialization
const serviceAccount = require("./serviceAccountKey.json");

initializeApp({
  credential: cert(serviceAccount),
});

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("JWT_SECRET is missing or too short. Check backend/.env.");
  process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: "20kb" }));

let tasks = [
  { id: 1, title: "Design login page", status: "To Do" },
  { id: 2, title: "Build task API", status: "In Progress" },
  { id: 3, title: "Database design", status: "Done" },
];

const departments = [
  "Design",
  "Development",
  "Documentation",
  "Human Resources",
  "Marketing",
  "Finance",
  "Operations",
  "Other",
];

app.get("/", (_req, res) => {
  res.send("Welcome to WorkSphere Backend!");
});

app.get("/api/tasks", (_req, res) => {
  res.status(200).json(tasks);
});

app.post("/api/tasks", (req, res) => {
  const { title, status = "To Do" } = req.body || {};

  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({
      message: "Task title is required.",
    });
  }

  const newTask = {
    id: Date.now(),
    title: title.trim(),
    status,
  };

  tasks.push(newTask);

  return res.status(201).json({
    message: "Task created successfully.",
    task: newTask,
  });
});

function createToken(user) {
  return jwt.sign(
    { sub: user.id },
    JWT_SECRET,
    { expiresIn: "8h" }
  );
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department || "Not assigned",
    status: user.status,
  };
}

// Authentication middleware
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({
        message: "Please sign in to continue.",
      });
    }

    const payload = jwt.verify(token, JWT_SECRET);

    const [rows] = await db.execute(
      `SELECT id, name, email, role, department, status
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [payload.sub]
    );

    if (!rows.length || rows[0].status !== "Approved") {
      return res.status(401).json({
        message: "Your session is no longer active.",
      });
    }

    req.user = rows[0];
    return next();
  } catch (_error) {
    return res.status(401).json({
      message: "Invalid or expired session. Please sign in again.",
    });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== "Admin") {
    return res.status(403).json({
      message: "Admin access is required.",
    });
  }

  return next();
}

// Signup
app.post("/api/auth/signup", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      department,
    } = req.body || {};

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof department !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password ||
      !department.trim()
    ) {
      return res.status(400).json({
        message: "Name, email, password and department are required.",
      });
    }

    if (!["Employee", "Manager"].includes(role)) {
      return res.status(400).json({
        message: "Invalid role. Choose Employee or Manager.",
      });
    }

    if (!departments.includes(department.trim())) {
      return res.status(400).json({
        message: "Please select a valid department.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({
        message: "Password must contain 8 to 72 characters.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
      `INSERT INTO users
       (name, email, password, role, department, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [
        name.trim(),
        normalizedEmail,
        hashedPassword,
        role,
        department.trim(),
      ]
    );

    return res.status(201).json({
      message: "Registration successful! Your account is awaiting Admin approval.",
      user: {
        id: result.insertId,
        name: name.trim(),
        email: normalizedEmail,
        role,
        department: department.trim(),
        status: "Pending",
      },
    });
  } catch (error) {
    console.error("Signup Error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    return res.status(500).json({
      message: "Registration failed. Please try again.",
    });
  }
});

// Google Sign-In
app.post("/api/auth/google", async (req, res) => {
  try {
    const { idToken, role, department, mode } = req.body || {};

    if (typeof idToken !== "string" || !idToken) {
      return res.status(400).json({
        message: "Google authentication token is required.",
      });
    }

    // Verify token using Firebase Admin SDK
const decodedToken = await getAuth().verifyIdToken(idToken);
    if (!decodedToken.email || decodedToken.email_verified !== true) {
      return res.status(401).json({
        message: "Please use a verified Google email account.",
      });
    }

    const normalizedEmail = decodedToken.email.toLowerCase();

    // Check whether this email already exists in WorkSphere
    const [rows] = await db.execute(
      `SELECT id, name, email, role, department, status
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [normalizedEmail]
    );

    if (rows.length) {
      const user = rows[0];

      if (user.status === "Pending") {
        return res.status(403).json({
          message: "Your registration is waiting for Admin approval.",
        });
      }

      if (user.status === "Rejected") {
        return res.status(403).json({
          message: "Your account is inactive. Please contact your administrator.",
        });
      }

      if (user.status !== "Approved") {
        return res.status(403).json({
          message: "This account is not active.",
        });
      }

      return res.json({
        message: "Google login successful.",
        token: createToken(user),
        user: publicUser(user),
      });
    }

    // New accounts must explicitly choose Create account first
    if (mode !== "signup") {
      return res.status(404).json({
        message: "No WorkSphere account found for this Google email. Choose Create account to register.",
      });
    }

    if (!["Employee", "Manager"].includes(role)) {
      return res.status(400).json({
        message: "Please select a valid account role.",
      });
    }

    if (!departments.includes(department)) {
      return res.status(400).json({
        message: "Please select a valid department.",
      });
    }

    const name =
      typeof decodedToken.name === "string" &&
      decodedToken.name.trim()
        ? decodedToken.name.trim()
        : normalizedEmail.split("@")[0];

    // Generate an unusable random password hash for Google-only users
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

    const [result] = await db.execute(
      `INSERT INTO users
       (name, email, password, role, department, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [
        name,
        normalizedEmail,
        hashedPassword,
        role,
        department,
      ]
    );

    return res.status(201).json({
      pending: true,
      message: "Google registration successful! Your account is waiting for Admin approval.",
      user: {
        id: result.insertId,
        name,
        email: normalizedEmail,
        role,
        department,
        status: "Pending",
      },
    });
  } catch (error) {
    console.error("Google authentication error:", error.message);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    return res.status(401).json({
      message: "Google authentication failed. Please try again.",
    });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const [rows] = await db.execute(
      `SELECT id, name, email, password, role, department, status
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email.trim().toLowerCase()]
    );

    if (!rows.length) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const user = rows[0];
    const matches = await bcrypt.compare(password, user.password);

    if (!matches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    if (user.status === "Pending") {
      return res.status(403).json({
        message: "Your registration is waiting for Admin approval.",
      });
    }

    if (user.status === "Rejected") {
      return res.status(403).json({
        message: "Your account is inactive. Please contact your administrator.",
      });
    }

    if (user.status !== "Approved") {
      return res.status(403).json({
        message: "This account is not active.",
      });
    }

    return res.json({
      message: "Login successful.",
      token: createToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login Error:", error.message);

    return res.status(500).json({
      message: "Unable to sign in right now.",
    });
  }
});

// Current user
app.get("/api/auth/me", authenticate, (req, res) => {
  res.json({
    user: publicUser(req.user),
  });
});

// Approved team members
app.get("/api/team/members", authenticate, async (_req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT id, name, email, role, department
       FROM users
       WHERE status = 'Approved'
       AND role IN ('Employee', 'Manager')
       ORDER BY created_at DESC`
    );

    return res.json({
      users: rows,
    });
  } catch (error) {
    console.error("Team members error:", error.message);

    return res.status(500).json({
      message: "Could not load approved team members.",
    });
  }
});

// Admin: list registrations
app.get(
  "/api/admin/users",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const status = req.query.status;
      const allowed = ["Pending", "Approved", "Rejected"];

      let rows;

      if (allowed.includes(status)) {
        [rows] = await db.execute(
          `SELECT id, name, email, role, department, status, created_at
           FROM users
           WHERE status = ?
           ORDER BY created_at DESC`,
          [status]
        );
      } else {
        [rows] = await db.execute(
          `SELECT id, name, email, role, department, status, created_at
           FROM users
           ORDER BY created_at DESC`
        );
      }

      return res.json({ users: rows });
    } catch (error) {
      console.error("Admin users error:", error.message);

      return res.status(500).json({
        message: "Could not load user registrations.",
      });
    }
  }
);

// Approve or reject a pending registration
async function setRegistrationStatus(req, res, status) {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({
      message: "Invalid user ID.",
    });
  }

  if (userId === req.user.id) {
    return res.status(400).json({
      message: "You cannot change your own account status.",
    });
  }

  try {
    const [result] = await db.execute(
      `UPDATE users
       SET status = ?
       WHERE id = ?
       AND status = 'Pending'
       AND role IN ('Employee', 'Manager')`,
      [status, userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Pending registration not found. Refresh the list and try again.",
      });
    }

    return res.json({
      message: `Registration ${status.toLowerCase()} successfully.`,
    });
  } catch (error) {
    console.error("Approval update error:", error.message);

    return res.status(500).json({
      message: "Could not update registration status.",
    });
  }
}

app.patch(
  "/api/admin/users/:id/approve",
  authenticate,
  requireAdmin,
  (req, res) => setRegistrationStatus(req, res, "Approved")
);

app.patch(
  "/api/admin/users/:id/reject",
  authenticate,
  requireAdmin,
  (req, res) => setRegistrationStatus(req, res, "Rejected")
);

// Admin: edit an approved database member
app.patch(
  "/api/admin/users/:id",
  authenticate,
  requireAdmin,
  async (req, res) => {
    const userId = Number(req.params.id);
    const { name, email, role, department } = req.body || {};

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (userId === req.user.id) {
      return res.status(400).json({
        message: "You cannot edit your own account here.",
      });
    }

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof department !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !department.trim()
    ) {
      return res.status(400).json({
        message: "Name, email and department are required.",
      });
    }

    if (!["Employee", "Manager"].includes(role)) {
      return res.status(400).json({
        message: "Choose Employee or Manager as the role.",
      });
    }

    if (!departments.includes(department.trim())) {
      return res.status(400).json({
        message: "Please select a valid department.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    try {
      const [result] = await db.execute(
        `UPDATE users
         SET name = ?, email = ?, role = ?, department = ?
         WHERE id = ?
         AND status = 'Approved'
         AND role IN ('Employee', 'Manager')`,
        [
          name.trim(),
          normalizedEmail,
          role,
          department.trim(),
          userId,
        ]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Approved team member not found.",
        });
      }

      return res.json({
        message: "Team member updated successfully.",
      });
    } catch (error) {
      console.error("Edit member error:", error.message);

      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          message: "This email address is already in use.",
        });
      }

      return res.status(500).json({
        message: "Could not update this team member.",
      });
    }
  }
);

// Admin: soft remove an approved member
app.patch(
  "/api/admin/users/:id/remove",
  authenticate,
  requireAdmin,
  async (req, res) => {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (userId === req.user.id) {
      return res.status(400).json({
        message: "You cannot remove your own account.",
      });
    }

    try {
      const [result] = await db.execute(
        `UPDATE users
         SET status = 'Rejected'
         WHERE id = ?
         AND status = 'Approved'
         AND role IN ('Employee', 'Manager')`,
        [userId]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Approved team member not found.",
        });
      }

      return res.json({
        message: "Member removed. Their account record has been retained.",
      });
    } catch (error) {
      console.error("Remove member error:", error.message);

      return res.status(500).json({
        message: "Could not remove this team member.",
      });
    }
  }
);

// Start server
async function startServer() {
  try {
    const connection = await db.getConnection();

    console.log("MySQL Database Connected Successfully!");

    connection.release();

    app.listen(PORT, () => {
      console.log(
        `WorkSphere API running on http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error("Database Connection Failed:", error.message);
    process.exit(1);
  }
}

startServer();
