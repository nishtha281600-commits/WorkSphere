
const db = require("./db");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const { initializeApp, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { rateLimit } = require("express-rate-limit");
require("dotenv").config();

// Firebase Admin initialization
const serviceAccount = JSON.parse(
  process.env.FIREBASE_SERVICE_ACCOUNT
);

initializeApp({
  credential: cert(serviceAccount),
});

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 5000;
async function sendBrevoEmail(to, resetUrl) {
  if (!process.env.BREVO_API_KEY) {
    throw new Error("BREVO_API_KEY is missing");
  }

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: "WorkSphere",
          email: "nishtha281610@gmail.com",
        },
        to: [{ email: to }],
        subject: "WorkSphere Password Reset",
        textContent:
          `You requested a password reset for WorkSphere.\n\n` +
          `Reset your password using this link:\n${resetUrl}\n\n` +
          `This link expires in 15 minutes.\n\n` +
          `If you did not request this, ignore this email.`,
      }),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    console.error("Brevo email error:", {
      status: response.status,
      message: result.message,
      code: result.code,
    });

    throw new Error("Password reset email could not be sent.");
  }

  return result;
}
const JWT_SECRET = process.env.JWT_SECRET;


if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error("JWT_SECRET is missing or too short. Check backend/.env.");
  process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: "20kb" }));
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many password reset requests. Please try again later.",
  },
});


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


function createToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      tokenVersion: user.token_version,
    },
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
  `SELECT id, name, email, role, department,
          status, token_version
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
    if (payload.tokenVersion !== rows[0].token_version) {
  return res.status(401).json({
    message: "Your session has expired. Please sign in again.",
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
// Task management permissions
function requireTaskManager(req, res, next) {
  if (!["Admin", "Manager"].includes(req.user.role)) {
    return res.status(403).json({
      message: "Only Admin or Manager can manage tasks.",
    });
  }

  next();
}
async function canManageProject(user, projectId) {
  if (user.role === "Admin") return true;

  if (user.role !== "Manager") return false;

  const id = Number(projectId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return false;
  }

  const [rows] = await db.execute(
    `SELECT id FROM projects
     WHERE id = ? AND manager_id = ?
     LIMIT 1`,
    [id, user.id]
  );

  return rows.length > 0;
}
async function isProjectMember(projectId, userId) {
  const [rows] = await db.execute(
    `SELECT 1
     FROM project_members
     WHERE project_id = ?
     AND user_id = ?
     LIMIT 1`,
    [projectId, userId]
  );

  return rows.length > 0;
}
// GET tasks
app.get("/api/tasks", authenticate, async (req, res) => {
  try {
    let query = `
      SELECT
        id, title, description, status, priority,
        assigned_to AS memberId,
        project_id AS projectId,
        deadline, created_at
      FROM tasks
    `;

    const params = [];

   if (req.user.role === "Employee") {
  query += " WHERE assigned_to = ?";
  params.push(req.user.id);
} else if (req.user.role === "Manager") {
  query += `
    WHERE project_id IN (
      SELECT id FROM projects
      WHERE manager_id = ?
    )
  `;
  params.push(req.user.id);
} else if (req.user.role !== "Admin") {
  return res.status(403).json({
    message: "Access denied."
  });
}

    query += " ORDER BY created_at DESC, id DESC";

    const [rows] = await db.execute(query, params);

    res.json(rows);
  } catch (error) {
    console.error("Fetch tasks error:", error.message);
    res.status(500).json({
      message: "Could not load tasks.",
    });
  }
});

// CREATE task
app.post(
  "/api/tasks",
  authenticate,
  requireTaskManager,
  
  async (req, res) => {
    try {
      const {
        title,
        description = "",
        status = "To Do",
        priority = "Medium",
        memberId = null,
        projectId = null,
        deadline = null,
      } = req.body || {};
      // Managers can create tasks only in their own projects.
if (req.user.role === "Manager") {
  const allowed = await canManageProject(req.user, projectId);

  if (!allowed) {
    return res.status(403).json({
      message: "You can create tasks only in your managed projects.",
    });
  }
}

      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          message: "Task title is required.",
        });
      }

      if (!["To Do", "In Progress", "Done"].includes(status)) {
        return res.status(400).json({
          message: "Invalid task status.",
        });
      }

      if (!["Low", "Medium", "High"].includes(priority)) {
        return res.status(400).json({
          message: "Invalid task priority.",
        });
      }

// Validate task title length
if (title.trim().length > 150) {
  return res.status(400).json({
    message: "Task title cannot exceed 150 characters.",
  });
}if (memberId != null) {
  if (projectId == null) {
    return res.status(400).json({
      message: "A project is required when assigning a member.",
    });
  }

  const allowed = await isProjectMember(projectId, memberId);

  if (!allowed) {
    return res.status(403).json({
      message: "Selected member is not part of this project.",
    });
  }
}

      const [result] = await db.execute(
        
        `INSERT INTO tasks
        (title, description, status, priority,
         assigned_to, project_id, created_by, deadline)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          title.trim(),
          description,
          status,
          priority,
          memberId,
          projectId,
          req.user.id,
          deadline,
        ]
      );

      res.status(201).json({
        message: "Task created successfully.",
        task: {
          id: result.insertId,
          title: title.trim(),
          description,
          status,
          priority,
          memberId,
          projectId,
          deadline,
        },
      });
    } catch (error) {
      console.error("Create task error:", error.message);
      res.status(500).json({
        message: "Could not create task.",
      });
    }
  }
);

