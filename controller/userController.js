const db = require("../db");
const bcrypt = require("bcrypt");
const { jwtGenerator, jwtDecoder } = require("../utils/jwtToken");

exports.userRegister = async (req, res) => {
  const { full_name, email, phone, password, type } = req.body;

  try {
    // Validate required fields
    if (!full_name || !email || !phone || !password || !type) {
      return res.status(400).json({ error: "All fields are required" });
    }

    // Validate type
    if (type !== "student" && type !== "warden") {
      return res.status(400).json({ error: "Invalid user type. Must be 'student' or 'warden'" });
    }

    // Check if user already exists
    const user = await db.pool.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);

    if (user.rows.length > 0) {
      return res.status(401).json({ error: "User already exists!" });
    }

    // Validate block_id if provided
    if (type === "student" || type === "warden") {
      const { block_id } = req.body;
      if (!block_id) {
        return res.status(400).json({ error: "block_id is required" });
      }

      // Check if block exists
      const blockCheck = await db.pool.query(
        "SELECT block_id FROM block WHERE block_id = $1",
        [block_id]
      );

      if (blockCheck.rows.length === 0) {
        return res.status(400).json({ error: "Invalid block_id. Block does not exist" });
      }
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const bcryptPassword = await bcrypt.hash(password, salt);

    // Create user
    let newUser = await db.pool.query(
      "INSERT INTO users (full_name, email, phone, password, type) VALUES ($1, $2, $3, $4, $5) RETURNING *",
      [full_name, email, phone, bcryptPassword, type]
    );

    const jwtToken = jwtGenerator(
      newUser.rows[0].user_id,
      newUser.rows[0].type
    );

    // Create student or warden record
    if (type === "student") {
      const { block_id, usn, room } = req.body;
      await db.pool.query(
        "INSERT INTO student (student_id, block_id, usn, room) VALUES ($1, $2, $3, $4)",
        [newUser.rows[0].user_id, block_id, usn || null, room || null]
      );
    } else if (type === "warden") {
      const { block_id } = req.body;
      await db.pool.query(
        "INSERT INTO warden (warden_id, block_id) VALUES ($1, $2)",
        [newUser.rows[0].user_id, block_id]
      );
    }

    return res.status(201).json({ jwtToken });
  } catch (err) {
    console.error("Registration error:", err.message);
    res.status(500).json({ error: "Server error", message: err.message });
  }
};

exports.userLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await db.pool.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);

    if (user.rows.length === 0) {
      return res.status(401).json({ error: "Invalid Credential" });
    }

    const validPassword = await bcrypt.compare(password, user.rows[0].password);

    if (!validPassword) {
      return res.status(401).json({ error: "Invalid Credential" });
    }

    const jwtToken = jwtGenerator(user.rows[0].user_id, user.rows[0].type);
    return res.json({ jwtToken });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Server error", message: err.message });
  }
};
