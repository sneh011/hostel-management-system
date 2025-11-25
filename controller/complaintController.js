const db = require("../db");
const { jwtDecoder } = require("../utils/jwtToken");

const decodeUser = async (token) => {
  try {
    if (!token) {
      console.error("No token provided");
      return null;
    }

    // Decode the JWT token
    const decodedToken = jwtDecoder(token);
    if (!decodedToken || !decodedToken.user) {
      console.error("Invalid token structure");
      return null;
    }

    const { user_id, type } = decodedToken.user;
    console.log("Decoded token - user_id:", user_id, "type:", type);

    if (!user_id || !type) {
      console.error("Missing user_id or type in token");
      return null;
    }

    let userInfo;

    if (type === "student") {
      const query = `
        SELECT student_id, room, block_id
        FROM student 
        WHERE student_id = $1
      `;

      const result = await db.pool.query(query, [user_id]);
      console.log("Student query result:", result.rows);
      
      if (result.rows.length > 0) {
        userInfo = result.rows[0];
      } else {
        console.error(`Student record not found for user_id: ${user_id}`);
        return null;
      }
    } else if (type === "warden") {
      const query = `
        SELECT warden_id, block_id
        FROM warden 
        WHERE warden_id = $1
      `;

      const result = await db.pool.query(query, [user_id]);
      console.log("Warden query result:", result.rows);

      if (result.rows.length > 0) {
        userInfo = result.rows[0];
      } else {
        console.error(`Warden record not found for user_id: ${user_id}`);
        return null;
      }
    } else {
      console.error(`Invalid user type: ${type}`);
      return null;
    }

    return userInfo;
  } catch (err) {
    console.error("Error decoding user:", err.message);
    console.error("Error stack:", err.stack);
    return null;
  }
};

exports.postComplaints = async (req, res) => {
  try {
    const token = req.headers.authorization;
    console.log("Received token:", token ? "Token present" : "No token");
    
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const userInfo = await decodeUser(token);
    if (!userInfo) {
      console.error("decodeUser returned null");
      return res.status(401).json({ error: "Invalid token or user not found. Please ensure you are logged in as a student." });
    }

    console.log("User info:", userInfo);
    
    // Check if user is a student (only students can submit complaints)
    const decodedToken = jwtDecoder(token);
    const { type } = decodedToken.user;
    
    if (type !== "student") {
      return res.status(403).json({ error: "Only students can submit complaints" });
    }

    const { student_id, block_id } = userInfo;

    if (!student_id || !block_id) {
      console.error("Missing student_id or block_id in userInfo");
      return res.status(400).json({ error: "Student information incomplete. Please contact administrator." });
    }

    const { name, description, room } = req.body;

    if (!name || !description) {
      return res.status(400).json({ error: "Name and description are required" });
    }

    const query = `insert into complaint 
            (name, block_id, 
            student_id, 
            description, room, is_completed, created_at,
            assigned_at) 
            values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`;

    const newComplaint = await db.pool.query(query, [
      name,
      block_id,
      student_id,
      description,
      room || null,
      false,
      new Date().toISOString(),
      null,
    ]);
    res.status(201).json(newComplaint.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.putComplaintsByid = async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const decodedToken = jwtDecoder(token);
    const { user_id, type } = decodedToken.user;

    const { id } = req.params;

    if (type !== "warden") {
      return res.status(403).json({ error: "Only wardens can update complaints" });
    }

    const result = await db.pool.query(
      "UPDATE complaint SET is_completed = NOT is_completed, assigned_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Complaint not found" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.getAllComplaintsByUser = async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const decodedToken = jwtDecoder(token);
    const { user_id, type } = decodedToken.user;

    if (type === "warden") {
      const allComplaints = await db.pool.query(
        "SELECT * FROM complaint ORDER BY created_at DESC"
      );
      res.json(allComplaints.rows);
    } else if (type === "student") {
      const myComplaints = await db.pool.query(
        "SELECT * FROM complaint WHERE student_id = $1 ORDER BY created_at DESC",
        [user_id]
      );
      res.json(myComplaints.rows);
    } else {
      res.status(403).json({ error: "Unauthorized" });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.getUserType = async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const decodedToken = jwtDecoder(token);
    const { type } = decodedToken.user;

    res.json({ userType: type });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.getUserDetails = async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const decodedToken = jwtDecoder(token);
    const { user_id, type } = decodedToken.user;

    if (type === "student") {
      const studentDetails = await db.pool.query(
        `SELECT u.full_name, u.email, u.phone, s.usn, b.block_id, b.block_name, s.room
      FROM users u, student s, block b
      WHERE u.user_id = $1 AND u.user_id = s.student_id AND s.block_id = b.block_id`,
        [user_id]
      );
      if (studentDetails.rows.length === 0) {
        return res.status(404).json({ error: "Student details not found" });
      }
      res.json(studentDetails.rows[0]);
    } else if (type === "warden") {
      const wardenDetails = await db.pool.query(
        `SELECT u.full_name, u.email, u.phone
        FROM users u 
        WHERE user_id = $1`,
        [user_id]
      );
      if (wardenDetails.rows.length === 0) {
        return res.status(404).json({ error: "Warden details not found" });
      }
      res.json(wardenDetails.rows[0]);
    } else {
      res.status(403).json({ error: "Invalid user type" });
    }
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

exports.deleteComplaints = async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ error: "Authorization token required" });
    }

    const decodedToken = jwtDecoder(token);
    const { type } = decodedToken.user;
    const { id } = req.params;

    if (type !== "warden") {
      return res.status(403).json({ error: "Only wardens can delete complaints" });
    }

    const result = await db.pool.query(
      `DELETE FROM complaint WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Complaint not found" });
    }

    res.json({ message: "Complaint deleted successfully" });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};