// UPDATE task
app.patch(
  "/api/tasks/:id",
  authenticate,
  requireTaskManager,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);
      const { title, status, priority, memberId, projectId } = req.body;

      if (!Number.isInteger(taskId) || taskId <= 0) {
        return res.status(400).json({
          message: "Invalid task ID.",
        });
      }

      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          message: "Task title is required.",
        });
      }

      if (!["To Do", "In Progress", "Done"].includes(status)) {
        return res.status(400).json({
          message: "Invalid task status.",
        });
      }

      if (!["Low", "Medium", "High"].includes(priority)) {
        return res.status(400).json({
          message: "Invalid priority.",
        });
      }
     // Validate task title length
if (title.trim().length > 150) {
  return res.status(400).json({
    message: "Task title cannot exceed 150 characters.",
  });
}

// Validate assigned member
if (memberId != null) {
  const id = Number(memberId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid assigned member.",
    });
  }

  const allowedRoles =
  req.user.role === "Admin"
    ? ["Employee", "Manager"]
    : ["Employee"];

const placeholders = allowedRoles.map(() => "?").join(", ");

const [users] = await db.execute(
  `SELECT id FROM users
   WHERE id = ?
   AND status = 'Approved'
   AND role IN (${placeholders})
   LIMIT 1`,
  [id, ...allowedRoles]
);

  if (!users.length) {
    return res.status(400).json({
      message: "Assigned member does not exist or is not approved.",
    });
  }
}

// Validate project
if (projectId != null) {
  const id = Number(projectId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid project.",
    });
  }

  const [projectRows] = await db.execute(
    "SELECT id FROM projects WHERE id = ? LIMIT 1",
    [id]
  );

  if (!projectRows.length) {
    return res.status(400).json({
      message: "Selected project does not exist.",
    });
  }
}
     // Check whether the Manager owns the task's existing project.
if (req.user.role === "Manager") {
  const [taskRows] = await db.execute(
    `SELECT project_id
     FROM tasks
     WHERE id = ?
     LIMIT 1`,
    [taskId]
  );

  if (!taskRows.length) {
    return res.status(404).json({
      message: "Task not found.",
    });
  }

  const canEditCurrentProject = await canManageProject(
    req.user,
    taskRows[0].project_id
  );

  const canAssignNewProject = await canManageProject(
    req.user,
    projectId
  );

  if (!canEditCurrentProject || !canAssignNewProject) {
    return res.status(403).json({
      message: "You can edit tasks only within your managed projects.",
    });
  }
}
if (memberId != null) {
  if (projectId == null) {
    return res.status(400).json({
      message: "A project is required when assigning a member.",
    });
  }

  const allowed = await isProjectMember(projectId, memberId);

  if (!allowed) {
    return res.status(403).json({
      message: "Selected member is not part of this project.",
    });
  }
}
// Update the task
const [result] = await db.execute(
  `UPDATE tasks
   SET title = ?, status = ?, priority = ?,
       assigned_to = ?, project_id = ?
   WHERE id = ?`,
  [
    title.trim(),
    status,
    priority,
    memberId ?? null,
    projectId ?? null,
    taskId,
  ]
);

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Task not found.",
        });
      }

      res.json({
        message: "Task updated successfully.",
      });
    } catch (error) {
      console.error("Update task error:", error.message);
      res.status(500).json({
        message: "Could not update task.",
      });
    }
  }
);
// Employee: update only their assigned task's status
app.patch("/api/tasks/:id/status", authenticate, async (req, res) => {
  try {
    const taskId = Number(req.params.id);
    const { status } = req.body || {};

    if (req.user.role !== "Employee") {
      return res.status(403).json({
        message: "Only employees can update their task status here.",
      });
    }

    if (!Number.isSafeInteger(taskId) || taskId <= 0) {
      return res.status(400).json({
        message: "Invalid task ID.",
      });
    }

    if (!["To Do", "In Progress", "Done"].includes(status)) {
      return res.status(400).json({
        message: "Invalid task status.",
      });
    }

    const [result] = await db.execute(
      `UPDATE tasks
       SET status = ?
       WHERE id = ?
       AND assigned_to = ?`,
      [status, taskId, req.user.id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Task not found or not assigned to you.",
      });
    }

    return res.json({
      message: "Task status updated successfully.",
    });
  } catch (error) {
    console.error("Employee task status error:", error.message);

    return res.status(500).json({
      message: "Could not update task status.",
    });
  }
});

