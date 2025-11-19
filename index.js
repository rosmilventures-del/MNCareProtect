
// MN Care Protect - Backend (Render-ready)
const express = require('express');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Database helper: prefer Postgres (DATABASE_URL), fallback to SQLite (local)
const DATABASE_URL = process.env.DATABASE_URL;
let db = null;
let usePostgres = false;
if (DATABASE_URL) {
  usePostgres = true;
  const { Pool } = require('pg');
  db = new Pool({ connectionString: DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false });
  // create tables if not exist
  (async () => {
    await db.query(`CREATE TABLE IF NOT EXISTS facilities (id text PRIMARY KEY, name text, address text, city text, state text, zip text);`);
    await db.query(`CREATE TABLE IF NOT EXISTS cnas (id text PRIMARY KEY, facility_id text, name text, trainings_completed integer DEFAULT 0, incident_count integer DEFAULT 0, red_flag_score integer DEFAULT 0);`);
    await db.query(`CREATE TABLE IF NOT EXISTS incidents (id text PRIMARY KEY, facility_id text, cna_id text, type text, description text, reported_at timestamptz DEFAULT now());`);
    await db.query(`CREATE TABLE IF NOT EXISTS scores (id text PRIMARY KEY, facility_id text, score integer, created_at timestamptz DEFAULT now());`);
    console.log('Postgres tables ensured');
  })().catch(e => console.error(e));
} else {
  const Database = require('better-sqlite3');
  const sqlite = new Database('./mncare.db');
  db = sqlite;
  sqlite.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS facilities (id TEXT PRIMARY KEY, name TEXT, address TEXT, city TEXT, state TEXT, zip TEXT);
    CREATE TABLE IF NOT EXISTS cnas (id TEXT PRIMARY KEY, facility_id TEXT, name TEXT, trainings_completed INTEGER DEFAULT 0, incident_count INTEGER DEFAULT 0, red_flag_score INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, facility_id TEXT, cna_id TEXT, type TEXT, description TEXT, reported_at DATETIME DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS scores (id TEXT PRIMARY KEY, facility_id TEXT, score INTEGER, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
  `);
  console.log('SQLite DB ready');
}

// Simple helpers to run queries (abstract)
async function dbQuery(text, params) {
  if (usePostgres) {
    const res = await db.query(text, params);
    return res;
  } else {
    // better-sqlite3
    const stmt = db.prepare(text);
    if (text.trim().toUpperCase().startsWith('SELECT')) {
      return { rows: stmt.all(...(params||[])) };
    } else {
      const info = stmt.run(...(params||[]));
      return { info };
    }
  }
}

// Health check
app.get('/api/hello', (req, res) => res.json({ message: 'MN Care Protect API OK' }));

// Facilities
app.post('/api/facilities', async (req, res) => {
  try {
    const { name, address, city, state, zip } = req.body;
    const id = uuidv4();
    if (usePostgres) {
      await db.query('INSERT INTO facilities(id,name,address,city,state,zip) VALUES($1,$2,$3,$4,$5,$6)', [id,name,address,city,state,zip]);
    } else {
      await dbQuery('INSERT INTO facilities (id,name,address,city,state,zip) VALUES (?,?,?,?,?,?)', [id,name,address,city,state,zip]);
    }
    res.json({ id, name });
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

app.get('/api/facilities', async (req, res) => {
  try {
    if (usePostgres) {
      const r = await db.query('SELECT * FROM facilities ORDER BY name');
      res.json(r.rows);
    } else {
      const r = await dbQuery('SELECT * FROM facilities ORDER BY name');
      res.json(r.rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CNAs
app.post('/api/cnas', async (req, res) => {
  try {
    const { facility_id, name } = req.body;
    const id = uuidv4();
    if (usePostgres) {
      await db.query('INSERT INTO cnas(id,facility_id,name) VALUES($1,$2,$3)', [id,facility_id,name]);
    } else {
      await dbQuery('INSERT INTO cnas (id,facility_id,name) VALUES (?,?,?)', [id,facility_id,name]);
    }
    res.json({ id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/cnas', async (req, res) => {
  try {
    const facility_id = req.query.facility_id;
    if (usePostgres) {
      const r = await db.query('SELECT * FROM cnas WHERE facility_id = $1 ORDER BY name', [facility_id]);
      res.json(r.rows);
    } else {
      const r = await dbQuery('SELECT * FROM cnas WHERE facility_id = ? ORDER BY name', [facility_id]);
      res.json(r.rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Incidents
app.post('/api/incidents', async (req, res) => {
  try {
    const { facility_id, cna_id, type, description } = req.body;
    const id = uuidv4();
    if (usePostgres) {
      await db.query('INSERT INTO incidents(id,facility_id,cna_id,type,description) VALUES($1,$2,$3,$4,$5)', [id,facility_id,cna_id,type,description]);
      if (type === 'financial') {
        await db.query('UPDATE cnas SET red_flag_score = red_flag_score + 5 WHERE id = $1', [cna_id]);
      } else {
        await db.query('UPDATE cnas SET incident_count = incident_count + 1 WHERE id = $1', [cna_id]);
      }
    } else {
      await dbQuery('INSERT INTO incidents (id,facility_id,cna_id,type,description) VALUES (?,?,?,?,?)', [id,facility_id,cna_id,type,description]);
      if (type === 'financial') {
        await dbQuery('UPDATE cnas SET red_flag_score = red_flag_score + 5 WHERE id = ?', [cna_id]);
      } else {
        await dbQuery('UPDATE cnas SET incident_count = incident_count + 1 WHERE id = ?', [cna_id]);
      }
    }
    res.json({ id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/incidents', async (req, res) => {
  try {
    if (usePostgres) {
      const r = await db.query('SELECT * FROM incidents ORDER BY reported_at DESC LIMIT 200');
      res.json(r.rows);
    } else {
      const r = await dbQuery('SELECT * FROM incidents ORDER BY reported_at DESC LIMIT 200');
      res.json(r.rows);
    }
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Scoring - basic algorithm
app.post('/api/score/facility/:id', async (req, res) => {
  try {
    const facilityId = req.params.id;
    let cnas;
    if (usePostgres) {
      const r = await db.query('SELECT * FROM cnas WHERE facility_id = $1', [facilityId]);
      cnas = r.rows;
    } else {
      const r = await dbQuery('SELECT * FROM cnas WHERE facility_id = ?', [facilityId]);
      cnas = r.rows;
    }
    let score = 100;
    cnas.forEach(c => {
      score -= (c.incident_count || 0) * 2;
      score -= (c.red_flag_score || 0) * 3;
      score -= Math.max(0, 5 - (c.trainings_completed || 0)) * 1;
    });
    score = Math.max(0, Math.round(score));
    const id = uuidv4();
    if (usePostgres) {
      await db.query('INSERT INTO scores(id,facility_id,score) VALUES($1,$2,$3)', [id,facilityId,score]);
    } else {
      await dbQuery('INSERT INTO scores (id,facility_id,score) VALUES (?,?,?)', [id,facilityId,score]);
    }
    res.json({ facilityId, score });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Serve React build
const buildPath = path.join(__dirname, 'frontend', 'build');
app.use(express.static(buildPath));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).send('API route not found');
  res.sendFile(path.join(buildPath, 'index.html'));
});

const port = process.env.PORT || 10000;
app.listen(port, () => console.log('Server listening on', port));
