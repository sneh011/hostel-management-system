/**
 * Diagnostic Script to Check Student Records
 * This script checks if all users with type 'student' have corresponding records in the student table
 * 
 * Usage: node check-student-records.js
 */

require("dotenv").config();
const db = require("./db");

async function checkStudentRecords() {
  try {
    console.log("Checking student records...\n");

    // Get all users with type 'student'
    const users = await db.pool.query(
      "SELECT user_id, full_name, email, type FROM users WHERE type = 'student'"
    );

    console.log(`Found ${users.rows.length} users with type 'student'\n`);

    let missingRecords = [];
    let existingRecords = [];

    for (const user of users.rows) {
      const studentRecord = await db.pool.query(
        "SELECT * FROM student WHERE student_id = $1",
        [user.user_id]
      );

      if (studentRecord.rows.length === 0) {
        missingRecords.push(user);
        console.log(`❌ Missing student record for user_id: ${user.user_id}, email: ${user.email}, name: ${user.full_name}`);
      } else {
        existingRecords.push(user);
        console.log(`✓ Student record exists for user_id: ${user.user_id}, email: ${user.email}`);
      }
    }

    console.log(`\n--- Summary ---`);
    console.log(`Total students: ${users.rows.length}`);
    console.log(`Existing records: ${existingRecords.length}`);
    console.log(`Missing records: ${missingRecords.length}`);

    if (missingRecords.length > 0) {
      console.log(`\n⚠️  Warning: ${missingRecords.length} student(s) are missing records in the student table.`);
      console.log(`\nTo fix this, you can either:`);
      console.log(`1. Re-register the users`);
      console.log(`2. Manually insert the missing records using SQL`);
      console.log(`\nExample SQL to fix missing records:`);
      missingRecords.forEach(user => {
        console.log(`INSERT INTO student (student_id, block_id, usn, room) VALUES (${user.user_id}, 1, NULL, NULL);`);
      });
    } else {
      console.log(`\n✓ All students have corresponding records in the student table.`);
    }

    process.exit(0);
  } catch (error) {
    console.error("Error checking student records:", error.message);
    process.exit(1);
  }
}

checkStudentRecords();

