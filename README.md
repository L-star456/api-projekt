# API-projekt - Webbserver

Ett enkelt REST API byggt i Node.js + Express med MySQL/MariaDB.

## Vad uppfylls

**Nivå 1 (Godkänd)**
- ✅ Koppling till databas (MySQL)
- ✅ Dokumentation på roten `/`
- ✅ `GET /users` returnerar alla
- ✅ `GET /users/:id` returnerar en
- ✅ `POST /users` skapar ny

**Nivå 2 (Väl godkänd)**
- ✅ `PUT /users/:id` uppdaterar
- ✅ `POST /login` med hashade lösenord (bcrypt)
- ✅ Rätt HTTP-status används överallt (200, 201, 400, 401, 404, 409, 500)

**Bonus från Nivå 3 (om du senare vill ha A)**
- ✅ Login returnerar JWT (token)
- ✅ Andra routes är skyddade med token
- ✅ Dokumentationen markerar skyddade routes med 🔒

## Kom igång

### 1. Installera beroenden
```bash
npm install
```

### 2. Konfigurera databasen
Öppna `.env` och fyll i ditt MySQL-lösenord (om du har något):
```
DB_PASSWORD=ditt_lösenord
```

### 3. Skapa databas och tabell
```bash
npm run init-db
```
Detta skapar databasen `api_projekt`, tabellen `users` och en testanvändare:
- username: `admin`
- password: `hemligt123`

### 4. Starta servern
```bash
npm start
```
Servern kör på http://localhost:5000

## Testa APIet

### Öppna dokumentationen
Surfa till http://localhost:5000

### Logga in (öppen route)
```bash
curl -X POST http://localhost:5000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"hemligt123"}'
```
Svar:
```json
{ "message": "Inloggning lyckades", "token": "eyJhbGc...", "expires_in": "1h" }
```

### Hämta alla användare (skyddad)
```bash
curl http://localhost:5000/users \
  -H "Authorization: Bearer DIN_TOKEN_HÄR"
```

### Skapa ny användare (skyddad)
```bash
curl -X POST http://localhost:5000/users \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer DIN_TOKEN_HÄR" \
  -d '{"username":"erik","first_name":"Erik","last_name":"Eriksson","password":"hemligt456"}'
```

### Uppdatera användare (skyddad)
```bash
curl -X PUT http://localhost:5000/users/2 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer DIN_TOKEN_HÄR" \
  -d '{"first_name":"Nytt namn"}'
```

## Filstruktur
```
api-projekt/
├── .env                # Konfiguration (lösenord, secrets)
├── .env.example        # Mall för .env
├── .gitignore
├── package.json
├── db.js               # MySQL-anslutning (pool)
├── init-db.js          # Skapar databas + tabell + testanvändare
├── server.js           # Huvudfilen med alla routes
└── README.md
```

## Säkerhet
- Lösenord lagras aldrig i klartext, bara som bcrypt-hash
- Login returnerar samma fel oavsett om username finns (skydd mot user enumeration)
- Lösenordshashen läcker aldrig i något svar från APIet
- JWT har en kort livslängd (1 timme som standard)
- Alla queries använder parametriserade prepared statements (skyddar mot SQL-injection)