// DELETE task
app.delete(
  "/api/tasks/:id",
  authenticate,
  requireTaskManager,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      if (!Number.isInteger(taskId) || taskId <= 0) {
        return res.status(400).json({
          message: "Invalid task ID.",
        });
      }

      const [result] = await db.execute(
  req.user.role === "Admin"
    ? "DELETE FROM tasks WHERE id = ?"
    : `DELETE FROM tasks
       WHERE id = ?
       AND project_id IN (
         SELECT id FROM projects
         WHERE manager_id = ?
       )`,
  req.user.role === "Admin"
    ? [taskId]
    : [taskId, req.user.id]
);

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Task not found.",
        });
      }

      res.json({
        message: "Task deleted successfully.",
      });
    } catch (error) {
      console.error("Delete task error:", error.message);
      res.status(500).json({
        message: "Could not delete task.",
      });
    }
  }
);
// Public list of managers for employee registration
app.get("/api/auth/managers", async (_req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT id, name, department
       FROM users
       WHERE role = 'Manager'
       AND status = 'Approved'
       ORDER BY name ASC`
    );

    return res.json({ managers: rows });
  } catch (error) {
    console.error("Load managers error:", error.message);

    return res.status(500).json({
      message: "Could not load managers.",
    });
  }
});

// Signup
app.post("/api/auth/signup", async (req, res) => {
  try {
const {
  name,
  email,
  password,
  role,
  department,
  requestedManagerId,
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
let managerId = null;

if (role === "Employee" && requestedManagerId != null) {
  managerId = Number(requestedManagerId);

  if (!Number.isSafeInteger(managerId) || managerId <= 0) {
    return res.status(400).json({
      message: "Please select a valid manager.",
    });
  }

  const [managers] = await db.execute(
    `SELECT id FROM users
     WHERE id = ?
     AND role = 'Manager'
     AND status = 'Approved'
     LIMIT 1`,
    [managerId]
  );

  if (!managers.length) {
    return res.status(400).json({
      message: "Selected manager is unavailable.",
    });
  }
}
console.log("Signup manager debug:", {
  role,
  requestedManagerId,
  managerId,
});
    const hashedPassword = await bcrypt.hash(password, 12);

  const [result] = await db.execute(
  `INSERT INTO users
   (name, email, password, role, department,
    status, requested_manager_id, auth_provider)
   VALUES (?, ?, ?, ?, ?, 'Pending', ?, 'local')`,
  [
    name.trim(),
    normalizedEmail,
    hashedPassword,
    role,
    department.trim(),
    managerId,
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
    const {
  idToken,
  role,
  department,
  mode,
  requestedManagerId,
} = req.body || {};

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
  `SELECT id, name, email, role, department,
          status, token_version, auth_provider
   FROM users
   WHERE email = ?
   LIMIT 1`,
  [normalizedEmail]
);

    if (rows.length) {
      const user = rows[0];
      if (user.auth_provider !== "google") {
  return res.status(403).json({
    message: "This account uses email/password login. Please sign in with your password.",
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
    let managerId = null;

if (role === "Employee" && requestedManagerId != null) {
  managerId = Number(requestedManagerId);

  if (!Number.isSafeInteger(managerId) || managerId <= 0) {
    return res.status(400).json({
      message: "Please select a valid manager.",
    });
  }

  const [managers] = await db.execute(
    `SELECT id FROM users
     WHERE id = ?
     AND role = 'Manager'
     AND status = 'Approved'
     LIMIT 1`,
    [managerId]
  );

  if (!managers.length) {
    return res.status(400).json({
      message: "Selected manager is unavailable.",
    });
  }
}
    const hashedPassword = await bcrypt.hash(randomPassword, 12);

  const [result] = await db.execute(
  `INSERT INTO users
   (name, email, password, role, department,
    status, requested_manager_id, auth_provider)
   VALUES (?, ?, ?, ?, ?, 'Pending', ?, 'google')`,
  [
    name,
    normalizedEmail,
    hashedPassword,
    role,
    department,
    managerId,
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
// Forgot Password
app.post(
  "/api/auth/forgot-password",
  passwordResetLimiter,
  async (req, res) => {  const successMessage =
    "If this email is registered, a password reset link will be sent.";

  try {
    const { email } = req.body || {};

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.length > 254
    ) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

   const [users] = await db.execute(
  `SELECT id, status, auth_provider
   FROM users
   WHERE email = ?
   LIMIT 1`,
  [normalizedEmail]
);

    // Do not reveal whether an account exists.
    if (
  !users.length ||
  users[0].status !== "Approved" ||
  users[0].auth_provider !== "local"
) {
  return res.json({ message: successMessage });
}

    const userId = users[0].id;

    // Generate a secure random reset token.
    const resetToken = crypto.randomBytes(32).toString("hex");

    // Store only the token hash.
    const tokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    await db.execute(
      `DELETE FROM password_reset_tokens
       WHERE user_id = ?`,
      [userId]
    );

   await db.execute(
  `INSERT INTO password_reset_tokens
   (user_id, token_hash, expires_at)
   VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 15 MINUTE)`,
  [userId, tokenHash]
);

    const resetUrl =
      `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    await sendBrevoEmail(normalizedEmail, resetUrl);
    return res.json({
      message: successMessage,
    });

  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(500).json({
      message: "Unable to process your request right now.",
    });
  }
});
// Reset Password
// Reset Password
app.post("/api/auth/reset-password", async (req, res) => {
  let connection;

  try {
    const { token, password } = req.body || {};

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        message: "Invalid reset link or password. Use 8 to 72 characters.",
      });
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // Hash password before opening the transaction.
    const hashedPassword = await bcrypt.hash(password, 12);

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Lock the token row to prevent simultaneous reuse.
const [rows] = await connection.execute(
  `SELECT prt.id, prt.user_id
   FROM password_reset_tokens prt
   JOIN users u ON u.id = prt.user_id
   WHERE prt.token_hash = ?
   AND prt.used_at IS NULL
   AND prt.expires_at > UTC_TIMESTAMP()
   AND u.status = 'Approved'
   AND u.auth_provider = 'local'
   LIMIT 1
   FOR UPDATE`,
  [tokenHash]
);

    if (!rows.length) {
      await connection.rollback();

      return res.status(400).json({
        message: "This reset link is invalid or expired.",
      });
    }

    const resetRecord = rows[0];

await connection.execute(
  `UPDATE users
   SET password = ?,
       token_version = token_version + 1
   WHERE id = ?`,
  [hashedPassword, resetRecord.user_id]
);

    await connection.execute(
      `UPDATE password_reset_tokens
       SET used_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [resetRecord.id]
    );

    // Invalidate other outstanding reset links for this user.
    await connection.execute(
      `DELETE FROM password_reset_tokens
       WHERE user_id = ?
       AND id <> ?`,
      [resetRecord.user_id, resetRecord.id]
    );

    await connection.commit();

    return res.json({
      message: "Password updated successfully. You can now sign in.",
    });

  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }

    console.error("Reset password error:", error.message);

    return res.status(500).json({
      message: "Unable to reset password right now.",
    });

  } finally {
    if (connection) {
      connection.release();
    }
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
  `SELECT id, name, email, password, role, department,
          status, token_version, auth_provider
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
    if (user.auth_provider !== "local") {
  return res.status(401).json({
    message: "This account uses Google Sign-In. Please continue with Google.",
  });
}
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
  // Update current user's profile
app.patch("/api/auth/profile", authenticate, async (req, res) => {
  try {
    const { name, department } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        message: "Name is required.",
      });
    }

    if (name.trim().length > 100) {
      return res.status(400).json({
        message: "Name must be under 100 characters.",
      });
    }
    const validDepartment =
  typeof department === "string" &&
  (
    departments.includes(department.trim()) ||
    (req.user.role === "Admin" &&
      department.trim() === "Not assigned")
  );

if (!validDepartment) {
  return res.status(400).json({
    message: "Please select a valid department.",
  });
}

    await db.execute(
  "UPDATE users SET name = ?, department = ? WHERE id = ?",
  [name.trim(), department.trim(), req.user.id]
);

    const [rows] = await db.execute(
      `SELECT id, name, email, role, department, status
       FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    return res.json({
      message: "Profile updated successfully.",
      user: publicUser(rows[0]),
    });
  } catch (error) {
    console.error("Profile update error:", error.message);

    return res.status(500).json({
      message: "Could not update profile.",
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
// Role-based approved team members
app.get("/api/team/members", authenticate, async (req, res) => {
  try {
    let query = `
      SELECT DISTINCT
        u.id, u.name, u.email, u.role, u.department
      FROM users u
    `;

    const params = [];

    if (req.user.role === "Admin") {
      query += `
        WHERE u.status = 'Approved'
        AND u.role IN ('Employee', 'Manager')
      `;
    } else if (req.user.role === "Manager") {
      query += `
        JOIN project_members pm ON pm.user_id = u.id
        JOIN projects p ON p.id = pm.project_id
        WHERE u.status = 'Approved'
        AND u.role = 'Employee'
        AND p.manager_id = ?
      `;

      params.push(req.user.id);
    } else {
      return res.status(403).json({
        message: "Team access is not available for this role.",
      });
    }

    query += " ORDER BY u.name ASC";

    const [rows] = await db.execute(query, params);

    return res.json({ users: rows });
  } catch (error) {
    console.error("Team members error:", error.message);

    return res.status(500).json({
      message: "Could not load team members.",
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
app.get(
  "/api/manager/requests",
  authenticate,
  async (req, res) => {
    if (req.user.role !== "Manager") {
      return res.status(403).json({
        message: "Manager access required.",
      });
    }

    try {
      const [rows] = await db.execute(
        `SELECT id, name, email, role, department, created_at
         FROM users
         WHERE status = 'Pending'
         AND role = 'Employee'
         AND requested_manager_id = ?
         ORDER BY created_at DESC`,
        [req.user.id]
      );

      res.json({ users: rows });
    } catch (error) {
      console.error("Manager requests error:", error.message);
      res.status(500).json({
        message: "Could not load registration requests.",
      });
    }
  }
);app.patch(
  "/api/manager/requests/:id/:action",
  authenticate,
  async (req, res) => {
    if (req.user.role !== "Manager") {
      return res.status(403).json({
        message: "Manager access required.",
      });
    }

    const userId = Number(req.params.id);
    const action = req.params.action;

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({
        message: "Invalid action.",
      });
    }

    const status =
      action === "approve" ? "Approved" : "Rejected";

    try {
      const [result] = await db.execute(
        `UPDATE users
         SET status = ?
         WHERE id = ?
         AND status = 'Pending'
         AND role = 'Employee'
         AND requested_manager_id = ?`,
        [status, userId, req.user.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Request not found or already processed.",
        });
      }

      res.json({
        message: `Registration ${status.toLowerCase()} successfully.`,
      });
    } catch (error) {
      console.error("Manager approval error:", error.message);
      res.status(500).json({
        message: "Could not update registration.",
      });
    }
  }
);
// ================= PROJECT APIs =================
const projectStatuses = ["Planned", "In Progress", "Completed"];

function isValidDate(value) {
  if (typeof value !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

async function validateProjectData(data) {
  const {
    name,
    description = "",
    managerId,
    startDate,
    deadline,
    status = "Planned",
  } = data || {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 150) {
    return "Project name must contain 1 to 150 characters.";
  }

  if (typeof description !== "string" || description.length > 2000) {
    return "Project description cannot exceed 2000 characters.";
  }

  if (!isValidDate(startDate) || !isValidDate(deadline)) {
    return "Please enter valid project dates.";
  }

  if (deadline < startDate) {
    return "Deadline cannot be before start date.";
  }

  if (!projectStatuses.includes(status)) {
    return "Invalid project status.";
  }

  const id = Number(managerId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return "Please select a valid project manager.";
  }

  const [managers] = await db.execute(
    `SELECT id FROM users
     WHERE id = ?
     AND role = 'Manager'
     AND status = 'Approved'
     LIMIT 1`,
    [id]
  );

  if (!managers.length) {
    return "Selected manager does not exist or is not approved.";
  }

  return null;
}

// GET all projects
app.get("/api/projects", authenticate, async (req, res) => {
  try {
    let where = "";
    const params = [];

    if (req.user.role === "Manager") {
      where = "WHERE p.manager_id = ?";
      params.push(req.user.id);
    } else if (req.user.role === "Employee") {
      where = `
        WHERE EXISTS (
          SELECT 1 FROM tasks assigned
          WHERE assigned.project_id = p.id
          AND assigned.assigned_to = ?
        )
      `;
      params.push(req.user.id);
    } else if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    const [rows] = await db.execute(`
      SELECT
        p.id, p.name, p.description,
        p.manager_id AS managerId,
        u.name AS manager,
        DATE_FORMAT(p.start_date, '%Y-%m-%d') AS startDate,
        DATE_FORMAT(p.deadline, '%Y-%m-%d') AS deadline,
        p.status,
        (SELECT COUNT(*) FROM tasks t
         WHERE t.project_id = p.id) AS totalTasks,
        (SELECT COUNT(*) FROM tasks t
         WHERE t.project_id = p.id
         AND t.status = 'Done') AS completedTasks
      FROM projects p
      LEFT JOIN users u ON p.manager_id = u.id
      ${where}
      ORDER BY p.created_at DESC, p.id DESC
    `, params);

    return res.json(rows);
  } catch (error) {
    console.error("Fetch projects error:", error.message);
    return res.status(500).json({
      message: "Could not load projects."
    });
  }
});

// CREATE project (Admin only)
app.post(
  "/api/projects",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const {
        name,
        description,
        managerId,
        startDate,
        deadline,
        status = "Planned",
      } = req.body;

      if (!name?.trim() || !startDate || !deadline) {
        return res.status(400).json({
          message: "Name, start date and deadline are required.",
        });
      }

      if (deadline < startDate) {
        return res.status(400).json({
          message: "Deadline cannot be before start date.",
        });
      }
      const validationError = await validateProjectData(req.body);

if (validationError) {
  return res.status(400).json({
    message: validationError,
  });
}

if (validationError) {
  return res.status(400).json({
    message: validationError,
  });
}

      const [result] = await db.execute(
        `INSERT INTO projects
        (name, description, manager_id, start_date,
         deadline, status, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          name.trim(),
          description || "",
          managerId || null,
          startDate,
          deadline,
          status,
          req.user.id,
        ]
      );

      res.status(201).json({
        message: "Project created successfully.",
        project: {
          id: result.insertId,
          name: name.trim(),
          description,
          managerId,
          startDate,
          deadline,
          status,
        },
      });
    } catch (error) {
      console.error("Create project error:", error.message);
      res.status(500).json({
        message: "Could not create project.",
      });
    }
  }
);

