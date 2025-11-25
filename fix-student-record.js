require("dotenv").config();
const db = require("./db");

async function fixStudentRecord() {
  try {
    // Get user
    const userResult = await db.pool.query(
      "SELECT user_id, email, type FROM users WHERE email = $1",
      ['n@gmail.com']
    );

    if (userResult.rows.length === 0) {
      console.log("User not found");
      process.exit(1);
    }

    const userId = userResult.rows[0].user_id;
    console.log("User ID:", userId);

    // Get first available block
    const blockResult = await db.pool.query(
      "SELECT block_id FROM block ORDER BY block_id LIMIT 1"
    );

    const blockId = blockResult.rows.length > 0 ? blockResult.rows[0].block_id : 1;
    console.log("Using block_id:", blockId);

    // Insert student record
    const insertResult = await db.pool.query(
      "INSERT INTO student (student_id, block_id, usn, room) VALUES ($1, $2, $3, $4) ON CONFLICT (student_id) DO UPDATE SET block_id = $2 RETURNING *",
      [userId, blockId, null, null]
    );

    console.log("Student record created/updated:", insertResult.rows.length > 0 ? "SUCCESS" : "FAILED");
    if (insertResult.rows.length > 0) {
      console.log("Student ID:", insertResult.rows[0].student_id);
      console.log("Block ID:", insertResult.rows[0].block_id);
    }

    process.exit(0);
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

fixStudentRecord();

