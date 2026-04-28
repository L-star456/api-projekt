// server.js - REST API med Express + MySQL
require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

// Middleware för att kunna ta emot JSON i request body
app.use(express.json());

// ---------------------------------------------------------------
// AUTH-MIDDLEWARE
// Skyddar routes - kräver giltig JWT i Authorization-headern
// Format: Authorization: Bearer <token>
// ---------------------------------------------------------------
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Ingen token angiven. Skicka Authorization: Bearer <token>' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // gör payload tillgänglig i route-handlers
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Ogiltig eller utgången token' });
  }
}

// ---------------------------------------------------------------
// GET / - Dokumentation av APIet (HTML-sida)
// ---------------------------------------------------------------
app.get('/', (req, res) => {
  res.type('html').send(`
    <!DOCTYPE html>
    <html lang="sv">
    <head>
      <meta charset="UTF-8">
      <title>API-dokumentation</title>
      <style>
        body { font-family: Georgia, serif; max-width: 800px; margin: 2em auto; padding: 0 1em; line-height: 1.5; }
        h1 { border-bottom: 2px solid #333; padding-bottom: 0.3em; }
        code { background: #f4f4f4; padding: 2px 6px; border-radius: 3px; }
        ul { padding-left: 1.5em; }
        li { margin-bottom: 0.8em; }
        .lock { color: #c9a227; }
        em { font-style: italic; }
        .footer { margin-top: 2em; font-size: 0.9em; color: #555; }
      </style>
    </head>
    <body>
      <h1>Dokumentation av det här APIet</h1>
      <p>Om inte annat anges skickas och returneras all data i <strong>JSON-format</strong>.</p>

      <h2>Routes</h2>
      <ul>
        <li><span class="lock">🔒</span> <em><code>GET /users</code></em> - returnerar alla användare.</li>
        <li><span class="lock">🔒</span> <em><code>GET /users/{id}</code></em> - returnerar en user med angivet id, eller status 404 om användaren saknas.</li>
        <li><span class="lock">🔒</span> <em><code>POST /users</code></em> - skapar en ny användare. Accepterar JSON-objekt på formatet
          <code>{"username": "unikt namn", "first_name": "", "last_name": "", "password": "minst 6 tecken"}</code>.
          <code>username</code> och <code>password</code> är obligatoriska, <code>username</code> ska vara unikt.</li>
        <li><span class="lock">🔒</span> <em><code>PUT /users/{id}</code></em> - uppdaterar en befintlig användare. Accepterar samma fält som POST. Returnerar det uppdaterade objektet.</li>
        <li><em><code>POST /login</code></em> - för inloggning. Returnerar en JWT som används som bearer token i anrop till routes skyddade med auth. Accepterar JSON-objekt på formatet <code>{"username": "", "password": ""}</code>.</li>
      </ul>
      <p><span class="lock">🔒</span> = denna route kräver ett giltigt bearer token i <code>Authorization</code>-headern.</p>

      <div class="footer">
        <p>Exempel på inloggning:<br>
        <code>POST /login</code> med body <code>{"username": "admin", "password": "hemligt123"}</code></p>
      </div>
    </body>
    </html>
  `);
});

// ---------------------------------------------------------------
// POST /login - öppen route, returnerar JWT vid lyckad inloggning
// ---------------------------------------------------------------
app.post('/login', async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'username och password krävs' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, username, first_name, last_name, password_hash FROM users WHERE username = ?',
      [username]
    );

    if (rows.length === 0) {
      // Samma felmeddelande oavsett om användaren finns eller inte (säkrare)
      return res.status(401).json({ error: 'Felaktigt användarnamn eller lösenord' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);

    if (!match) {
      return res.status(401).json({ error: 'Felaktigt användarnamn eller lösenord' });
    }

    // Skapa JWT med användarens id och username
    const token = jwt.sign(
      { id: user.id, username: user.username },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(200).json({
      message: 'Inloggning lyckades',
      token,
      expires_in: JWT_EXPIRES_IN
    });
  } catch (err) {
    console.error('Fel vid login:', err);
    return res.status(500).json({ error: 'Internt serverfel' });
  }
});

// ---------------------------------------------------------------
// GET /users - returnerar alla användare (skyddad)
// ---------------------------------------------------------------
app.get('/users', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, username, first_name, last_name, created_at FROM users ORDER BY id'
    );
    return res.status(200).json(rows);
  } catch (err) {
    console.error('Fel vid GET /users:', err);
    return res.status(500).json({ error: 'Internt serverfel' });
  }
});

// ---------------------------------------------------------------
// GET /users/:id - returnerar en användare (skyddad)
// ---------------------------------------------------------------
app.get('/users/:id', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'id måste vara ett heltal' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, username, first_name, last_name, created_at FROM users WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Användaren hittades inte' });
    }

    return res.status(200).json(rows[0]);
  } catch (err) {
    console.error('Fel vid GET /users/:id:', err);
    return res.status(500).json({ error: 'Internt serverfel' });
  }
});

// ---------------------------------------------------------------
// POST /users - skapar en ny användare (skyddad)
// ---------------------------------------------------------------
app.post('/users', requireAuth, async (req, res) => {
  const { username, first_name = '', last_name = '', password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'username och password krävs' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'password måste vara minst 6 tecken' });
  }

  try {
    const password_hash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      'INSERT INTO users (username, first_name, last_name, password_hash) VALUES (?, ?, ?, ?)',
      [username, first_name, last_name, password_hash]
    );

    // Hämta den nyss skapade användaren (utan password_hash)
    const [rows] = await pool.query(
      'SELECT id, username, first_name, last_name, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'username är upptaget' });
    }
    console.error('Fel vid POST /users:', err);
    return res.status(500).json({ error: 'Internt serverfel' });
  }
});

// ---------------------------------------------------------------
// PUT /users/:id - uppdaterar en användare (skyddad)
// ---------------------------------------------------------------
app.put('/users/:id', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'id måste vara ett heltal' });
  }

  const { username, first_name, last_name, password } = req.body || {};

  try {
    // Kontrollera att användaren finns
    const [existing] = await pool.query('SELECT id FROM users WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Användaren hittades inte' });
    }

    // Bygg dynamisk update-query baserat på vilka fält som skickats
    const fields = [];
    const values = [];

    if (username !== undefined) { fields.push('username = ?'); values.push(username); }
    if (first_name !== undefined) { fields.push('first_name = ?'); values.push(first_name); }
    if (last_name !== undefined) { fields.push('last_name = ?'); values.push(last_name); }
    if (password !== undefined) {
      if (password.length < 6) {
        return res.status(400).json({ error: 'password måste vara minst 6 tecken' });
      }
      const hash = await bcrypt.hash(password, 10);
      fields.push('password_hash = ?');
      values.push(hash);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'Inga fält att uppdatera' });
    }

    values.push(id);
    await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);

    // Returnera det uppdaterade objektet
    const [rows] = await pool.query(
      'SELECT id, username, first_name, last_name, created_at FROM users WHERE id = ?',
      [id]
    );
    return res.status(200).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'username är upptaget' });
    }
    console.error('Fel vid PUT /users/:id:', err);
    return res.status(500).json({ error: 'Internt serverfel' });
  }
});

// ---------------------------------------------------------------
// 404 - om en route inte matchar
// ---------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: 'Routen finns inte. Se / för dokumentation.' });
});

// ---------------------------------------------------------------
// Starta servern
// ---------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`Servern lyssnar på http://localhost:${PORT}`);
  console.log(`Öppna http://localhost:${PORT} i webbläsaren för dokumentationen`);
});
