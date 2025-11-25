/**
 * Database Setup Script
 * This script sets up the database with initial data (blocks)
 * 
 * Usage: node setup-db.js
 */

require("dotenv").config();
const db = require("./db");

async function setupDatabase() {
  try {
    console.log("Setting up database...");

    // Check if blocks exist
    const existingBlocks = await db.pool.query("SELECT * FROM block");

    if (existingBlocks.rows.length === 0) {
      console.log("No blocks found. Creating default blocks...");
      
      // Insert default blocks
      await db.pool.query(
        "INSERT INTO block (block_name) VALUES ($1) RETURNING *",
        ["Block A"]
      );
      
      await db.pool.query(
        "INSERT INTO block (block_name) VALUES ($1) RETURNING *",
        ["Block B"]
      );
      
      await db.pool.query(
        "INSERT INTO block (block_name) VALUES ($1) RETURNING *",
        ["Block C"]
      );

      console.log("Default blocks created successfully!");
    } else {
      console.log(`Found ${existingBlocks.rows.length} existing block(s):`);
      existingBlocks.rows.forEach(block => {
        console.log(`  - Block ID: ${block.block_id}, Name: ${block.block_name}`);
      });
    }

    // Display all blocks
    const allBlocks = await db.pool.query("SELECT * FROM block ORDER BY block_id");
    console.log("\nAvailable blocks:");
    allBlocks.rows.forEach(block => {
      console.log(`  - Block ID: ${block.block_id}, Name: ${block.block_name}`);
    });

    console.log("\nDatabase setup completed!");
    process.exit(0);
  } catch (error) {
    console.error("Error setting up database:", error.message);
    process.exit(1);
  }
}

setupDatabase();