// UPDATE project (Admin only)
app.patch(
  "/api/projects/:id",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const projectId = Number(req.params.id);

      const {
        name,
        description,
        managerId,
        startDate,
        deadline,
        status,
      } = req.body;

      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({
          message: "Invalid project ID.",
        });
      }

      if (!name?.trim() || !startDate || !deadline) {
        return res.status(400).json({
          message: "Required fields missing.",
        });
      }

      if (deadline < startDate) {
        return res.status(400).json({
          message: "Invalid project dates.",
        });
      }
      const validationError = await validateProjectData(req.body);

if (validationError) {
  return res.status(400).json({
    message: validationError,
  });
}

      const [result] = await db.execute(
        `UPDATE projects
         SET name = ?, description = ?, manager_id = ?,
             start_date = ?, deadline = ?, status = ?
         WHERE id = ?`,
        [
          name.trim(),
          description || "",
          managerId || null,
          startDate,
          deadline,
          status,
          projectId,
        ]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Project not found.",
        });
      }

      res.json({
        message: "Project updated successfully.",
      });
    } catch (error) {
      console.error("Update project error:", error.message);
      res.status(500).json({
        message: "Could not update project.",
      });
    }
  }
);

// DELETE project (Admin only)
app.delete(
  "/api/projects/:id",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const projectId = Number(req.params.id);

      if (!Number.isInteger(projectId) || projectId <= 0) {
        return res.status(400).json({
          message: "Invalid project ID.",
        });
      }

      const [result] = await db.execute(
        "DELETE FROM projects WHERE id = ?",
        [projectId]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Project not found.",
        });
      }

      res.json({
        message: "Project deleted successfully.",
      });
    } catch (error) {
      console.error("Delete project error:", error.message);
      res.status(500).json({
        message: "Could not delete project.",
      });
    }
  }
);
app.get("/api/projects/:id/members", authenticate, async (req, res) => {
  try {
    const projectId = Number(req.params.id);

    if (!Number.isSafeInteger(projectId) || projectId <= 0) {
      return res.status(400).json({ message: "Invalid project ID." });
    }

    const [projects] = await db.execute(
      "SELECT id, manager_id FROM projects WHERE id = ? LIMIT 1",
      [projectId]
    );

    if (!projects.length) {
      return res.status(404).json({ message: "Project not found." });
    }

    let allowed = req.user.role === "Admin";

    if (req.user.role === "Manager") {
      allowed = projects[0].manager_id === req.user.id;
    }

    if (req.user.role === "Employee") {
      const [access] = await db.execute(
        `SELECT 1 FROM project_members
         WHERE project_id = ? AND user_id = ? LIMIT 1`,
        [projectId, req.user.id]
      );
      allowed = access.length > 0;
    }

    if (!allowed) {
      return res.status(403).json({ message: "Access denied." });
    }

    const [rows] = await db.execute(
      `SELECT u.id, u.name, u.email, u.role, u.department
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       WHERE pm.project_id = ? AND u.status = 'Approved'
       ORDER BY u.name`,
      [projectId]
    );

    return res.json({ members: rows });
  } catch (error) {
    console.error("Project members error:", error.message);
    return res.status(500).json({ message: "Could not load project members." });
  }
});
app.post("/api/projects/:id/members", authenticate, async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const userId = Number(req.body?.userId);

    if (
      !Number.isSafeInteger(projectId) || projectId <= 0 ||
      !Number.isSafeInteger(userId) || userId <= 0
    ) {
      return res.status(400).json({ message: "Invalid project or user ID." });
    }

    const allowed = await canManageProject(req.user, projectId);

    if (!allowed) {
      return res.status(403).json({
        message: "You cannot manage this project's members.",
      });
    }
    // Managers can remove employees only
if (req.user.role === "Manager") {
  const [users] = await db.execute(
    `SELECT role FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  if (!users.length || users[0].role !== "Employee") {
    return res.status(403).json({
      message: "Managers can remove only employees.",
    });
  }
}

    const [users] = await db.execute(
      `SELECT id FROM users
       WHERE id = ? AND status = 'Approved'
       AND role IN ('Employee', 'Manager')
       LIMIT 1`,
      [userId]
    );

    if (!users.length) {
      return res.status(404).json({
        message: "Approved member not found.",
      });
    }

    await db.execute(
      `INSERT INTO project_members (project_id, user_id)
       VALUES (?, ?)`,
      [projectId, userId]
    );

    return res.status(201).json({
      message: "Member added to project successfully.",
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "This member is already in the project.",
      });
    }

    console.error("Add project member error:", error.message);
    return res.status(500).json({ message: "Could not add member." });
  }
});
app.delete("/api/projects/:id/members/:userId", authenticate, async (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const userId = Number(req.params.userId);

    if (
      !Number.isSafeInteger(projectId) || projectId <= 0 ||
      !Number.isSafeInteger(userId) || userId <= 0
    ) {
      return res.status(400).json({ message: "Invalid project or user ID." });
    }

    const allowed = await canManageProject(req.user, projectId);

    if (!allowed) {
      return res.status(403).json({
        message: "You cannot manage this project's members.",
      });
    }

    const [result] = await db.execute(
      `DELETE FROM project_members
       WHERE project_id = ? AND user_id = ?`,
      [projectId, userId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Member is not part of this project.",
      });
    }

    return res.json({
      message: "Member removed from project successfully.",
    });
  } catch (error) {
    console.error("Remove project member error:", error.message);
    return res.status(500).json({ message: "Could not remove member." });
  }
});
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
