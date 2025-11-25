const db = require("../db");

exports.getStudentByid = async (req, res) => {
  try {
    const { student_id } = req.params;
    const student = await db.pool.query(
      "SELECT * FROM student WHERE student_id = $1",
      [student_id]
    );
    
    if (student.rows.length === 0) {
      return res.status(404).json({ error: "Student not found" });
    }
    
    res.json(student.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};