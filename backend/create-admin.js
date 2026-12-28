
require("dotenv").config();

const db = require("./db");
const bcrypt = require("bcryptjs");

async function createAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      "Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in your terminal before running this script."
    );
  }

  if (password.length < 8 || password.length > 72) {
    throw new Error(
      "Admin password must be 8 to 72 characters."
    );
  }

  const hash = await bcrypt.hash(password, 12);

  try {
    await db.execute(
      `INSERT INTO users
       (name, email, password, role, status)
       VALUES (?, ?, ?, 'Admin', 'Approved')`,
      [name, email, hash]
    );

    console.log(
      `Admin account created for ${email}. The password was stored as a bcrypt hash.`
    );

  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      console.error(
        "An account with this email already exists. No account was changed."
      );
    } else {
      throw error;
    }

    process.exitCode = 1;

  } finally {
    await db.end();
  }
}

createAdmin().catch(async (error) => {
  console.error("Admin setup failed:", error.message);

  await db.end();

  process.exitCode = 1;
});
