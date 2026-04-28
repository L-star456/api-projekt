// init-db.js - kör en gång med `npm run init-db` för att sätta upp databasen
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function init() {
  // Anslut UTAN databas först så vi kan skapa den
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  });

  console.log('Skapar databas...');
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await connection.query(`USE \`${process.env.DB_NAME}\``);

  console.log('Skapar users-tabell...');
  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      first_name VARCHAR(100) DEFAULT '',
      last_name VARCHAR(100) DEFAULT '',
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Lägg in en testanvändare så man kan testa /login direkt
  console.log('Lägger in testanvändare (username: admin, password: hemligt123)...');
  const hash = await bcrypt.hash('hemligt123', 10);
  await connection.query(
    `INSERT INTO users (username, first_name, last_name, password_hash)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)`,
    ['admin', 'Admin', 'Adminsson', hash]
  );

  await connection.end();
  console.log('Klart! Databasen är redo.');
}

init().catch(err => {
  console.error('Fel vid init:', err.message);
  process.exit(1);
});
