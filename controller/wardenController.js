const db = require("../db");

exports.getWardenByid = async (req, res) => {
  try {
    const { warden_id } = req.params;
    const warden = await db.pool.query(
      "SELECT * FROM warden WHERE warden_id = $1",
      [warden_id]
    );
    
    if (warden.rows.length === 0) {
      return res.status(404).json({ error: "Warden not found" });
    }
    
    res.json(warden.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "Internal Server Error" });
  }
};