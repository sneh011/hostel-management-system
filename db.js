const Pool = require("pg").Pool;

const pool = new Pool({
  host: "127.0.0.1",
  port: 5432,
  user: "hostel_user",
  password: "mypassword123",
  database: "hostel_db"
});


pool.on("error", (error, client) => {
  console.log(error);
});

module.exports = {
  pool
};
