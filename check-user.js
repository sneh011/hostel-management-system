require("dotenv").config();
const db = require("./db");

async function checkUser() {
  try {
    const result = await db.pool.query(
      "SELECT user_id, full_name, email, type FROM users WHERE email = $1",
      ['n@gmail.com']
    );

    if (result.rows.length > 0) {
      const user = result.rows[0];
      console.log("User found:");
      console.log("  Email:", user.email);
      console.log("  Name:", user.full_name);
      console.log("  Type:", user.type);
      console.log("  User ID:", user.user_id);

      if (user.type === 'student') {
        const studentResult = await db.pool.query(
          "SELECT * FROM student WHERE student_id = $1",
          [user.user_id]
        );
        console.log("\nStudent record:", studentResult.rows.length > 0 ? "EXISTS" : "MISSING");
        if (studentResult.rows.length > 0) {
          console.log("  Student ID:", studentResult.rows[0].student_id);
          console.log("  Block ID:", studentResult.rows[0].block_id);
          console.log("  Room:", studentResult.rows[0].room);
        }
      } else if (user.type === 'warden') {
        const wardenResult = await db.pool.query(
          "SELECT * FROM warden WHERE warden_id = $1",
          [user.user_id]
        );
        console.log("\nWarden record:", wardenResult.rows.length > 0 ? "EXISTS" : "MISSING");
        if (wardenResult.rows.length > 0) {
          console.log("  Warden ID:", wardenResult.rows[0].warden_id);
          console.log("  Block ID:", wardenResult.rows[0].block_id);
        }
      }
    } else {
      console.log("User not found with email: n@gmail.com");
    }

    process.exit(0);
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

checkUser();

