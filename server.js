const path = require('path');
const express = require('express');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = 'raRW3GL6S_9Zr$p';

// Database setup
const dbFile = path.join(__dirname, 'data.sqlite');
const db = new sqlite3.Database(dbFile);
db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );
});

// App config
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: 'yorcheats-session-secret',
    resave: false,
    saveUninitialized: false,
  })
);

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.redirect('/nig');
}

// Routes
app.get('/', (req, res) => {
  res.render('index');
});

app.get('/nig', (req, res) => {
  if (req.session && req.session.isAdmin) return res.redirect('/nig/dashboard');
  res.render('nig-login', { error: null });
});

app.post('/nig/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    req.session.isAdmin = true;
    return res.redirect('/nig/dashboard');
  }
  return res.status(401).render('nig-login', { error: 'Wrong password' });
});

app.get('/nig/dashboard', requireAdmin, (req, res) => {
  db.all('SELECT * FROM projects ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).send('Database error');
    res.render('nig-dashboard', { projects: rows });
  });
});

app.get('/nig/new', requireAdmin, (req, res) => {
  res.render('nig-new', { error: null, values: { title: '', description: '' } });
});

app.post('/nig/new', requireAdmin, (req, res) => {
  const { title, description } = req.body;
  if (!title || !description) {
    return res.status(400).render('nig-new', {
      error: 'Title and description are required',
      values: { title: title || '', description: description || '' },
    });
  }
  const stmt = db.prepare('INSERT INTO projects (title, description) VALUES (?, ?)');
  stmt.run(title.trim(), description.trim(), (err) => {
    if (err) return res.status(500).render('nig-new', { error: 'Database error', values: { title, description } });
    stmt.finalize();
    return res.redirect('/nig/dashboard');
  });
});

app.get('/viewer', (req, res) => {
  db.all('SELECT * FROM projects ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).send('Database error');
    res.render('viewer', { projects: rows });
  });
});

app.get('/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  db.get('SELECT * FROM projects WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).send('Database error');
    if (!row) return res.status(404).send('Project not found');
    res.render('project', { project: row });
  });
});

app.listen(PORT, () => {
  console.log(`yorcheats running on http://localhost:${PORT}`);
});
